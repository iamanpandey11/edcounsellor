import ChatMessageView from "@/modules/chat/components/chat-message-view";
import { browserUser } from "@fixture/server.mjs";
export default function Home() { return <ChatMessageView user={browserUser} />; }
