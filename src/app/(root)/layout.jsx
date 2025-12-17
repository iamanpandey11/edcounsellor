import React from "react";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAllChats } from "@/modules/chat/actions";
import Header from "@/modules/chat/components/header";
import { currentUser } from "@/modules/authentication/actions";
import { ChatSidebar } from "@/modules/chat/components/chat-sidebar";

const Layout = async ({ children }) => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  const user = await currentUser();

  const { data: chats } = await getAllChats();

  if (!session) {
    return redirect("/sign-in");
  }
  return (
    <div className="flex h-screen overflow-hidden">
      <ChatSidebar user={user} chats={chats} />
      <main className="flex-1 overflow-hidden">
        <Header />
        {children}
      </main>
    </div>
  );
};

export default Layout;
