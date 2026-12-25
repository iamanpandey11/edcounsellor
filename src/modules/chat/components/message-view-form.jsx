"use client";

import { lazy, memo, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowDown, ArrowLeft, Check, Copy, LoaderCircle, RefreshCw, Sprout } from "lucide-react";
import { Button } from "@/components/ui/button";
import CounselorComposer from "./counselor-composer";
import { apiFetch } from "../client";
import { messageText, newMessageId, toUIMessage } from "../messages";

const Markdown = lazy(() => import("@/components/ai-elements/response").then((module) => ({ default: module.Response })));

const CounselorMessage = memo(function CounselorMessage({ message }) {
  const [copied, setCopied] = useState(false);
  const text = messageText(message);
  const isUser = message.role === "user";
  const interrupted = ["interrupted", "failed"].includes(message.metadata?.status);
  if (isUser) return <article aria-label="Your message" className="mb-8 flex justify-end"><p className="max-w-[90%] rounded-[20px] rounded-br-md bg-accent px-5 py-3.5 whitespace-pre-wrap text-base leading-7 text-accent-foreground sm:max-w-[80%]">{text}</p></article>;
  return (
    <article aria-label="Counselor reply" className="mb-8 min-w-0">
      <div className="mb-3 flex items-center gap-2.5"><span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Sprout className="size-4" /></span><span className="text-xs font-medium">EdCounselor</span></div>
      {text && <div className="min-w-0 text-base"><Suspense fallback={<p className="whitespace-pre-wrap leading-7">{text}</p>}><Markdown className="counselor-response">{text}</Markdown></Suspense></div>}
      {interrupted && <p className="mt-3 text-xs text-muted-foreground">{message.metadata.status === "failed" ? "This reply could not be completed. You can retry below." : "Reply stopped here. Retry, or ask a follow-up."}</p>}
      {text && message.metadata?.status !== "streaming" && <button className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-xs text-muted-foreground hover:text-primary" aria-label={copied ? "Reply copied" : "Copy reply"} onClick={async () => {
        try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
      }}>{copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}<span>{copied ? "Copied" : "Copy"}</span></button>}
    </article>
  );
});

