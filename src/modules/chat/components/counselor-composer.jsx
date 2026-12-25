"use client";

import { useEffect, useRef } from "react";
import { ArrowUp, Square, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_MESSAGE_LENGTH } from "../messages";

export default function CounselorComposer({ value, onChange, onSubmit, busy = false, onStop, inputRef, focusKey, label = "Ask about your next step after Class 10" }) {
  const ownRef = useRef(null);
  const ref = inputRef || ownRef;
  useEffect(() => {
    const input = ref.current;
    if (input) { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 150) + "px"; }
  }, [value, ref]);
  useEffect(() => { if (focusKey) ref.current?.focus(); }, [focusKey, ref]);

  return (
    <form onSubmit={(event) => { event.preventDefault(); if (!busy && value.trim()) onSubmit(); }} className="rounded-[22px] border border-input/70 bg-card p-2 shadow-[0_6px_28px_-14px_rgba(15,70,55,0.22)] transition-shadow focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
      <label htmlFor="counselor-message" className="sr-only">Your message</label>
      <textarea id="counselor-message" ref={ref} value={value} onChange={(event) => onChange(event.target.value)} placeholder={label} maxLength={MAX_MESSAGE_LENGTH} rows={2}
        className="block max-h-[150px] min-h-[66px] w-full resize-none border-0 bg-transparent px-3 pb-1 pt-2 text-base leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:outline-none"
        onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); if (!busy && value.trim()) onSubmit(); } }} />
      <div className="flex items-center justify-between gap-3 px-2 pb-1 pt-2">
        <span className="text-[11px] text-muted-foreground">{value.length > 5000 ? value.length + " / " + MAX_MESSAGE_LENGTH : <><span className="hidden sm:inline">Shift + Enter for a new line</span><span className="sm:hidden">One step at a time.</span></>}</span>
        {busy && onStop ? <Button type="button" onClick={onStop} className="gap-2 rounded-full px-4" variant="secondary"><Square className="size-3.5 fill-current" />Stop</Button> :
          <Button type="submit" disabled={busy || !value.trim()} size="icon" className="rounded-full" aria-label={busy ? "Starting conversation" : "Send message"}>{busy ? <LoaderCircle className="size-5 animate-spin" /> : <ArrowUp className="size-5" />}</Button>}
      </div>
    </form>
  );
}
