"use client";

import { BookOpen, SquareTerminal } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const themeButton = "inline-flex items-center gap-1.5 px-2.5 font-mono text-[11px] tracking-[0.12em] text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring";

export function ThemeSwitcher() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  return (
    <div role="group" aria-label="界面主题" className="inline-flex h-8 border">
      <button type="button" className={`${themeButton} dark:bg-accent dark:text-accent-foreground`} aria-label="Terminal 暗色主题" aria-pressed={mounted && resolvedTheme === "dark"} onClick={() => setTheme("dark")}>
        <SquareTerminal className="size-4" aria-hidden /><span className="hidden lg:inline">TERMINAL</span>
      </button>
      <button type="button" className={`${themeButton} border-l bg-accent text-accent-foreground dark:bg-transparent dark:text-muted-foreground`} aria-label="Archive 亮色主题" aria-pressed={mounted && resolvedTheme === "light"} onClick={() => setTheme("light")}>
        <BookOpen className="size-4" aria-hidden /><span className="hidden lg:inline">ARCHIVE</span>
      </button>
    </div>
  );
}
