"use server";

import { currentUser } from "@/modules/authentication/actions";
import { chatRepository } from "../data";
import { profileRepository } from "@/modules/profile/data";
import { generateChat, getDefaultModel } from "@/providers/openai";
import { counselingSystem } from "@/lib/prompt";
import { modelHistory, MAX_MESSAGE_LENGTH, validateTurn } from "../messages";
import { createId } from "@/providers/mongodb";
import { revalidatePath } from "next/cache";

// Compatibility for older callers. Both paths share the same ownership checks,
// turn lease, stable message IDs, and server-controlled counseling model.
export async function createMessageInChat(values, chatId) {
  const user = await currentUser();
  if (!user) return { success: false, message: "Please sign in." };
  let generation;
  try {
    const turn = validateTurn({ id: createId().toHexString(), text: values?.content });
    const model = getDefaultModel();
    const profile = await profileRepository.get(user.id);
    generation = await chatRepository.startTurn(chatId, user.id, turn, false, model);
    const text = await generateChat({ model, messages: modelHistory(generation.messages, generation.assistantId), system: counselingSystem(profile) });
    await chatRepository.finishTurn(chatId, generation, { text });
    const chat = await chatRepository.getChat(chatId, user.id);
    revalidatePath("/chat/" + chatId);
    return { success: true, data: { userMessage: chat.messages.find((message) => message.id === turn.id), Assistantmessage: chat.messages.find((message) => message.id === generation.assistantId) } };
  } catch {
    if (generation) await chatRepository.finishTurn(chatId, generation, { status: "failed" }).catch(() => {});
    return { success: false, message: "Could not finish this message. Open the conversation and retry." };
  }
}

export async function createChatWithMessage(values) {
  const user = await currentUser();
  if (!user) return { success: false, message: "Please sign in." };
  const content = typeof values?.content === "string" ? values.content.trim() : "";
  if (!content || content.length > MAX_MESSAGE_LENGTH) return { success: false, message: "Write a message between 1 and 6000 characters." };
  try {
    const data = await chatRepository.createChat({ userId: user.id, title: content.slice(0, 70), content, model: getDefaultModel() });
    revalidatePath("/");
    return { success: true, data };
  } catch { return { success: false, message: "Could not start a conversation." }; }
}

export async function getAllChats() {
  const user = await currentUser();
  if (!user) return { success: false, message: "Please sign in." };
  try { return { success: true, data: await chatRepository.getChats(user.id) }; }
  catch { return { success: false, message: "Could not load conversations." }; }
}

export async function getChatById(chatId) {
  const user = await currentUser();
  if (!user) return { success: false, message: "Please sign in." };
  try {
    const data = await chatRepository.getChat(chatId, user.id);
    return data ? { success: true, data } : { success: false, message: "Conversation not found." };
  } catch { return { success: false, message: "Could not load the conversation." }; }
}

export async function deleteChat(chatId) {
  const user = await currentUser();
  if (!user) return { success: false, message: "Please sign in." };
  try {
    if (!await chatRepository.deleteChat(chatId, user.id)) return { success: false, message: "Conversation not found." };
    revalidatePath("/");
    return { success: true };
  } catch { return { success: false, message: "Could not delete the conversation." }; }
}
