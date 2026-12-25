// Isolated browser fixture. Never mounted in the production application.
import { streamText, simulateReadableStream } from "ai";
import { memoryDatabase } from "../helpers/memory-db.mjs";
import { createProfileRepository } from "../../src/modules/profile/data.js";
import { createApplicationApi } from "../../src/lib/application-api.js";

export const browserUser = { id: "user_BROWSER", name: "Aarav Sharma", email: "student@example.test" };
const state = globalThis.edcounselorBrowserFixture ??= { ...memoryDatabase(), failNext: false };
export const fixtureState = state;
const profileRepository = createProfileRepository(async () => state.database);

function simulatedCounselor(settings) {
  const text = "Start with the subjects you enjoy.\n\nScience, Commerce, Humanities, and vocational routes can all be worth exploring. Compare the subject demands, your interests, and what is available locally.\n\n**A useful next step:** tell me two subjects you like and one you find difficult.";
  const model = {
    specificationVersion: "v2", provider: "browser-fixture", modelId: "fixture-model", supportedUrls: {},
    async doStream() {
      if (state.failNext) { state.failNext = false; throw new Error("Simulated provider failure"); }
      return { stream: simulateReadableStream({ initialDelayInMs: 50, chunkDelayInMs: 35, chunks: [
        { type: "stream-start", warnings: [] }, { type: "text-start", id: "answer" },
        ...text.split(/(?<=\s)/).map((word) => ({ type: "text-delta", id: "answer", delta: word })),
        { type: "text-end", id: "answer" },
        { type: "finish", finishReason: "stop", usage: { inputTokens: 10, outputTokens: 60, totalTokens: 70 } },
      ] }) };
    },
  };
  return streamText({ ...settings, model, maxRetries: 0 });
}

export const api = createApplicationApi({
  currentUser: async () => browserUser,
  chatRepository: state.repo, profileRepository,
  getDefaultModel: () => "fixture-model", streamChat: simulatedCounselor,
});

export async function reset(request) {
  for (const name of Object.keys(state.documents)) state.documents[name] = [];
  state.failNext = new URL(request.url).searchParams.get("failNext") === "1";
  return Response.json({ success: true });
}

export async function seed() {
  for (let index = 0; index < 35; index++) {
    const chat = await state.repo.createChat({ userId: browserUser.id, title: "Conversation " + index, content: index === 0 ? "Explore C++ education paths" : "I am exploring my options.", model: "fixture-model" });
    if (index === 34) await state.repo.addMessages(chat.id, Array.from({ length: 100 }, (_, position) => ({ content: "Saved message " + position, messageRole: position % 2 ? "ASSISTANT" : "USER" })));
  }
  return Response.json({ success: true });
}
