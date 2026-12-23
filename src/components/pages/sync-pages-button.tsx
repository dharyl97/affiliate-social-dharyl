"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { syncAccountPagesAction } from "@/app/actions/pages";
import { Button } from "@/components/ui/button";

export function SyncPagesButton({ accountId }: { accountId: string }) {
  const router = useRouter();
  const [message, setMessage] = useState<string>();

  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        size="sm"
        variant="secondary"
        onClick={async () => {
          const result = await syncAccountPagesAction(accountId);
          setMessage(result.error ?? `Synced ${result.count ?? 0} Pages`);
          router.refresh();
        }}
      >
        Sync Pages
      </Button>
      {message ? <span className="text-xs text-zinc-500">{message}</span> : null}
    </div>
  );
}