function ConversationThread({ initialChat, onRefresh }) {
  const chatId = initialChat.id;
  const searchParams = useSearchParams();
  const shouldStart = searchParams.get("start") === "1";
  const queryClient = useQueryClient();
  const [input, setInput] = useState("");
  const [hasOlder, setHasOlder] = useState(initialChat.hasOlderMessages);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [operationError, setOperationError] = useState("");
  const [showLatest, setShowLatest] = useState(false);
  const [stopped, setStopped] = useState(false);
  const scroll = useRef(null);
  const follow = useRef(true);
  const autoStarted = useRef(false);
  const sending = useRef(false);
  const busyRef = useRef(false);
  const sentDraft = useRef("");
  const stopRef = useRef(null);

  const transport = useMemo(() => new DefaultChatTransport({
    api: "/api/chat",
    fetch: async (url, options) => {
      const response = await fetch(url, options);
      if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.error || "Could not reach your counselor. Please retry."); }
      return response;
    },
    prepareSendMessagesRequest: ({ messages, trigger }) => {
      const lastUser = messages.findLast((message) => message.role === "user");
      return { body: { chatId, turn: { id: lastUser?.id, text: messageText(lastUser) }, retry: trigger === "regenerate-message" } };
    },
  }), [chatId]);

  const { messages, setMessages, sendMessage, regenerate, stop, status, error, clearError } = useChat({
    id: chatId, messages: initialChat.messages.map(toUIMessage), transport, generateId: newMessageId, experimental_throttle: 50,
    onError: () => { sending.current = false; setInput((current) => current || sentDraft.current); },
    onFinish: ({ message, messages: finished, isAbort, isError, isDisconnect }) => {
      sending.current = false;
      const finalStatus = isAbort ? "interrupted" : isError || isDisconnect ? "failed" : "complete";
      setMessages((current) => current.map((item) => item.id === message.id ? { ...item, metadata: { ...item.metadata, status: finalStatus } } : item));
      queryClient.setQueryData(["conversation", chatId], { chat: {
        ...initialChat, isGenerating: false, hasOlderMessages: hasOlder,
        messages: finished.map((item) => ({ id: item.id, messageRole: item.role.toUpperCase(), content: messageText(item), status: item.id === message.id ? finalStatus : item.metadata?.status || "complete", createdAt: item.metadata?.createdAt })),
      } });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
  });
  const busy = status === "submitted" || status === "streaming";
  busyRef.current = busy;
  stopRef.current = stop;

  useLayoutEffect(() => {
    if (follow.current && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [messages, status]);

  useEffect(() => {
    if (!shouldStart || autoStarted.current || initialChat.isGenerating) return;
    const timer = setTimeout(() => {
      if (autoStarted.current) return;
      autoStarted.current = true;
      const url = new URL(window.location.href);
      url.searchParams.delete("start");
      window.history.replaceState(window.history.state, "", url.pathname + url.search);
      if (initialChat.messages.at(-1)?.messageRole === "USER") { sending.current = true; sendMessage(); }
    }, 0);
    return () => clearTimeout(timer);
  }, [shouldStart, initialChat, sendMessage]);

  useEffect(() => () => {
    if (busyRef.current) {
      fetch("/api/chat/stop", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chatId }), keepalive: true }).catch(() => {});
      stopRef.current?.();
    }
  }, [chatId]);

  const submit = () => {
    if (!input.trim() || busy || sending.current) return;
    follow.current = true;
    setStopped(false);
    setOperationError("");
    const text = input.trim();
    sentDraft.current = text;
    setInput("");
    sending.current = true;
    const lastUser = messages.findLast((message) => message.role === "user");
    if (error && messageText(lastUser) === text) { clearError(); regenerate(); }
    else { clearError(); sendMessage({ text }); }
  };

  const retry = () => {
    if (busy || sending.current) return;
    setStopped(false);
    setOperationError("");
    clearError();
    follow.current = true;
    sending.current = true;
    regenerate();
  };

  const loadOlder = async () => {
    if (loadingOlder) return;
    setLoadingOlder(true);
    setOperationError("");
    try {
      const { chat } = await apiFetch("/api/chats/" + chatId + "?before=" + messages[0].id);
      const height = scroll.current?.scrollHeight || 0;
      const top = scroll.current?.scrollTop || 0;
      follow.current = false;
      setMessages((current) => [...chat.messages.map(toUIMessage).filter((item) => !current.some((existing) => existing.id === item.id)), ...current]);
      setHasOlder(chat.hasOlderMessages);
      requestAnimationFrame(() => { if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight - height + top; });
    } catch (failure) { setOperationError(failure.message); }
    finally { setLoadingOlder(false); }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-[840px] shrink-0 items-center gap-3 px-4 py-4 sm:px-8">
        <Button variant="ghost" size="icon" asChild><Link href="/" aria-label="Start a new conversation"><ArrowLeft className="size-4" /></Link></Button>
        <h1 className="min-w-0 truncate text-sm font-medium">{initialChat.title || "Your conversation"}</h1>
      </div>
      <div className="relative min-h-0 flex-1">
        <div ref={scroll} role="log" aria-label="Conversation messages" aria-live="off" tabIndex={0} className="no-scrollbar h-full min-w-0 overflow-y-auto overscroll-contain focus-visible:outline-offset-[-3px]" onScroll={() => {
          const element = scroll.current;
          follow.current = element.scrollHeight - element.scrollTop - element.clientHeight < 100;
          setShowLatest(!follow.current);
        }}>
          <div className="mx-auto w-full max-w-[780px] px-5 pb-5 pt-4 sm:px-8">
            {hasOlder && <div className="mb-6 text-center"><Button variant="outline" disabled={loadingOlder} onClick={loadOlder}>{loadingOlder ? "Loading..." : "Load earlier messages"}</Button></div>}
            {messages.map((message) => <CounselorMessage key={message.id} message={message} />)}
            {busy && <div role="status" className="flex items-center gap-2.5 pb-5 text-xs text-muted-foreground"><LoaderCircle className="size-4 animate-spin text-primary" />{status === "submitted" ? "Your counselor is getting ready..." : "Your counselor is replying..."}</div>}
            {initialChat.isGenerating && !busy && <div className="rounded-xl border bg-muted p-4 text-sm"><p>A reply is still in progress. Refresh to see the latest saved text.</p><Button variant="outline" className="mt-3" onClick={onRefresh}>Refresh conversation</Button></div>}
          </div>
        </div>
        {showLatest && <Button variant="outline" size="icon" className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-card shadow-md" aria-label="Jump to latest message" onClick={() => { follow.current = true; scroll.current.scrollTo({ top: scroll.current.scrollHeight, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); setShowLatest(false); }}><ArrowDown className="size-4" /></Button>}
      </div>
      <div className="mx-auto w-full max-w-[780px] shrink-0 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-2 sm:px-8 sm:pb-5">
        {(error || operationError) && <div role="alert" className="mb-3 flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive"><AlertCircle className="mt-0.5 size-4 shrink-0" /><span>{operationError || error.message}</span></div>}
        {!busy && messages.some((message) => message.role === "user") && !initialChat.isGenerating && <div className="mb-1 flex items-center justify-between gap-2 px-1">
          <span role="status" className="text-[11px] text-muted-foreground">{stopped ? "Stopped. You can retry or ask a follow-up." : "Keep exploring at your own pace."}</span>
          <Button variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={retry}><RefreshCw className="size-3.5" />{error ? "Retry message" : "Retry reply"}</Button>
        </div>}
        <CounselorComposer value={input} onChange={setInput} onSubmit={submit} busy={busy} label="Ask a follow-up about your next step..." onStop={() => {
          setStopped(true);
          apiFetch("/api/chat/stop", { method: "POST", body: JSON.stringify({ chatId }) }).catch(() => setOperationError("Could not confirm the reply stopped. Refresh the conversation before retrying."));
          stop();
          sending.current = false;
        }} />
        <p className="mt-2 text-center text-[10px] leading-5 text-muted-foreground">A guide for your decision. Confirm specific requirements with your school.</p>
      </div>
    </div>
  );
}

export default function MessageViewWithForm({ chatId }) {
  const history = useQuery({
    queryKey: ["conversation", chatId], queryFn: ({ signal }) => apiFetch("/api/chats/" + chatId, { signal }),
    staleTime: 10_000, refetchOnWindowFocus: false, retry: false,
  });
  if (history.isPending || history.isFetching) return <div role="status" className="m-auto flex items-center gap-3 p-8 text-sm text-muted-foreground"><LoaderCircle className="size-5 animate-spin text-primary" />Opening your conversation...</div>;
  if (history.isError) return <div className="m-auto max-w-md p-6 text-center"><AlertCircle className="mx-auto mb-4 size-8 text-muted-foreground" /><h1 className="text-xl font-semibold">{history.error.status === 404 ? "This conversation isn’t here." : "Could not open this conversation."}</h1><p className="mt-3 text-sm text-muted-foreground">{history.error.message}</p><div className="mt-6 flex justify-center gap-3"><Button variant="outline" onClick={() => history.refetch()}>Try again</Button><Button asChild><Link href="/">Start fresh</Link></Button></div></div>;
  return <ConversationThread key={chatId} initialChat={history.data.chat} onRefresh={() => history.refetch()} />;
}
