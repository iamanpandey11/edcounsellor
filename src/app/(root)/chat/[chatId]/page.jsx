import { Suspense } from "react";
import MessageViewWithForm from "@/modules/chat/components/message-view-form";

export const metadata = { title: "Your conversation" };

export default async function Page({ params }) {
  const { chatId } = await params;
  return <Suspense fallback={<div role="status" className="m-auto p-8 text-sm text-muted-foreground">Opening your conversation...</div>}><MessageViewWithForm key={chatId} chatId={chatId} /></Suspense>;
}
