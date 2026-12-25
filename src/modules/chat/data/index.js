import { createId, getDatabase, parseId, serializeDocument } from "../../../providers/mongodb.js";
import { MessageRole, MessageType } from "../constants.js";

function parseOwnerId(userId) {
  if (typeof userId === "string" && /^user_[a-zA-Z0-9]+$/.test(userId)) return userId;
  return parseId(userId);
}

export function createChatRepository(database = getDatabase) {
  async function getMessages(chatId) {
    const id = parseId(chatId);
    if (!id) return [];
    const db = await database();
    return serializeDocument(await db.collection("message")
      .find({ chatId: id }).sort({ createdAt: 1, _id: 1 }).toArray());
  }

  async function getChat(chatId, userId) {
    const id = parseId(chatId);
    const ownerId = parseOwnerId(userId);
    if (!id || !ownerId) return null;
    const db = await database();
    const chat = await db.collection("chat").findOne({ _id: id, userId: ownerId });
    if (!chat) return null;
    return { ...serializeDocument(chat), messages: await getMessages(chatId) };
  }

  async function getChats(userId) {
    const ownerId = parseOwnerId(userId);
    if (!ownerId) return [];
    const db = await database();
    const chats = await db.collection("chat").find({ userId: ownerId })
      .sort({ createdAt: -1, _id: -1 }).toArray();
    if (!chats.length) return [];
    const messages = await db.collection("message").find({ chatId: { $in: chats.map((chat) => chat._id) } })
      .sort({ createdAt: 1, _id: 1 }).toArray();
    const grouped = new Map();
    for (const message of messages) {
      const key = message.chatId.toHexString();
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(serializeDocument(message));
    }
    return chats.map((chat) => ({ ...serializeDocument(chat), messages: grouped.get(chat._id.toHexString()) || [] }));
  }

  function messageDocument(message, chatId, now) {
    if (!Object.values(MessageRole).includes(message.messageRole)) throw new Error("Invalid message role");
    if (typeof message.content !== "string") throw new Error("Message content is required");
    const messageType = message.messageType || MessageType.NORMAL;
    if (!Object.values(MessageType).includes(messageType)) throw new Error("Invalid message type");
    return {
      _id: createId(), chatId, content: message.content,
      messageRole: message.messageRole, messageType,
      model: message.model || null, createdAt: now, updatedAt: now,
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
    try {
      await db.collection("message").insertOne(message);
    } catch (error) {
      await db.collection("chat").deleteOne({ _id: chat._id });
      throw error;
    }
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

  async function deleteChat(chatId, userId) {
    const id = parseId(chatId);
    const ownerId = parseOwnerId(userId);
    if (!id || !ownerId) return false;
    const db = await database();
    const filter = { _id: id, userId: ownerId };
    if (!await db.collection("chat").findOne(filter)) return false;
    const messages = await db.collection("message").find({ chatId: id }, { projection: { _id: 1 } }).toArray();
    await db.collection("attachment").deleteMany({ messageId: { $in: messages.map((message) => message._id) } });
    await db.collection("message").deleteMany({ chatId: id });
    const result = await db.collection("chat").deleteOne(filter);
    return result.deletedCount > 0;
  }

  return { getMessages, getChat, getChats, createChat, addMessages, deleteChat };
}

export const chatRepository = createChatRepository();
