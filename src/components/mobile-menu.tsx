"use client";

import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";

import { NavLinks } from "@/components/nav-links";
import { Button } from "@/components/ui/button";

export function MobileMenu() {
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const open = openOn === pathname;

  if (openOn !== null && !open) setOpenOn(null);

  return (
    <div className="md:hidden" onKeyDown={(event) => {
      if (event.key === "Escape" && open) {
        setOpenOn(null);
        trigger.current?.focus();
      }
    }}>
      <Button ref={trigger} type="button" variant="ghost" size="icon" aria-label={open ? "关闭导航" : "打开导航"} aria-expanded={open} aria-controls={open ? "mobile-nav" : undefined} onClick={() => setOpenOn(open ? null : pathname)}>
        {open ? <X aria-hidden /> : <Menu aria-hidden />}
      </Button>
      {open && (
        <div id="mobile-nav" className="absolute inset-x-0 top-full border-b bg-background">
          <NavLinks mobile onNavigate={() => setOpenOn(null)} />
        </div>
      )}
    </div>
  );
}
