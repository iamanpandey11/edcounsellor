import { createId, getDatabase, parseId, serializeDocument } from "../../../providers/mongodb.js";
import { MessageRole, MessageType } from "../constants.js";
import { messageText, validateTurn } from "../messages.js";

export class ChatError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

function parseOwnerId(userId) {
  if (typeof userId === "string" && /^user_[a-zA-Z0-9]+$/.test(userId)) return userId;
  return parseId(userId);
}

const escapeSearch = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function createChatRepository(database = getDatabase) {
  async function getMessages(chatId, { limit = 50, before } = {}) {
    const id = parseId(chatId);
    if (!id) return [];
    const db = await database();
    const filter = { chatId: id };
    if (before) {
      const cursor = await db.collection("message").findOne({ _id: parseId(before), chatId: id });
      if (!cursor) throw new ChatError("Invalid message cursor");
      filter.$or = [{ createdAt: { $lt: cursor.createdAt } }, { createdAt: cursor.createdAt, _id: { $lt: cursor._id } }];
    }
    const messages = await db.collection("message").find(filter)
      .sort({ createdAt: -1, _id: -1 }).limit(Math.min(Math.max(limit, 1), 101)).toArray();
    return serializeDocument(messages.reverse());
  }

  async function ownedChat(db, chatId, userId) {
    const id = parseId(chatId);
    const ownerId = parseOwnerId(userId);
    if (!id || !ownerId) return null;
    return db.collection("chat").findOne({ _id: id, userId: ownerId });
  }

  async function getChat(chatId, userId, options = {}) {
    const db = await database();
    const chat = await ownedChat(db, chatId, userId);
    if (!chat) return null;
    const messages = await getMessages(chatId, { ...options, limit: 51 });
    // A previous worker may have disconnected without finalizing its lease.
    const active = chat.activeGeneration?.expiresAt > new Date();
    const visible = messages.slice(-50).map((message) =>
      message.status === "streaming" && !active ? { ...message, status: "interrupted" } : message);
    const { activeGeneration, ...metadata } = serializeDocument(chat);
    return { ...metadata, messages: visible, hasOlderMessages: messages.length > 50, isGenerating: Boolean(activeGeneration && active) };
  }

  async function getChats(userId, { search = "", before, limit = 30 } = {}) {
    const ownerId = parseOwnerId(userId);
    if (!ownerId) return [];
    const db = await database();
    const filter = { userId: ownerId };
    if (before) {
      if (!parseId(before)) throw new ChatError("Invalid conversation cursor");
      filter._id = { $lt: parseId(before) };
    }
    if (search.trim()) {
      const pattern = { $regex: escapeSearch(search.trim().slice(0, 100)), $options: "i" };
      const owned = await db.collection("chat").find({ userId: ownerId }, { projection: { _id: 1 } }).toArray();
      const matching = owned.length ? await db.collection("message")
        .find({ chatId: { $in: owned.map((chat) => chat._id) }, content: pattern }, { projection: { chatId: 1 } }).toArray() : [];
      filter.$or = [{ title: pattern }, { _id: { $in: matching.map((message) => message.chatId) } }];
    }
    return serializeDocument(await db.collection("chat").find(filter, {
      projection: { _id: 1, title: 1, createdAt: 1, updatedAt: 1 },
    }).sort({ _id: -1 }).limit(Math.min(Math.max(limit, 1), 51)).toArray());
  }

  function messageDocument(message, chatId, now) {
    if (!Object.values(MessageRole).includes(message.messageRole)) throw new Error("Invalid message role");
    if (typeof message.content !== "string") throw new Error("Message content is required");
    const messageType = message.messageType || MessageType.NORMAL;
    if (!Object.values(MessageType).includes(messageType)) throw new Error("Invalid message type");
    return {
      _id: message.id ? parseId(message.id) : createId(), chatId, content: message.content,
      messageRole: message.messageRole, messageType, model: message.model || null,
      status: message.status || "complete", createdAt: now, updatedAt: now,
    };
  }

  async function createChat({ userId, title, model, content }) {
    const ownerId = parseOwnerId(userId);
    if (!ownerId) throw new Error("Invalid user ID");
    const db = await database();
    const now = new Date();
    const chat = { _id: createId(), userId: ownerId, title, model, createdAt: now, updatedAt: now };
    const message = messageDocument({ content, model, messageRole: MessageRole.USER }, chat._id, now);
    await db.collection("chat").insertOne(chat);
    try { await db.collection("message").insertOne(message); }
    catch (error) { await db.collection("chat").deleteOne({ _id: chat._id }); throw error; }
    return { ...serializeDocument(chat), messages: [serializeDocument(message)] };
  }

  async function addMessages(chatId, messages) {
    const id = parseId(chatId);
    if (!id) throw new Error("Invalid chat ID");
    if (!messages.length) return [];
    const db = await database();
    if (!await db.collection("chat").findOne({ _id: id })) throw new Error("Chat not found");
    const now = new Date();
    const documents = messages.map((message) => messageDocument(message, id, now));
    await db.collection("message").insertMany(documents);
    await db.collection("chat").updateOne({ _id: id }, { $set: { updatedAt: now } });
    return serializeDocument(documents);
  }

  async function startTurn(chatId, userId, input, retry = false, model) {
    const turn = validateTurn(input);
    const db = await database();
    const chat = await ownedChat(db, chatId, userId);
    if (!chat) throw new ChatError("Conversation not found", 404);
    const now = new Date();
    const generationId = createId().toHexString();
    const lease = { id: generationId, expiresAt: new Date(now.getTime() + 120_000) };
    const locked = await db.collection("chat").findOneAndUpdate({
      _id: chat._id, userId: chat.userId,
      $or: [{ activeGeneration: { $exists: false } }, { "activeGeneration.expiresAt": { $lt: now } }],
    }, { $set: { activeGeneration: lease, updatedAt: now } }, { returnDocument: "after" });
    if (!locked) throw new ChatError("A reply is already in progress. Wait a moment, then retry.", 409);
    try {
      const recent = await getMessages(chatId, { limit: 100 });
      const existing = recent.find((message) => message.id === turn.id);
      const lastUser = recent.findLast((message) => message.messageRole === MessageRole.USER);
      const turnIndex = recent.findIndex((message) => message.id === turn.id);
      const previousReply = turnIndex < 0 ? null : recent.slice(turnIndex + 1).findLast((message) => message.messageRole === MessageRole.ASSISTANT);
      if (existing && (lastUser?.id !== turn.id || messageText(existing) !== turn.text || existing.messageRole !== MessageRole.USER)) {
        throw new ChatError("This turn no longer matches the latest conversation. Refresh and try again.", 409);
      }
      const hasReply = Boolean(existing && previousReply);
      if (hasReply && !retry) throw new ChatError("This message already has a reply. Use Retry to generate it again.", 409);
      if (!existing) {
        const userMessage = messageDocument({ id: turn.id, content: turn.text, model, messageRole: MessageRole.USER }, chat._id, now);
        await db.collection("message").insertOne(userMessage);
        recent.push(serializeDocument(userMessage));
      }
      const assistantId = hasReply && previousReply ? parseId(previousReply.id) : createId();
      const assistant = {
        ...messageDocument({ content: "", model, messageRole: MessageRole.ASSISTANT, status: "streaming" }, chat._id, new Date(Math.max(Date.now(), now.getTime() + 1))),
        _id: assistantId, generationId, replyTo: turn.id,
      };
      await db.collection("message").updateOne({ _id: assistantId, chatId: chat._id }, { $set: assistant }, { upsert: true });
      return { generationId, assistantId: assistantId.toHexString(), messages: recent, model };
    } catch (error) {
      await releaseTurn(chatId, generationId);
      if (error.code === 11000) throw new ChatError("This message was already submitted. Refresh the conversation.", 409);
      throw error;
    }
  }

  async function checkpointTurn(chatId, generation, text) {
    const db = await database();
    await db.collection("message").updateOne({
      _id: parseId(generation.assistantId), chatId: parseId(chatId), generationId: generation.generationId, status: "streaming",
    }, { $set: { content: text, updatedAt: new Date() } });
    const chat = await db.collection("chat").findOne({ _id: parseId(chatId), "activeGeneration.id": generation.generationId }, { projection: { activeGeneration: 1 } });
    return !chat || Boolean(chat.activeGeneration.stopRequested);
  }

  async function stopTurn(chatId, userId) {
    const db = await database();
    const chat = await ownedChat(db, chatId, userId);
    if (!chat) return false;
    if (chat.activeGeneration) await db.collection("chat").updateOne({ _id: chat._id, userId: chat.userId, "activeGeneration.id": chat.activeGeneration.id }, { $set: { "activeGeneration.stopRequested": true } });
    return true;
  }

  async function releaseTurn(chatId, generationId) {
    const db = await database();
    await db.collection("chat").updateOne({ _id: parseId(chatId), "activeGeneration.id": generationId }, { $unset: { activeGeneration: "" } });
  }

  async function finishTurn(chatId, generation, { text = "", status = "complete" }) {
    const db = await database();
    await db.collection("message").updateOne({
      _id: parseId(generation.assistantId), chatId: parseId(chatId), generationId: generation.generationId,
    }, { $set: { content: text, status, updatedAt: new Date() } });
    await releaseTurn(chatId, generation.generationId);
  }

  async function deleteChat(chatId, userId) {
    const db = await database();
    const chat = await ownedChat(db, chatId, userId);
    if (!chat) return false;
    const messages = await db.collection("message").find({ chatId: chat._id }, { projection: { _id: 1 } }).toArray();
    await db.collection("attachment").deleteMany({ messageId: { $in: messages.map((message) => message._id) } });
    await db.collection("message").deleteMany({ chatId: chat._id });
    return (await db.collection("chat").deleteOne({ _id: chat._id, userId: chat.userId })).deletedCount > 0;
  }

  return { getMessages, getChat, getChats, createChat, addMessages, startTurn, finishTurn, checkpointTurn, stopTurn, releaseTurn, deleteChat };
}

export const chatRepository = createChatRepository();
