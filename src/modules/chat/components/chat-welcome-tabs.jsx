"use client";

import { ArrowUpRight, BookOpen, Compass, HeartHandshake, Route, Sprout } from "lucide-react";

export const counselingStarters = [
  { title: "Find my direction", detail: "Not sure where to start? That's okay.", icon: Compass, prompt: "I am confused about what to choose after Class 10." },
  { title: "Compare my options", detail: "Science, Commerce, or Humanities?", icon: BookOpen, prompt: "Help me compare Science, Commerce, and Humanities after Class 10." },
  { title: "Explore another path", detail: "Discover diploma and vocational routes.", icon: Route, prompt: "How can I explore diploma or vocational options after Class 10?" },
  { title: "Understand myself", detail: "Connect your interests with your subjects.", icon: Sprout, prompt: "What should I consider before choosing my subjects after Class 10?" },
];

export default function ChatWelcomeTabs({ userName, onMessageSelect }) {
  const firstName = userName && !userName.includes("@") ? userName.trim().split(/\s+/)[0] : null;
  return (
    <section className="mx-auto w-full max-w-[780px] px-5 pb-6 pt-8 sm:px-8 sm:pb-10 sm:pt-12">
      <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-accent px-3.5 py-1.5 text-[11px] font-medium tracking-wide text-accent-foreground"><span className="size-1.5 rounded-full bg-primary" />YOUR NEXT CHAPTER</div>
      {firstName && <p className="mb-2 text-sm text-muted-foreground">Hi {firstName}, let’s figure this out together.</p>}
      <h1 className="max-w-[650px] text-[34px] leading-[1.16] font-semibold tracking-[-0.045em] sm:text-[48px]">Find your next step<br /><span className="text-primary">after Class 10.</span></h1>
      <p className="mt-5 max-w-[510px] text-[15px] leading-7 text-muted-foreground sm:text-base">Big choices start with small conversations. Explore your interests, understand your options, and find a path that feels right for you.</p>
      <div className="mt-8 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:mt-10">
        {counselingStarters.map(({ title, detail, icon: Icon, prompt }) => (
          <button key={title} onClick={() => onMessageSelect(prompt)} className="group relative flex items-start gap-3.5 rounded-2xl border bg-card p-4 text-left transition-[border-color,box-shadow] duration-150 hover:border-primary/50 hover:shadow-sm sm:p-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary"><Icon className="size-5" strokeWidth={1.6} /></span>
            <span className="min-w-0 pr-3"><span className="block text-sm font-medium">{title}</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">{detail}</span></span>
            <ArrowUpRight className="absolute right-3 top-4 size-3.5 text-muted-foreground transition-colors group-hover:text-primary" />
          </button>
        ))}
      </div>
      <button onClick={() => onMessageSelect("How do I discuss my interests and education choices with my parents?")} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg text-xs text-muted-foreground underline-offset-4 hover:text-primary hover:underline"><HeartHandshake className="size-4" />Need help talking it through with your parents?</button>
    </section>
  );
}
