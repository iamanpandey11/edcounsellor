"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle } from "lucide-react";
import ChatWelcomeTabs from "./chat-welcome-tabs";
import CounselorComposer from "./counselor-composer";
import { apiFetch } from "../client";

export default function ChatMessageView({ user }) {
  const [draft, setDraft] = useState("");
  const [focusKey, setFocusKey] = useState(0);
  const input = useRef(null);
  const router = useRouter();
  const queryClient = useQueryClient();
  const creation = useMutation({
    mutationFn: (content) => apiFetch("/api/chats", { method: "POST", body: JSON.stringify({ content }) }),
    onSuccess: ({ chat }) => {
      queryClient.setQueryData(["conversation", chat.id], { chat });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      router.push("/chat/" + chat.id + "?start=1");
    },
  });
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
        <div className="flex min-h-full flex-col justify-center">
          <ChatWelcomeTabs userName={user?.name} onMessageSelect={(text) => { setDraft(text); setFocusKey((key) => key + 1); }} />
        </div>
      </div>
      <div className="mx-auto w-full max-w-[780px] shrink-0 px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 sm:px-8 sm:pb-6">
        {creation.isError && <p role="alert" className="mb-3 flex items-start gap-2 text-sm text-destructive"><AlertCircle className="mt-0.5 size-4 shrink-0" />{creation.error.message}</p>}
        {creation.isPending && <p role="status" className="mb-2 truncate px-1 text-sm text-muted-foreground">Starting your conversation...</p>}
        <CounselorComposer value={draft} onChange={setDraft} onSubmit={() => creation.mutate(draft.trim())} busy={creation.isPending} inputRef={input} focusKey={focusKey} />
        <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">Your interests. Your pace. Your path.</p>
      </div>
    </div>
  );
}
