"use client";

import { useRouter } from "next/navigation";
import { deleteGroupAction, toggleGroupAction } from "@/app/actions/groups";
import { Button } from "@/components/ui/button";

export function GroupRowActions({ id, enabled }: { id: string; enabled: boolean }) {
  const router = useRouter();
  return (
    <div className="flex gap-2">
      <Button
        type="button"
        size="sm"
        variant="secondary"
        onClick={async () => {
          await toggleGroupAction(id, !enabled);
          router.refresh();
        }}
      >
        {enabled ? "Disable" : "Enable"}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="danger"
        onClick={async () => {
          await deleteGroupAction(id);
          router.refresh();
        }}
      >
        Delete
      </Button>
    </div>
  );
}
