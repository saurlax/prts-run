"use client";

import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";

import { RookMark } from "@/components/prts/rook-mark";
import { NavLinks } from "@/components/nav-links";
import { Button } from "@/components/ui/button";

export function MobileMenu() {
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const open = openOn === pathname;

  if (openOn !== null && !open) setOpenOn(null);

  return (
    <div className="lg:hidden" onKeyDown={(event) => {
      if (event.key === "Escape" && open) {
        setOpenOn(null);
        trigger.current?.focus();
      }
    }}>
      <Button ref={trigger} type="button" variant="ghost" size="icon" aria-label={open ? "关闭导航" : "打开导航"} aria-expanded={open} aria-controls={open ? "mobile-nav" : undefined} onClick={() => setOpenOn(open ? null : pathname)}>
        {open ? <X aria-hidden /> : <Menu aria-hidden />}
      </Button>
      {open && (
        <div id="mobile-nav" className="prts-drawer prts-panel absolute top-full right-0 w-full max-w-xs p-4">
          <NavLinks mobile onNavigate={() => setOpenOn(null)} />
          <div className="prts-micro mt-4 flex items-center gap-2 border-t px-4 pt-3"><RookMark size="sm" /> PRTS.RUN · sp-ai/1</div>
        </div>
      )}
    </div>
  );
}
