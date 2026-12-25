"use server";

import { getCurrentUser, signOutUser } from "@/providers/workos";

export const currentUser = async () => getCurrentUser();
export const logout = async () => signOutUser();
