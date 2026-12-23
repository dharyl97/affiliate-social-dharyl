"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { deleteContentAction, updateContentStatusAction } from "@/app/actions/content";
import { Button } from "@/components/ui/button";

export function ContentActions({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  return (
    <div className="flex flex-wrap gap-2">
      {status !== "published" ? (
        <Link href={`/content/${id}`}>
          <Button type="button" size="sm" variant="secondary">
            Edit
          </Button>
        </Link>
      ) : null}
      {status === "draft" ? (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={async () => {
            await updateContentStatusAction(id, "pending_approval");
            router.refresh();
          }}
        >
          Submit for approval
        </Button>
      ) : null}
      {status === "pending_approval" ? (
        <Button
          type="button"
          size="sm"
          onClick={async () => {
            await updateContentStatusAction(id, "approved");
            router.refresh();
          }}
        >
          Approve
        </Button>
      ) : null}
      <Button
        type="button"
        size="sm"
        variant="danger"
        onClick={async () => {
          await deleteContentAction(id);
          router.refresh();
        }}
      >
        Delete
      </Button>
    </div>
  );
}
