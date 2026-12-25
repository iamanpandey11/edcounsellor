import test from "node:test";
import assert from "node:assert/strict";
import { memoryDatabase } from "./helpers/memory-db.mjs";
import { createId } from "../src/providers/mongodb.js";
import { modelHistory, messageText, validateTurn } from "../src/modules/chat/messages.js";

const owner = "user_STUDENT";
const values = { userId: owner, title: "My education", content: "Compare my options after Class 10", model: "test-model" };
const start = async (repo) => {
  const chat = await repo.createChat(values);
  const turn = { id: chat.messages[0].id, text: chat.messages[0].content };
  return { chat, turn };
};

test("a saved initial turn streams once and an explicit retry replaces its reply without duplicating the user", async () => {
  const { repo, documents } = memoryDatabase();
  const { chat, turn } = await start(repo);
  const first = await repo.startTurn(chat.id, owner, turn, false, "test-model");
  await assert.rejects(repo.startTurn(chat.id, owner, turn, false, "test-model"), { status: 409 });
  await repo.finishTurn(chat.id, first, { text: "Explore your interests.", status: "complete" });
  await assert.rejects(repo.startTurn(chat.id, owner, turn, false, "test-model"), { status: 409 });
  const retry = await repo.startTurn(chat.id, owner, turn, true, "test-model");
  assert.equal(retry.assistantId, first.assistantId);
  assert.deepEqual(modelHistory(retry.messages, retry.assistantId), [{ role: "user", content: turn.text }]);
  await repo.finishTurn(chat.id, retry, { text: "A revised reply.", status: "complete" });
  assert.equal(documents.message.length, 2);
  assert.equal((await repo.getChat(chat.id, owner)).messages.at(-1).content, "A revised reply.");
});

test("new user messages are saved before generation and stop checkpoints preserve partial text", async () => {
  const { repo } = memoryDatabase();
  const { chat, turn } = await start(repo);
  const first = await repo.startTurn(chat.id, owner, turn, false, "test-model");
  await repo.finishTurn(chat.id, first, { text: "Which subjects do you enjoy?" });
  const next = { id: createId().toHexString(), text: "I enjoy history." };
  const second = await repo.startTurn(chat.id, owner, next, false, "test-model");
  assert.equal((await repo.getChat(chat.id, owner)).messages.filter((message) => message.messageRole === "USER").length, 2);
  assert.equal(await repo.checkpointTurn(chat.id, second, "You could explore"), false);
  assert.equal(await repo.stopTurn(chat.id, "user_OTHER"), false);
  assert.equal(await repo.stopTurn(chat.id, owner), true);
  assert.equal(await repo.checkpointTurn(chat.id, second, "You could explore Humanities"), true);
  await repo.finishTurn(chat.id, second, { text: "You could explore Humanities", status: "interrupted" });
  const reopened = await repo.getChat(chat.id, owner);
  assert.equal(reopened.messages.at(-1).status, "interrupted");
  assert.equal(reopened.isGenerating, false);
  assert.equal(reopened.messages.at(-1).content, "You could explore Humanities");
});

test("stale completion cannot overwrite a retried generation or release its lock", async () => {
  const { repo, documents } = memoryDatabase();
  const { chat, turn } = await start(repo);
  const first = await repo.startTurn(chat.id, owner, turn, false, "test-model");
  documents.chat[0].activeGeneration.expiresAt = new Date(0);
  assert.equal((await repo.getChat(chat.id, owner)).messages.at(-1).status, "interrupted");
  const second = await repo.startTurn(chat.id, owner, turn, true, "test-model");
  await repo.finishTurn(chat.id, first, { text: "stale reply" });
  assert.equal(documents.chat[0].activeGeneration.id, second.generationId);
  assert.notEqual((await repo.getChat(chat.id, owner)).messages.at(-1).content, "stale reply");
  await repo.finishTurn(chat.id, second, { text: "current reply" });
  assert.equal((await repo.getChat(chat.id, owner)).messages.at(-1).content, "current reply");
});

test("turns cannot forge ownership, alter an existing user message or retry an older turn", async () => {
  const { repo } = memoryDatabase();
  const { chat, turn } = await start(repo);
  await assert.rejects(repo.startTurn(chat.id, "user_OTHER", turn), { status: 404 });
  await assert.rejects(repo.startTurn(chat.id, owner, { ...turn, text: "Changed" }), { status: 409 });
  const first = await repo.startTurn(chat.id, owner, turn);
  await repo.finishTurn(chat.id, first, { text: "Advice" });
  const next = await repo.startTurn(chat.id, owner, { id: createId().toHexString(), text: "A follow-up" });
  await repo.finishTurn(chat.id, next, { text: "Follow-up reply" });
  await assert.rejects(repo.startTurn(chat.id, owner, turn, true), { status: 409 });
});

