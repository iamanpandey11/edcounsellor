import { redirect } from "next/navigation";
import { currentUser } from "@/modules/authentication/actions";
import AppShell from "@/modules/chat/components/app-shell";

export default async function Layout({ children }) {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  return <AppShell user={user}>{children}</AppShell>;
}
