"use client";

import { ErrorBanner } from "@/components/prts/error-banner";
import { Button } from "@/components/ui/button";

export default function RouteError({ reset, retry }: { reset: () => void; retry?: () => void }) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6">
      <div className="prts-frame space-y-4 p-4">
        <ErrorBanner title="服务暂时不可用" description="请稍后重试；问题持续请反馈。" />
        <Button onClick={retry ?? reset}>重试</Button>
      </div>
    </div>
  );
}
