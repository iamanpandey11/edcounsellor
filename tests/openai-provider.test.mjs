import test from "node:test";
import assert from "node:assert/strict";
import { listModels, generateChat, toModelMessages } from "../src/providers/openai.js";

function setup(t) {
  const originalFetch = global.fetch;
  const originalKey = process.env.OPENAI_API_KEY;
  const originalModel = process.env.OPENAI_MODEL;
  process.env.OPENAI_API_KEY = "test-key";
  process.env.OPENAI_MODEL = "gpt-4o-mini";
  t.after(() => {
    global.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalKey;
    if (originalModel === undefined) delete process.env.OPENAI_MODEL;
    else process.env.OPENAI_MODEL = originalModel;
  });
}

test("OpenAI model listing excludes non-chat models and prioritizes the configured default", async (t) => {
  setup(t);
  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.openai.com/v1/models");
    assert.equal(options.headers.Authorization, "Bearer test-key");
    return Response.json({ data: ["gpt-4o", "gpt-4o-mini", "o3", "gpt-4o-audio-preview", "gpt-image-1", "text-embedding-3-small"].map((id) => ({ id })) });
  };
  const models = await listModels();
  assert.equal(models[0].id, "gpt-4o-mini");
  assert.equal(models.length, 3);
});

test("OpenAI model listing reports missing configuration and API failures", async (t) => {
  setup(t);
  delete process.env.OPENAI_API_KEY;
  global.fetch = async () => { throw new Error("Should not fetch"); };
  await assert.rejects(listModels(), /OPENAI_API_KEY is not configured/);
  process.env.OPENAI_API_KEY = "test-key";
  global.fetch = async () => new Response(null, { status: 401 });
  await assert.rejects(listModels(), /OpenAI API error: 401/);
});

test("text generation uses the direct OpenAI Responses API with converted messages", async (t) => {
  setup(t);
  global.fetch = async (url, options) => {
    assert.equal(String(url), "https://api.openai.com/v1/responses");
    const body = JSON.parse(options.body);
    assert.equal(body.model, "gpt-4o-mini");
    assert.equal(body.input.at(-1).content[0].text, "Study advice");
    return Response.json({
      id: "resp_test", object: "response", created_at: 1700000000, model: body.model, status: "completed",
      output: [{ type: "message", id: "msg_test", status: "completed", role: "assistant", content: [{ type: "output_text", text: "Make a study plan.", annotations: [] }] }],
      usage: { input_tokens: 4, output_tokens: 5, total_tokens: 9 },
    });
  };
  const messages = toModelMessages([{ id: "user_test", role: "user", parts: [{ type: "text", text: "Study advice" }] }]);
  assert.equal(await generateChat({ messages, system: "Help students" }), "Make a study plan.");
});
