"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactElement } from "react";

import { consoleRequest, describeConsoleError } from "@/components/console/console-api";
import { ErrorBanner } from "@/components/prts/error-banner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

export function ConfirmDialog({ trigger, title, description, action, endpoint, redirectTo }: {
  trigger: ReactElement; title: string; description: string; action: string; endpoint: string; redirectTo?: string;
}) {
  const router = useRouter();
  const cancel = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ReturnType<typeof describeConsoleError> | null>(null);

  async function confirm() {
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      await consoleRequest(endpoint, "DELETE");
      setOpen(false);
      if (redirectTo) router.replace(redirectTo, { scroll: false });
      router.refresh();
    } catch (error) {
      setError(describeConsoleError(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next, details) => {
      if (pending) { details.cancel(); return; }
      setError(null);
      setOpen(next);
    }}>
      <AlertDialogTrigger render={trigger} />
      <AlertDialogContent initialFocus={cancel} className="max-w-[calc(100%-2rem)] border border-border shadow-2xl shadow-black/40">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <ErrorBanner {...error} />}
        <AlertDialogFooter>
          <AlertDialogCancel ref={cancel} disabled={pending}>取消</AlertDialogCancel>
          <AlertDialogAction type="button" variant="destructive" disabled={pending} aria-busy={pending} onClick={confirm}>{pending && <Loader2 className="animate-spin" aria-hidden />}{action}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
