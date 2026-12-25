export const MAX_MESSAGE_LENGTH = 6000;

export function messageText(message) {
  if (Array.isArray(message?.parts)) return message.parts.filter((part) => part.type === "text").map((part) => part.text || "").join("\n");
  if (typeof message?.content !== "string") return "";
  try {
    const parts = JSON.parse(message.content);
    if (Array.isArray(parts)) return messageText({ parts });
  } catch { /* Older conversations store plain text. */ }
  return message.content;
}

export function toUIMessage(message) {
  return {
    id: message.id,
    role: message.messageRole?.toLowerCase() || message.role,
    parts: [{ type: "text", text: messageText(message) }],
    metadata: { status: message.status || "complete", createdAt: message.createdAt },
  };
}

// The database is authoritative. The client sends only the current user turn.
export function modelHistory(messages, assistantId) {
  const history = messages.filter((message) => message.id !== assistantId && messageText(message).trim())
    .map((message) => ({ role: message.messageRole.toLowerCase(), content: messageText(message) }));
  const recent = [];
  let characters = 0;
  for (const message of history.toReversed()) {
    if (characters + message.content.length > 32_000) break;
    recent.unshift(message);
    characters += message.content.length;
  }
  while (recent[0]?.role === "assistant") recent.shift();
  return recent;
}

export function newMessageId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function validateTurn(input) {
  if (!input || !/^[a-f0-9]{24}$/i.test(input.id || "")) throw new Error("Invalid message ID");
  const text = typeof input.text === "string" ? input.text.trim() : "";
  if (!text || text.length > MAX_MESSAGE_LENGTH) throw new Error(`Write a message between 1 and ${MAX_MESSAGE_LENGTH} characters.`);
  return { id: input.id, text };
}
