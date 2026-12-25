import { currentUser } from "@/modules/authentication/actions";
import { chatRepository } from "@/modules/chat/data";
import { profileRepository } from "@/modules/profile/data";
import { streamChat, getDefaultModel } from "@/providers/openai";
import { createApplicationApi } from "./application-api";

export const applicationApi = createApplicationApi({ currentUser, chatRepository, profileRepository, streamChat, getDefaultModel });
