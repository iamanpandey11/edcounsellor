import test from "node:test";
import assert from "node:assert/strict";
import { createChatRepository } from "../src/modules/chat/data/index.js";
import { createId } from "../src/providers/mongodb.js";

function memoryDatabase() {
  const documents = { chat: [], message: [], attachment: [] };
  const matches = (document, filter) => Object.entries(filter).every(([key, value]) =>
    value?.$in ? value.$in.some((id) => String(document[key]) === String(id)) : String(document[key]) === String(value)
  );
  const database = { collection: (name) => ({
    async insertOne(document) { documents[name].push(document); return { insertedId: document._id }; },
    async insertMany(items) { documents[name].push(...items); },
    async findOne(filter) { return documents[name].find((item) => matches(item, filter)) || null; },
    find(filter) {
      let result = documents[name].filter((item) => matches(item, filter));
      return {
        sort(order) {
          result.sort((a, b) => {
            for (const [key, direction] of Object.entries(order)) {
              if (a[key] < b[key]) return -direction;
              if (a[key] > b[key]) return direction;
            }
            return 0;
          });
          return this;
        },
        async toArray() { return result; },
      };
    },
    async updateOne(filter, update) {
      const item = documents[name].find((document) => matches(document, filter));
      if (item) Object.assign(item, update.$set);
    },
    async deleteOne(filter) {
      const index = documents[name].findIndex((item) => matches(item, filter));
      if (index < 0) return { deletedCount: 0 };
      documents[name].splice(index, 1);
      return { deletedCount: 1 };
    },
    async deleteMany(filter) {
      documents[name] = documents[name].filter((item) => !matches(item, filter));
    },
  }) };
  return { database, documents, repo: createChatRepository(async () => database) };
}
const chatValues = (userId) => ({ userId, title: "Study plan", content: "Help me study", model: "gpt-4o-mini" });

test("chat creation preserves client-facing string IDs and its initial message", async () => {
  const { repo, documents } = memoryDatabase();
  const userId = createId().toHexString();
  const chat = await repo.createChat(chatValues(userId));
  assert.match(chat.id, /^[a-f0-9]{24}$/);
  assert.equal(chat.userId, userId);
  assert.equal(chat.messages[0].chatId, chat.id);
  assert.equal(chat.messages[0].messageRole, "USER");
  assert.equal(chat.messages[0].messageType, "NORMAL");
  assert.ok(chat.createdAt instanceof Date);
  assert.ok(!("_id" in chat));
  assert.equal(documents.chat.length, 1);
  assert.equal((await repo.getChat(chat.id, userId)).messages.length, 1);
});

test("messages return in chronological order and retain their roles", async () => {
  const { repo, documents } = memoryDatabase();
  const owner = createId().toHexString();
  const chat = await repo.createChat(chatValues(owner));
  await repo.addMessages(chat.id, [{ content: "A plan", model: chat.model, messageRole: "ASSISTANT" }]);
  documents.message[0].createdAt = new Date(1000);
  documents.message[1].createdAt = new Date(2000);
  documents.message.reverse();
  const messages = await repo.getMessages(chat.id);
  assert.deepEqual(messages.map((message) => message.messageRole), ["USER", "ASSISTANT"]);
  assert.equal((await repo.getChats(owner))[0].messages.length, 2);
  assert.equal(messages[1].chatId, chat.id);
});

test("another user cannot read, list, or delete a chat", async () => {
  const { repo, documents } = memoryDatabase();
  const chat = await repo.createChat(chatValues(createId().toHexString()));
  const otherUser = createId().toHexString();
  assert.equal(await repo.getChat(chat.id, otherUser), null);
  assert.deepEqual(await repo.getChats(otherUser), []);
  assert.equal(await repo.deleteChat(chat.id, otherUser), false);
  assert.equal(await repo.getChat("invalid-id", otherUser), null);
  assert.equal(documents.chat.length, 1);
  assert.equal(documents.message.length, 1);
});

test("deleting a chat removes its messages and attachments while preserving other chats", async () => {
  const { repo, documents } = memoryDatabase();
  const owner = createId().toHexString();
  const first = await repo.createChat(chatValues(owner));
  const second = await repo.createChat(chatValues(owner));
  documents.attachment.push({ _id: createId(), messageId: documents.message[0]._id });
  documents.attachment.push({ _id: createId(), messageId: documents.message[1]._id });
  assert.equal(await repo.deleteChat(first.id, owner), true);
  assert.equal(documents.chat.length, 1);
  assert.equal(documents.message.length, 1);
  assert.equal(documents.attachment.length, 1);
  assert.equal((await repo.getChat(second.id, owner)).id, second.id);
});

test("failed initial-message insertion rolls back the empty chat", async () => {
  const { database, documents } = memoryDatabase();
  const collection = database.collection;
  database.collection = (name) => name === "message"
    ? { ...collection(name), insertOne: async () => { throw new Error("Insert failed"); } }
    : collection(name);
  const repo = createChatRepository(async () => database);
  await assert.rejects(repo.createChat(chatValues(createId().toHexString())), /Insert failed/);
  assert.equal(documents.chat.length, 0);
});

test("invalid messages and missing chats do not create orphan messages", async () => {
  const { repo, documents } = memoryDatabase();
  const chat = await repo.createChat(chatValues(createId().toHexString()));
  await assert.rejects(repo.addMessages(chat.id, [{ content: "bad", messageRole: "INVALID" }]), /Invalid message role/);
  await assert.rejects(repo.addMessages(createId().toHexString(), [{ content: "hi", messageRole: "USER" }]), /Chat not found/);
  assert.equal(documents.message.length, 1);
});


test("WorkOS string user IDs can create, list, read, and delete their own chats", async () => {
  const { repo, documents } = memoryDatabase();
  const owner = "user_01WORKOSOWNER";
  const otherUser = "user_01OTHEROWNER";
  const chat = await repo.createChat(chatValues(owner));
  assert.equal(chat.userId, owner);
  assert.equal(documents.chat[0].userId, owner);
  assert.equal((await repo.getChats(owner))[0].id, chat.id);
  assert.equal((await repo.getChat(chat.id, owner)).id, chat.id);
  assert.equal(await repo.getChat(chat.id, otherUser), null);
  assert.deepEqual(await repo.getChats(otherUser), []);
  assert.equal(await repo.deleteChat(chat.id, otherUser), false);
  assert.equal(await repo.deleteChat(chat.id, owner), true);
  assert.equal(documents.chat.length, 0);
  assert.equal(documents.message.length, 0);
});

test("invalid owner IDs cannot create or read chats", async () => {
  const { repo } = memoryDatabase();
  for (const owner of [null, "", "user_", "invalid-id"]) {
    await assert.rejects(repo.createChat(chatValues(owner)), /Invalid user ID/);
    assert.deepEqual(await repo.getChats(owner), []);
  }
});
