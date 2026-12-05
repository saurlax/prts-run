"use client";

import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { NavLinks } from "@/components/nav-links";
import { buttonVariants } from "@/components/ui/button";

export function MobileMenu() {
  return <MobileNavigation key={usePathname()} />;
}

function MobileNavigation() {
  const drawer = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  useEffect(() => {
    function dismiss(event: KeyboardEvent) {
      if (event.key === "Escape" && drawer.current?.open) {
        drawer.current.open = false;
        trigger.current?.focus();
      }
    }
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, []);

  return (
    <details ref={drawer} className="group grid lg:hidden" suppressHydrationWarning>
      <summary ref={trigger} className={buttonVariants({ variant: "ghost", size: "icon", className: "prts-header-action cursor-pointer list-none overflow-visible max-lg:min-w-11 [&::-webkit-details-marker]:hidden" })} aria-label="导航菜单" aria-controls="mobile-nav">
        <Menu className="group-open:hidden" aria-hidden />
        <X className="hidden group-open:block" aria-hidden />
        <span className="fixed inset-x-0 top-14 hidden h-dvh cursor-default bg-black/50 group-open:block" aria-hidden />
      </summary>
      <div id="mobile-nav" className="prts-drawer prts-panel absolute top-full right-0 z-10 w-full max-w-xs p-4 [--_bg:var(--card)]">
        <NavLinks mobile onNavigate={() => { drawer.current!.open = false; }} />
      </div>
    </details>
  );
}
