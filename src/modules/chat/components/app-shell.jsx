"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { GraduationCap, Menu, Sprout } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "@/components/ui/mode-toggle";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { ChatSidebar } from "./chat-sidebar";

export default function AppShell({ user, children }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const shell = useRef(null);
  const menuButton = useRef(null);
  const pageTitle = pathname === "/profile" ? "Your student profile" : pathname.startsWith("/chat/") ? "Your conversation" : "A little clarity, a world of possibilities";

  useEffect(() => {
    const viewport = window.visualViewport;
    const resize = () => {
      if (shell.current) shell.current.style.height = viewport?.scale === 1 ? viewport.height + "px" : "100dvh";
    };
    resize();
    viewport?.addEventListener("resize", resize);
    return () => viewport?.removeEventListener("resize", resize);
  }, []);

  return (
    <div ref={shell} className="flex h-dvh min-h-0 w-full overflow-hidden">
      <a href="#main-content" className="sr-only z-[100] rounded-lg bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
      <aside className="hidden w-[280px] shrink-0 border-r bg-sidebar lg:flex" aria-label="Main navigation">
        <ChatSidebar user={user} />
      </aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent id="mobile-navigation" side="left" className="w-[min(320px,90vw)] gap-0 bg-sidebar p-0" aria-describedby="mobile-nav-description" onCloseAutoFocus={(event) => { event.preventDefault(); menuButton.current?.focus(); }}>
          <SheetTitle className="sr-only">Main navigation</SheetTitle>
          <SheetDescription id="mobile-nav-description" className="sr-only">Your conversations and student profile.</SheetDescription>
          <ChatSidebar user={user} onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex min-h-18 shrink-0 items-center justify-between gap-3 border-b bg-background/95 px-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <Button ref={menuButton} variant="ghost" size="icon" onClick={() => setOpen(true)} className="lg:hidden" aria-label="Open navigation" aria-expanded={open} aria-controls="mobile-navigation"><Menu /></Button>
            <Link href="/" className="flex items-center gap-2.5 lg:hidden" aria-label="EdCounselor home">
              <GraduationCap className="size-6 text-primary" /><span className="font-semibold tracking-tight">EdCounselor</span>
            </Link>
            <p className="hidden truncate text-sm text-muted-foreground lg:block">{pageTitle}</p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground sm:inline-flex"><Sprout className="size-3.5 text-primary" /> After Class 10</span>
            <ModeToggle />
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="relative flex min-h-0 min-w-0 flex-1 flex-col outline-none">{children}</main>
      </div>
    </div>
  );
}
