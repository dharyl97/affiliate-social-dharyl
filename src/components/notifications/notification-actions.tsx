"use client";

import { useRouter } from "next/navigation";
import { markNotificationReadAction } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";

export function MarkReadButton({ id }: { id: string }) {
  const router = useRouter();
  return (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      onClick={async () => {
        await markNotificationReadAction(id);
        router.refresh();
      }}
    >
      Mark read
    </Button>
  );
}
