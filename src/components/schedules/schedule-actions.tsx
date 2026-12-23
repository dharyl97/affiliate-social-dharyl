"use client";

import { useRouter } from "next/navigation";
import { cancelScheduleAction, processQueueAction } from "@/app/actions/schedules";
import { Button } from "@/components/ui/button";

export function CancelScheduleButton({ id }: { id: string }) {
  const router = useRouter();
  return (
    <Button
      type="button"
      size="sm"
      variant="danger"
      onClick={async () => {
        await cancelScheduleAction(id);
        router.refresh();
      }}
    >
      Cancel
    </Button>
  );
}

export function ProcessQueueButton() {
  const router = useRouter();
  return (
    <Button
      type="button"
      variant="secondary"
      onClick={async () => {
        await processQueueAction();
        router.refresh();
      }}
    >
      Process due jobs
    </Button>
  );
}
