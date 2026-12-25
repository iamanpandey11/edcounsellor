import { getSignInUrl, handleAuth, signOut, withAuth } from "@workos-inc/authkit-nextjs";
import { cache } from "react";
import { redirect } from "next/navigation";
import { normalizeWorkOSUser } from "./workos-user.js";

export const getCurrentUser = cache(async () => {
  const { user } = await withAuth();
  return normalizeWorkOSUser(user);
});

export async function startSignIn() {
  if (await getCurrentUser()) redirect("/");
  redirect(await getSignInUrl({ returnTo: "/" }));
}

export const authCallback = handleAuth({ returnPathname: "/" });

export async function signOutUser() {
  const returnTo = new URL("/sign-in", process.env.NEXT_PUBLIC_WORKOS_REDIRECT_URI).toString();
  await signOut({ returnTo });
}
