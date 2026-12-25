"use server";

import { currentUser } from "@/modules/authentication/actions";
import { chatRepository } from "../data";
import { MessageRole } from "../constants";
import { generateChat, getDefaultModel, toModelMessages } from "@/providers/openai";
import { CHAT_SYSTEM_PROMPT } from "@/lib/prompt";
import { revalidatePath } from "next/cache";

export const createMessageInChat = async (values, chatId) => {
  const user = await currentUser();
  if (!user) return { success: false, message: "Unauthorized user" };
  const { content, model = getDefaultModel() } = values;
  if (!content?.trim()) return { success: false, message: "Message content is required" };
  const chat = await chatRepository.getChat(chatId, user.id);
  if (!chat) return { success: false, message: "Chat not found" };
  const [userMessage] = await chatRepository.addMessages(chatId, [{ content, model, messageRole: MessageRole.USER }]);
  const history = [...chat.messages, userMessage].map((message) => {
    let parts;
    try { parts = JSON.parse(message.content); } catch { parts = null; }
    return {
      id: message.id, role: message.messageRole.toLowerCase(),
      parts: Array.isArray(parts) ? parts.filter((part) => part.type === "text") : [{ type: "text", text: message.content }],
    };
  });
  const text = await generateChat({ model, messages: toModelMessages(history), system: CHAT_SYSTEM_PROMPT });
  const [Assistantmessage] = await chatRepository.addMessages(chatId, [{ content: text, model, messageRole: MessageRole.ASSISTANT }]);
  revalidatePath(`/chat/${chatId}`);
  return { success: true, message: "Message sent successfully", data: { userMessage, Assistantmessage } };
};

export const createChatWithMessage = async (values) => {
  try {
    const user = await currentUser();
    if (!user) return { success: false, message: "Unauthorized user" };
    const { content, model = getDefaultModel() } = values;
    if (!content?.trim()) return { success: false, message: "Message content is required" };
    const title = content.slice(0, 50) + (content.length > 50 ? "..." : "");
    const chat = await chatRepository.createChat({ userId: user.id, title, model, content });
    revalidatePath("/");
    return { success: true, message: "Chat created successfully", data: chat };
  } catch (error) {
    console.error("Error creating chat:", error);
    return { success: false, message: "Failed to create chat" };
  }
};

export const getAllChats = async () => {
  try {
    const user = await currentUser();
    if (!user) return { success: false, message: "Unauthorized user" };
    return { success: true, message: "Chats fetched successfully", data: await chatRepository.getChats(user.id) };
  } catch (error) {
    console.error("Error fetching chats:", error);
    return { success: false, message: "Failed to fetch chats" };
  }
};

export const getChatById = async (chatId) => {
  try {
    const user = await currentUser();
    if (!user) return { success: false, message: "Unauthorized user" };
    return { success: true, message: "Chat fetched successfully", data: await chatRepository.getChat(chatId, user.id) };
  } catch (error) {
    console.error("Error fetching chat:", error);
    return { success: false, message: "Failed to fetch chat" };
  }
};

export const deleteChat = async (chatId) => {
  try {
    const user = await currentUser();
    if (!user) return { success: false, message: "Unauthorized user" };
    if (!await chatRepository.deleteChat(chatId, user.id)) return { success: false, message: "Chat not found" };
    revalidatePath("/");
    revalidatePath(`/chat/${chatId}`);
    return { success: true, message: "Chat deleted successfully" };
  } catch (error) {
    console.error("Error deleting chat:", error);
    return { success: false, message: "Failed to delete chat" };
  }
};
