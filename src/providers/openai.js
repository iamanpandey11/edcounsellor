import { createOpenAI } from "@ai-sdk/openai";
import { convertToModelMessages, generateText, streamText } from "ai";

export const getDefaultModel = () => process.env.OPENAI_MODEL || "gpt-4o-mini";

function getOpenAI() {
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not configured");
  return createOpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

const counselingTemperature = (model) => /^gpt-4(?:o|\.1)/.test(model) ? { temperature: 0.3 } : {};

export function streamChat({ model = getDefaultModel(), messages, system, ...options }) {
  return streamText({ model: getOpenAI()(model), messages, system, maxOutputTokens: 1800, maxRetries: 1, ...counselingTemperature(model), ...options });
}

export async function generateChat({ model = getDefaultModel(), messages, system }) {
  const { text } = await generateText({ model: getOpenAI()(model), messages, system, maxOutputTokens: 1800, maxRetries: 1, ...counselingTemperature(model) });
  return text;
}

export function toModelMessages(messages) {
  return convertToModelMessages(messages);
}

export async function listModels() {
  getOpenAI();
  const response = await fetch("https://api.openai.com/v1/models", {
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`OpenAI API error: ${response.status}`);
  const { data } = await response.json();
  const defaultModel = getDefaultModel();
  const models = data
    .filter(({ id }) =>
      /^(gpt-(?:4(?:o|\.1)|[5-9])|o[1-9](?:-|$))/.test(id) &&
      !/(audio|realtime|transcribe|tts|image|instruct|search|deep-research|codex)/.test(id)
    )
    .map(({ id }) => ({ id, name: id, description: "OpenAI language model" }))
    .sort((a, b) => {
      if (a.id === defaultModel) return -1;
      if (b.id === defaultModel) return 1;
      return a.id.localeCompare(b.id);
    });


  return models;
}
