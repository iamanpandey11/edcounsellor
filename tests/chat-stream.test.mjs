import test from "node:test";
import assert from "node:assert/strict";
import { streamText, simulateReadableStream } from "ai";
import { createChatStream } from "../src/modules/chat/stream.js";
import { memoryDatabase } from "./helpers/memory-db.mjs";

async function setup(chunks, options = {}) {
  const { repo } = memoryDatabase();
  const chat = await repo.createChat({ userId: "user_STUDENT", title: "My next step", content: "What should I choose after Class 10?", model: "test-model" });
  const model = {
    specificationVersion: "v2", provider: "test", modelId: "test-model", supportedUrls: {}, doStreamCalls: [],
    async doStream(settings) {
      this.doStreamCalls.push(settings);
      return { stream: simulateReadableStream({ chunks, initialDelayInMs: null, chunkDelayInMs: options.delay || null }) };
    },
  };
  const respond = createChatStream({ repository: repo, streamChat: ({ model: _, ...settings }) => streamText({ ...settings, model, maxRetries: 0 }) });
  const controller = new AbortController();
  const response = await respond({
    request: new Request("http://localhost/api/chat", { signal: controller.signal }),
    chatId: chat.id, userId: "user_STUDENT", turn: { id: chat.messages[0].id, text: chat.messages[0].content },
    retry: false, model: "test-model", profile: { interests: "History" },
  });
  return { repo, chat, response, model, controller };
}

const finish = { type: "finish", finishReason: "stop", usage: { inputTokens: 10, outputTokens: 8, totalTokens: 18 } };
const normalChunks = [
  { type: "stream-start", warnings: [] },
  { type: "reasoning-start", id: "r1" },
  { type: "reasoning-delta", id: "r1", delta: "Internal private work" },
  { type: "reasoning-end", id: "r1" },
  { type: "text-start", id: "t1" },
  { type: "text-delta", id: "t1", delta: "Explore your interests." },
  { type: "text-end", id: "t1" }, finish,
];

test("stream response uses stable IDs, saves the final answer and excludes internal reasoning", { timeout: 10_000 }, async () => {
  const { repo, chat, response, model } = await setup(normalChunks);
  const body = await response.text();
  const saved = await repo.getChat(chat.id, "user_STUDENT");
  assert.equal(saved.messages.length, 2);
  assert.equal(saved.messages[1].content, "Explore your interests.");
  assert.equal(saved.messages[1].status, "complete");
  assert.equal(saved.isGenerating, false);
  assert.match(body, new RegExp(saved.messages[1].id));
  assert.doesNotMatch(body, /Internal private work|reasoning-delta/);
  assert.match(response.headers.get("server-timing"), /prepare;dur=/);
  assert.equal(model.doStreamCalls[0].prompt.filter((entry) => entry.role === "user").length, 1);
  assert.match(model.doStreamCalls[0].prompt[0].content, /History/);
});

test("provider failures save a failed reply and send a safe retry message", { timeout: 10_000 }, async () => {
  const { repo, chat, response } = await setup([
    { type: "stream-start", warnings: [] }, { type: "error", error: new Error("Secret provider debug detail") },
  ]);
  const body = await response.text();
  assert.doesNotMatch(body, /Secret provider debug detail/);
  assert.match(body, /Please retry/);
  const saved = await repo.getChat(chat.id, "user_STUDENT");
  assert.equal(saved.messages.at(-1).status, "failed");
  assert.equal(saved.isGenerating, false);
});

test("disconnect abort preserves partial output and releases the generation lease", { timeout: 10_000 }, async () => {
  const { repo, chat, response, controller } = await setup([
    { type: "stream-start", warnings: [] }, { type: "text-start", id: "t1" },
    { type: "text-delta", id: "t1", delta: "Partial answer" },
    { type: "text-delta", id: "t1", delta: " that should not arrive" },
    { type: "text-end", id: "t1" }, finish,
  ], { delay: 40 });
  const reader = response.body.getReader();
  let body = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    body += new TextDecoder().decode(value);
    if (body.includes("Partial answer")) controller.abort();
  }
  const saved = await repo.getChat(chat.id, "user_STUDENT");
  assert.equal(saved.messages.at(-1).status, "interrupted");
  assert.equal(saved.messages.at(-1).content, "Partial answer");
  assert.equal(saved.isGenerating, false);
});
