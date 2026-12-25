"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, GraduationCap, MessageCircle, Plus, Search, Trash2, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import UserButton from "@/modules/authentication/components/user-button";
import { apiFetch } from "../client";

export function ChatSidebar({ user, onNavigate }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [selected, setSelected] = useState(null);

  useEffect(() => { const timer = setTimeout(() => setDebounced(search.trim()), 250); return () => clearTimeout(timer); }, [search]);

  const history = useInfiniteQuery({
    queryKey: ["conversations", debounced], initialPageParam: "",
    queryFn: ({ pageParam, signal }) => apiFetch("/api/chats?" + new URLSearchParams({ search: debounced, before: pageParam }), { signal }),
    getNextPageParam: (page) => page.nextCursor || undefined,
    staleTime: 30_000, refetchOnWindowFocus: false,
  });
  const chats = history.data?.pages.flatMap((page) => page.chats) || [];
  const deletion = useMutation({
    mutationFn: (id) => apiFetch("/api/chats/" + id, { method: "DELETE" }),
    onSuccess: (_, id) => {
      setSelected(null);
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      queryClient.removeQueries({ queryKey: ["conversation", id] });
      if (pathname === "/chat/" + id) { router.push("/"); onNavigate?.(); }
    },
  });

  return (
    <div className="flex h-full min-h-0 w-full flex-col text-sidebar-foreground">
      <Link href="/" onClick={onNavigate} className="flex min-h-20 shrink-0 items-center gap-3 px-6 pr-12">
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground"><GraduationCap className="size-6" /></span>
        <span><span className="block text-lg font-semibold tracking-tight">EdCounselor</span><span className="block text-[11px] tracking-wide text-muted-foreground">A clearer path ahead</span></span>
      </Link>
      <div className="shrink-0 px-4 pb-5 pt-3">
        <Button asChild className="w-full justify-start rounded-xl shadow-sm"><Link href="/" onClick={onNavigate}><Plus className="size-4" />New conversation</Link></Button>
      </div>
      <nav aria-label="Workspace" className="shrink-0 px-4">
        <Link href="/profile" onClick={onNavigate} aria-current={pathname === "/profile" ? "page" : undefined} className={"flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors hover:bg-sidebar-accent " + (pathname === "/profile" ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground" : "")}><UserRound className="size-4" />Student profile</Link>
      </nav>
      <div className="flex shrink-0 items-center justify-between px-7 pb-3 pt-7"><h2 className="text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Your conversations</h2></div>
      <div className="relative mx-4 mb-3 shrink-0">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input aria-label="Search conversations" placeholder="Search conversations" value={search} onChange={(event) => setSearch(event.target.value)} maxLength={100} className="h-11 rounded-xl border-transparent bg-background pl-9 pr-10 shadow-none" />
        {search && <button aria-label="Clear search" onClick={() => setSearch("")} className="absolute right-0 top-0 flex size-11 items-center justify-center rounded-xl text-muted-foreground"><X className="size-4" /></button>}
      </div>
      <nav aria-label="Conversation history" className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {history.isPending ? <div className="space-y-3 px-3 pt-2" role="status" aria-label="Loading conversations">{[1, 2, 3].map((item) => <div key={item} className="h-9 animate-pulse rounded-lg bg-sidebar-accent" />)}</div> :
          history.isError ? <div className="px-3 py-5 text-sm"><p className="text-muted-foreground">Could not load conversations.</p><Button variant="ghost" onClick={() => history.refetch()}>Try again</Button></div> :
          chats.length === 0 ? <div className="px-4 py-6 text-center"><MessageCircle className="mx-auto mb-3 size-6 text-muted-foreground" /><p className="text-sm font-medium">{debounced ? "No conversations found" : "A fresh start"}</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{debounced ? "Try a different word or clear your search." : "Your conversations will appear here."}</p></div> :
          chats.map((chat) => <div key={chat.id} className={"group mb-1 flex items-center rounded-xl transition-colors hover:bg-sidebar-accent " + (pathname === "/chat/" + chat.id ? "bg-sidebar-accent" : "")}>
            <Link href={"/chat/" + chat.id} onClick={onNavigate} aria-current={pathname === "/chat/" + chat.id ? "page" : undefined} className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl px-3 text-sm"><MessageCircle className="size-3.5 shrink-0 text-muted-foreground" /><span className="truncate">{chat.title || "New conversation"}</span></Link>
            <Button variant="ghost" size="icon" className="shrink-0 text-muted-foreground" aria-label={"Delete " + (chat.title || "conversation")} onClick={() => { deletion.reset(); setSelected(chat); }}><Trash2 className="size-3.5" /></Button>
          </div>)}
        {history.hasNextPage && <Button variant="ghost" className="mt-2 w-full" disabled={history.isFetchingNextPage} onClick={() => history.fetchNextPage()}>{history.isFetchingNextPage ? "Loading..." : "Load more conversations"}</Button>}
      </nav>
      <div className="mx-4 mb-4 shrink-0 rounded-2xl border border-sidebar-border bg-background/75 p-4">
        <p className="text-sm font-medium">Make this journey yours.</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Share a little about your interests for more relevant guidance.</p>
        <Link href="/profile" onClick={onNavigate} className="mt-2 inline-flex min-h-10 items-center gap-1 text-xs font-medium text-primary">Your student profile<ArrowUpRight className="size-3.5" /></Link>
      </div>
      <div className="shrink-0 border-t border-sidebar-border p-3"><UserButton user={user} onNavigate={onNavigate} /></div>
      <Dialog open={Boolean(selected)} onOpenChange={(value) => { if (!value && !deletion.isPending) setSelected(null); }}>
        <DialogContent><DialogHeader><DialogTitle>Delete this conversation?</DialogTitle><DialogDescription>This removes the conversation and its messages permanently.</DialogDescription></DialogHeader>
          <p className="truncate text-sm font-medium">{selected?.title}</p>
          {deletion.isError && <p role="alert" className="text-sm text-destructive">{deletion.error.message}</p>}
          <DialogFooter><Button variant="outline" disabled={deletion.isPending} onClick={() => setSelected(null)}>Keep conversation</Button><Button variant="destructive" disabled={deletion.isPending} onClick={() => deletion.mutate(selected.id)}>{deletion.isPending ? "Deleting..." : "Delete conversation"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
