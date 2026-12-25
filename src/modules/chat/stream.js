import { consumeStream } from "ai";
import { modelHistory } from "./messages.js";
import { counselingSystem } from "../../lib/prompt.js";

export function createChatStream({ repository, streamChat }) {
  return async function respond({ request, chatId, userId, turn, retry, model, profile, prepareStarted = performance.now(), databaseStarted = performance.now(), authMs = 0 }) {
    const generation = await repository.startTurn(chatId, userId, turn, retry, model);
    const controller = new AbortController();
    const signal = AbortSignal.any([request.signal, controller.signal, AbortSignal.timeout(90_000)]);
    let text = "";
    let hadError = false;
    let firstTextMs;
    let saving = false;
    let finalizing;
    const prepareMs = Math.round(performance.now() - prepareStarted);
    const databaseMs = Math.round(performance.now() - databaseStarted);
    const finalize = (status) => {
      if (!finalizing) {
        clearInterval(checkpoint);
        finalizing = repository.finishTurn(chatId, generation, { text, status }).then(() => {
          console.info("chat_timing", { authMs, databaseMs, prepareMs, firstTextMs, totalMs: Math.round(performance.now() - prepareStarted), status });
        });
      }
      return finalizing;
    };
    const checkpoint = setInterval(async () => {
      if (saving || finalizing) return;
      saving = true;
      try {
        const shouldStop = await repository.checkpointTurn(chatId, generation, text);
        if (shouldStop) controller.abort();
      } catch { hadError = true; controller.abort(); }
      finally { saving = false; }
    }, 1500);
    try {
      const result = streamChat({
        model,
        messages: modelHistory(generation.messages, generation.assistantId),
        system: counselingSystem(profile),
        abortSignal: signal,
        onChunk: ({ chunk }) => {
          if (chunk.type === "text-delta") {
            firstTextMs ??= Math.round(performance.now() - prepareStarted);
            text += chunk.text;
          }
        },
        onError: () => { hadError = true; },
      });
      return result.toUIMessageStreamResponse({
        generateMessageId: () => generation.assistantId,
        sendReasoning: false,
        onError: () => { hadError = true; return "Your counselor could not finish the reply. Please retry."; },
        messageMetadata: ({ part }) => part.type === "start" ? { status: "streaming" } : part.type === "finish" ? { status: hadError ? "failed" : "complete" } : undefined,
        onFinish: async ({ isAborted }) => {
          await finalize(hadError ? "failed" : isAborted || signal.aborted ? "interrupted" : "complete");
        },
        consumeSseStream: ({ stream }) => consumeStream({ stream, onError: () => { hadError = true; } }),
        headers: { "Cache-Control": "no-store", "Server-Timing": "auth;dur=" + authMs + ", database;dur=" + databaseMs + ", prepare;dur=" + prepareMs, "X-Accel-Buffering": "no" },
      });
    } catch (error) {
      hadError = true;
      await finalize(signal.aborted ? "interrupted" : "failed");
      throw error;
    }
  };
}
