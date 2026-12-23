"use client";

import { useRouter } from "next/navigation";
import { togglePageAction } from "@/app/actions/pages";
import { Button } from "@/components/ui/button";

export function PageToggle({ id, enabled }: { id: string; enabled: boolean }) {
  const router = useRouter();
  return (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      onClick={async () => {
        await togglePageAction(id, !enabled);
        router.refresh();
      }}
    >
      {enabled ? "Disable" : "Enable"}
    </Button>
  );
}
