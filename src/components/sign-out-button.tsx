"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut() {
    setPending(true);
    setFailed(false);
    try {
      const { error } = await authClient.signOut();
      if (error) setFailed(true);
      else router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="relative">
      <Button variant="ghost" size="icon" disabled={pending} onClick={signOut} aria-label="退出登录"><LogOut aria-hidden /></Button>
      {failed && <p role="alert" className="absolute top-full right-0 z-10 w-max border bg-popover p-2 text-xs text-destructive">退出失败，请重试。</p>}
    </div>
  );
}