test("metadata pagination and full-content search stay within the owner's history", async () => {
  const { repo, queries } = memoryDatabase();
  for (let index = 0; index < 35; index++) await repo.createChat({ ...values, title: "Conversation " + index, content: index === 0 ? "Find C++ pathways" : values.content });
  await repo.createChat({ ...values, userId: "user_OTHER", title: "Private conversation", content: "Find C++ pathways" });
  const first = await repo.getChats(owner);
  assert.equal(first.length, 30);
  assert.equal("messages" in first[0], false);
  assert.equal("userId" in first[0], false);
  assert.equal(queries.filter((query) => query.name === "message").length, 0);
  const second = await repo.getChats(owner, { before: first.at(-1).id });
  assert.equal(second.length, 5);
  assert.equal(new Set([...first, ...second].map((chat) => chat.id)).size, 35);
  const search = await repo.getChats(owner, { search: "C++" });
  assert.equal(search.length, 1);
  assert.equal(search[0].title, "Conversation 0");
});

test("older messages page without missing or duplicating tied timestamps", async () => {
  const { repo } = memoryDatabase();
  const { chat } = await start(repo);
  await repo.addMessages(chat.id, Array.from({ length: 100 }, (_, index) => ({ content: "Message " + index, messageRole: index % 2 ? "ASSISTANT" : "USER" })));
  const first = await repo.getChat(chat.id, owner);
  const second = await repo.getChat(chat.id, owner, { before: first.messages[0].id });
  const third = await repo.getChat(chat.id, owner, { before: second.messages[0].id });
  assert.equal(first.messages.length, 50);
  assert.equal(second.messages.length, 50);
  assert.equal(third.messages.length, 1);
  assert.equal(third.hasOlderMessages, false);
  assert.equal(new Set([...first.messages, ...second.messages, ...third.messages].map((message) => message.id)).size, 101);
});

test("message normalization strips reasoning and duplicate client history is never part of model input", () => {
  const stored = [{ id: "a", messageRole: "USER", content: "Choose a stream" }, { id: "b", messageRole: "ASSISTANT", content: JSON.stringify([{ type: "reasoning", text: "private" }, { type: "text", text: "Explore your interests" }]) }];
  assert.equal(messageText(stored[1]), "Explore your interests");
  assert.deepEqual(modelHistory(stored, "b"), [{ role: "user", content: "Choose a stream" }]);
  assert.throws(() => validateTurn({ id: "bad", text: "Hello" }), /Invalid message ID/);
  assert.throws(() => validateTurn({ id: createId().toHexString(), text: "x".repeat(6001) }), /6000/);
});


test("context stays bounded and begins with a user turn", () => {
  const messages = Array.from({ length: 20 }, (_, index) => ({ id: String(index), messageRole: index % 2 ? "ASSISTANT" : "USER", content: "x".repeat(5000) }));
  messages.push({ id: "latest", messageRole: "USER", content: "My latest question" });
  const history = modelHistory(messages, "not-present");
  assert.equal(history[0].role, "user");
  assert.ok(history.reduce((total, item) => total + item.content.length, 0) <= 32_000);
  assert.equal(history.at(-1).content, "My latest question");
});

test("a preceding reply with the same timestamp is never replaced by a later user turn", async () => {
  const { repo, documents } = memoryDatabase();
  const { chat, turn } = await start(repo);
  const first = await repo.startTurn(chat.id, owner, turn);
  await repo.finishTurn(chat.id, first, { text: "Original reply" });
  const [nextUser] = await repo.addMessages(chat.id, [{ content: "New question", messageRole: "USER" }]);
  const sameTime = new Date(1000);
  documents.message.forEach((message) => { message.createdAt = sameTime; });
  const next = await repo.startTurn(chat.id, owner, { id: nextUser.id, text: nextUser.content });
  assert.notEqual(next.assistantId, first.assistantId);
  await repo.finishTurn(chat.id, next, { text: "New reply" });
  const reopened = await repo.getChat(chat.id, owner);
  assert.equal(reopened.messages.find((message) => message.id === first.assistantId).content, "Original reply");
  assert.equal(reopened.messages.length, 4);
});
