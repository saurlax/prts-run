"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";

const subscribe = () => () => {};

export function ThemeSwitcher() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const light = mounted && resolvedTheme === "light";
  const label = light ? "切换暗色主题" : "切换亮色主题";
  return (
    <Button type="button" variant="ghost" size="icon" className="prts-header-action max-lg:min-w-11" aria-label={label} title={label}
      onClick={() => setTheme(light ? "dark" : "light")}>
      {light ? <Moon aria-hidden /> : <Sun aria-hidden />}
    </Button>
  );
}
