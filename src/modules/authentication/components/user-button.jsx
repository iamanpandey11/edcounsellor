"use client";

import { useState } from "react";
import Link from "next/link";
import { LogOut, UserRound, ChevronUp } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { logout } from "@/modules/authentication/actions";
import { toast } from "sonner";

export default function UserButton({ user, onNavigate }) {
  const [pending, setPending] = useState(false);
  if (!user) return null;
  const initials = (user.name || user.email || "S").split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button disabled={pending} className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-sidebar-accent" aria-label="Open account menu">
          <Avatar className="size-9 border bg-card"><AvatarImage src={user.image || ""} alt="" /><AvatarFallback className="bg-accent text-sm font-medium text-accent-foreground">{initials}</AvatarFallback></Avatar>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{user.name || "Student"}</span><span className="block text-xs text-muted-foreground">Your learning journey</span></span>
          <ChevronUp className="size-4 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="w-60">
        <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">{user.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href="/profile" onClick={onNavigate} className="min-h-11"><UserRound /> Student profile</Link></DropdownMenuItem>
        <DropdownMenuItem disabled={pending} className="min-h-11" onSelect={async () => {
          setPending(true);
          try { await logout(); } catch { toast.error("Could not sign out. Please try again."); setPending(false); }
        }}><LogOut />{pending ? "Signing out..." : "Sign out"}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
