"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "./button";

export function ModeToggle() {
  const { setTheme, resolvedTheme } = useTheme();
  return (
    <Button variant="ghost" size="icon" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} aria-label="Toggle light and dark appearance" title="Toggle appearance">
      <Sun className="size-[18px] dark:hidden" /><Moon className="hidden size-[18px] dark:block" />
    </Button>
  );
}
