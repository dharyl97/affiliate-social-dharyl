"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function AccountActions({ accountId, disabled }: { accountId: string; disabled?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function run(path: string) {
    setBusy(true);
    setError(undefined);
    const response = await fetch(path, { method: "POST" });
    const json = (await response.json()) as { error?: string };
    setBusy(false);
    if (!response.ok) {
      setError(json.error ?? "Request failed");
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={disabled || busy}
          onClick={() => run(`/api/facebook/accounts/${accountId}/refresh`)}
        >
          Refresh token
        </Button>
        <Button
          type="button"
          size="sm"
          variant="danger"
          disabled={disabled || busy}
          onClick={() => run(`/api/facebook/accounts/${accountId}/disconnect`)}
        >
          Disconnect
        </Button>
      </div>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
