import { CHAT_SYSTEM_PROMPT } from "@/lib/prompt";
import { streamChat, getDefaultModel, toModelMessages } from "@/providers/openai";
import { currentUser } from "@/modules/authentication/actions";
import { chatRepository } from "@/modules/chat/data";
import { MessageRole } from "@/modules/chat/constants";

function convertStoredMessageToUI(message) {
  let parts;
  try { parts = JSON.parse(message.content); } catch { parts = null; }
  const textParts = Array.isArray(parts)
    ? parts.filter((part) => part.type === "text")
    : [{ type: "text", text: message.content }];
  if (!textParts.length) return null;
  return { id: message.id, role: message.messageRole.toLowerCase(), parts: textParts };
}

function extractPartsAsJSON(message) {
  return JSON.stringify(Array.isArray(message.parts)
    ? message.parts
    : [{ type: "text", text: message.content || "" }]);
}

export async function POST(req) {
  try {
    const user = await currentUser();
    if (!user) return Response.json({ error: "Unauthorized user" }, { status: 401 });
    const { chatId, messages: newMessages, model: requestedModel, skipUserMessage } = await req.json();
    const chat = await chatRepository.getChat(chatId, user.id);
    if (!chat) return Response.json({ error: "Chat not found" }, { status: 404 });
    const model = requestedModel || chat.model || getDefaultModel();
    const previousMessages = chat.messages.map(convertStoredMessageToUI).filter(Boolean);
    const normalizedNewMessages = (Array.isArray(newMessages) ? newMessages : [newMessages]).filter(Boolean);
    const allUIMessages = [...previousMessages, ...normalizedNewMessages];
    const textMessages = allUIMessages.map((message) => ({
      ...message,
      parts: (message.parts || []).filter((part) => part.type === "text" && part.text),
    })).filter((message) => message.parts.length);
    const result = streamChat({ model, messages: toModelMessages(textMessages), system: CHAT_SYSTEM_PROMPT });

    return result.toUIMessageStreamResponse({
      sendReasoning: true,
      originalMessages: allUIMessages,
      onFinish: async ({ responseMessage }) => {
        try {
          const messagesToSave = [];
          const latestUserMessage = normalizedNewMessages.at(-1);
          if (!skipUserMessage && latestUserMessage?.role === "user") {
            messagesToSave.push({ content: extractPartsAsJSON(latestUserMessage), messageRole: MessageRole.USER, model });
          }
          if (responseMessage?.parts?.length) {
            messagesToSave.push({ content: extractPartsAsJSON(responseMessage), messageRole: MessageRole.ASSISTANT, model });
          }
          await chatRepository.addMessages(chatId, messagesToSave);
        } catch (error) {
          console.error("Error saving messages:", error);
        }
      },
    });
  } catch (error) {
    console.error("Chat API error:", error);
    return Response.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
