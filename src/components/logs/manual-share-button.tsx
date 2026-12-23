"use client";

import { useRouter } from "next/navigation";
import { markManualShareDoneAction } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";

export function ManualShareButton({ logId }: { logId: string }) {
  const router = useRouter();
  return (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      onClick={async () => {
        await markManualShareDoneAction(logId);
        router.refresh();
      }}
    >
      Mark shared
    </Button>
  );
}
