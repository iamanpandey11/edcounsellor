"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }) {
  return <div className="m-auto max-w-md p-6 text-center"><h1 className="text-xl font-semibold">Let’s try that again.</h1><p className="mt-3 text-sm text-muted-foreground">This page could not be loaded. Try again, or return to a new conversation.</p><div className="mt-6 flex justify-center gap-3"><Button onClick={reset}>Try again</Button><Button variant="outline" asChild><Link href="/">Go home</Link></Button></div></div>;
}
