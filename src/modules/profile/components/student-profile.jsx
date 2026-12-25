"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Check, LoaderCircle, Sprout, UserRound } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiFetch } from "@/modules/chat/client";
import { profileFields } from "../fields";

function ProfileForm({ user, initialProfile }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(initialProfile);
  const [saved, setSaved] = useState(initialProfile);
  const [confirmClear, setConfirmClear] = useState(false);
  const errorSummary = useRef(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const mutation = useMutation({
    mutationFn: ({ clear }) => apiFetch("/api/profile", clear ? { method: "DELETE" } : { method: "PUT", body: JSON.stringify(form) }),
    onSuccess: ({ profile }) => {
      setSaved(profile); setForm(profile); setConfirmClear(false);
      queryClient.setQueryData(["student-profile"], { profile });
    },
    onError: () => { if (!confirmClear) requestAnimationFrame(() => errorSummary.current?.focus()); },
  });
  const fields = mutation.error?.fields || {};
  const renderField = (field) => {
    const id = "profile-" + field.name;
    const common = { id, name: field.name, value: form[field.name], onChange: (event) => { setForm((current) => ({ ...current, [field.name]: event.target.value })); if (mutation.isSuccess) mutation.reset(); }, "aria-invalid": Boolean(fields[field.name]), "aria-describedby": fields[field.name] ? id + "-error" : undefined };
    return <div key={field.name} className={field.multiline ? "sm:col-span-2" : ""}>
      <label htmlFor={id} className="mb-2 block text-sm font-medium">{field.label}</label>
      {field.options ? <select {...common} className="h-12 w-full rounded-xl border border-input bg-card px-3 text-base"><option value="">Prefer not to say</option>{field.options.map((option) => <option key={option}>{option}</option>)}</select> :
        field.multiline ? <Textarea {...common} placeholder={field.placeholder} maxLength={field.max} rows={3} className="min-h-24 rounded-xl bg-card text-base md:text-base" /> :
          <Input {...common} placeholder={field.placeholder} maxLength={field.max} className="h-12 rounded-xl bg-card text-base md:text-base" />}
      {fields[field.name] && <p id={id + "-error"} className="mt-1.5 text-xs text-destructive">{fields[field.name]}</p>}
    </div>;
  };
  return (
    <div className="mx-auto w-full max-w-[960px] px-5 py-8 sm:px-10 sm:py-12">
      <div className="mb-3 flex items-center gap-2 text-xs font-medium tracking-wide text-primary"><UserRound className="size-4" />YOUR SPACE</div>
      <h1 className="text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">A little about you.</h1>
      <p className="mt-3 max-w-xl text-sm leading-7 text-muted-foreground">Your journey is personal. Share what matters to you, so your counselor can offer guidance that fits.</p>
      <div className="mt-8 flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-5 sm:p-6">
        <Avatar className="size-12"><AvatarImage src={user?.image || ""} alt="" /><AvatarFallback className="bg-accent font-medium text-accent-foreground">{(user?.name || "S").slice(0, 1).toUpperCase()}</AvatarFallback></Avatar>
        <div className="min-w-0 flex-1"><p className="break-words font-medium">{user?.name || "Student"}</p><p className="break-all text-xs text-muted-foreground">{user?.email}</p></div>
        <span className="rounded-full bg-accent px-3 py-1 text-[11px] text-accent-foreground">Student account</span>
      </div>
      <div className="mt-6 flex items-start gap-3 rounded-2xl bg-accent/65 px-5 py-4 text-sm text-accent-foreground"><Sprout className="mt-0.5 size-5 shrink-0" /><p className="leading-6">Everything below is optional. These details are shared with your counselor for future replies. You can update or clear them anytime.</p></div>
      <form className="mt-8" onSubmit={(event) => { event.preventDefault(); mutation.mutate({ clear: false }); }}>
        <fieldset disabled={mutation.isPending} className="space-y-8">
          <section className="rounded-2xl border bg-card p-5 sm:p-7" aria-labelledby="education-heading"><h2 id="education-heading" className="text-lg font-medium tracking-tight">Your education</h2><p className="mt-1 text-xs text-muted-foreground">A little context about where you are now.</p><div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">{profileFields.slice(0, 3).map(renderField)}</div></section>
          <section className="rounded-2xl border bg-card p-5 sm:p-7" aria-labelledby="interests-heading"><h2 id="interests-heading" className="text-lg font-medium tracking-tight">What makes you, you</h2><p className="mt-1 text-xs leading-6 text-muted-foreground">Interests can change. You don’t need to have it all figured out.</p><div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">{profileFields.slice(3).map(renderField)}</div></section>
          {mutation.isError && <p ref={errorSummary} tabIndex={-1} role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 p-4 text-sm text-destructive">{mutation.error.message}</p>}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground">{mutation.isSuccess ? <><Check className="size-4 text-primary" />Your education details are up to date.</> : dirty ? "You have unsaved changes." : "Your details are saved for your next conversation."}</span>
            <div className="flex items-center gap-3"><Button type="button" variant="ghost" disabled={!dirty} onClick={() => { setForm(saved); mutation.reset(); }}>Undo changes</Button><Button type="submit" disabled={!dirty || mutation.isPending} className="rounded-xl">{mutation.isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}{mutation.isPending ? "Saving..." : "Save profile"}</Button></div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-6">
            <button type="button" className="min-h-11 rounded-lg px-1 text-xs text-destructive underline-offset-4 hover:underline disabled:opacity-50" disabled={!Object.values(saved).some(Boolean)} onClick={() => { mutation.reset(); setConfirmClear(true); }}>Clear education details</button>
            <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium text-primary">Back to your next step<ArrowRight className="size-4" /></Link>
          </div>
        </fieldset>
      </form>
      <Dialog open={confirmClear} onOpenChange={(value) => { if (!mutation.isPending) setConfirmClear(value); }}>
        <DialogContent><DialogHeader><DialogTitle>Clear your education details?</DialogTitle><DialogDescription>This clears your saved profile context. Your account and existing conversations stay available. Earlier messages may still contain details you shared.</DialogDescription></DialogHeader>
          {mutation.isError && <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p>}
          <DialogFooter><Button variant="outline" disabled={mutation.isPending} onClick={() => setConfirmClear(false)}>Keep details</Button><Button variant="destructive" disabled={mutation.isPending} onClick={() => mutation.mutate({ clear: true })}>{mutation.isPending ? "Clearing..." : "Clear details"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function StudentProfile({ user }) {
  const query = useQuery({ queryKey: ["student-profile"], queryFn: ({ signal }) => apiFetch("/api/profile", { signal }), staleTime: 60_000, refetchOnWindowFocus: false, retry: false });
  return <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
    {query.isPending ? <div role="status" className="mx-auto flex max-w-3xl items-center gap-3 p-10 text-sm text-muted-foreground"><LoaderCircle className="size-5 animate-spin text-primary" />Loading your profile...</div> :
      query.isError ? <div className="mx-auto max-w-md p-10"><h1 className="text-xl font-semibold">Could not load your profile.</h1><p role="alert" className="my-4 text-sm text-muted-foreground">{query.error.message}</p><Button onClick={() => query.refetch()}>Try again</Button></div> :
        <ProfileForm user={user} initialProfile={query.data.profile} />}
  </div>;
}
