import { createChatStream } from "../modules/chat/stream.js";
import { MAX_MESSAGE_LENGTH, validateTurn } from "../modules/chat/messages.js";
import { profileSchema } from "../modules/profile/schema.js";
import { apiError, privateJSON, readJSON } from "./http.js";

export function createApplicationApi({ currentUser, chatRepository, profileRepository, getDefaultModel, streamChat }) {
  const respond = createChatStream({ repository: chatRepository, streamChat });
  const authenticated = (handler, fallback) => async (request, context) => {
    try {
      const requestStarted = performance.now();
      const user = await currentUser();
      const authMs = Math.round(performance.now() - requestStarted);
      if (!user) return privateJSON({ error: "Please sign in to continue." }, { status: 401 });
      return await handler(request, context, user, { requestStarted, authMs });
    } catch (error) { return apiError(error, fallback); }
  };

  return {
    list: authenticated(async (request, _, user) => {
      const params = new URL(request.url).searchParams;
      const chats = await chatRepository.getChats(user.id, { search: params.get("search") || "", before: params.get("before"), limit: 31 });
      return privateJSON({ chats: chats.slice(0, 30), nextCursor: chats.length > 30 ? chats[29].id : null });
    }, "Could not load your conversations."),
    create: authenticated(async (request, _, user) => {
      const body = await readJSON(request);
      const content = typeof body.content === "string" ? body.content.trim() : "";
      if (!content || content.length > MAX_MESSAGE_LENGTH) return privateJSON({ error: "Write a message between 1 and 6000 characters." }, { status: 400 });
      const chat = await chatRepository.createChat({ userId: user.id, title: content.slice(0, 70), content, model: getDefaultModel() });
      return privateJSON({ chat }, { status: 201 });
    }, "Could not start the conversation. Your draft has been kept."),
    get: authenticated(async (request, { params }, user) => {
      const { chatId } = await params;
      const chat = await chatRepository.getChat(chatId, user.id, { before: new URL(request.url).searchParams.get("before") });
      return chat ? privateJSON({ chat }) : privateJSON({ error: "Conversation not found." }, { status: 404 });
    }, "Could not load this conversation."),
    remove: authenticated(async (_, { params }, user) => {
      const { chatId } = await params;
      return await chatRepository.deleteChat(chatId, user.id) ? privateJSON({ success: true }) : privateJSON({ error: "Conversation not found." }, { status: 404 });
    }, "Could not delete this conversation."),
    send: authenticated(async (request, _, user, timing) => {
      const prepareStarted = timing.requestStarted;
      const body = await readJSON(request);
      let turn;
      try { turn = validateTurn(body.turn); }
      catch (error) { return privateJSON({ error: error.message }, { status: 400 }); }
      // Never accept client-selected models, roles, or replacement histories.
      const databaseStarted = performance.now();
      const profile = await profileRepository.get(user.id);
      return respond({ request, chatId: body.chatId, userId: user.id, turn, retry: body.retry === true, model: getDefaultModel(), profile, prepareStarted, databaseStarted, authMs: timing.authMs });
    }, "Could not connect to your counselor. Please retry your message."),
    stop: authenticated(async (request, _, user) => {
      const { chatId } = await readJSON(request);
      return await chatRepository.stopTurn(chatId, user.id) ? privateJSON({ success: true }) : privateJSON({ error: "Conversation not found." }, { status: 404 });
    }, "Could not stop the reply. Please try again."),
    getProfile: authenticated(async (_, __, user) => privateJSON({ profile: await profileRepository.get(user.id) }), "Could not load your profile."),
    saveProfile: authenticated(async (request, _, user) => {
      const result = profileSchema.safeParse(await readJSON(request));
      if (!result.success) return privateJSON({ error: "Please check the highlighted fields.", fields: Object.fromEntries(result.error.issues.map((issue) => [issue.path[0], issue.message])) }, { status: 400 });
      return privateJSON({ profile: await profileRepository.save(user.id, result.data) });
    }, "Could not save your profile. Please try again."),
    clearProfile: authenticated(async (_, __, user) => privateJSON({ profile: await profileRepository.clear(user.id) }), "Could not clear your education details."),
  };
}
