import { redirect } from "next/navigation";
import { getAllChats } from "@/modules/chat/actions";
import Header from "@/modules/chat/components/header";
import { currentUser } from "@/modules/authentication/actions";
import { ChatSidebar } from "@/modules/chat/components/chat-sidebar";

export default async function Layout({ children }) {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  const { data: chats } = await getAllChats();

  return (
    <div className="flex h-screen overflow-hidden">
      <ChatSidebar user={user} chats={chats} />
      <main className="flex-1 overflow-hidden">
        <Header />
        {children}
      </main>
    </div>
  );
}
