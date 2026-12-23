"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { deleteProductAction } from "@/app/actions/products";
import { Button } from "@/components/ui/button";

export function ProductActions({ id, affiliateUrl }: { id: string; affiliateUrl: string }) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        size="sm"
        variant="secondary"
        onClick={async () => {
          await navigator.clipboard.writeText(affiliateUrl);
          setCopied(true);
        }}
      >
        {copied ? "Copied" : "Copy link"}
      </Button>
      <Link href={`/schedules?product=${id}`}>
        <Button type="button" size="sm" variant="secondary">
          Schedule
        </Button>
      </Link>
      <Link href={`/products/${id}`}>
        <Button type="button" size="sm" variant="secondary">
          Edit
        </Button>
      </Link>
      <Button
        type="button"
        size="sm"
        variant="danger"
        onClick={async () => {
          await deleteProductAction(id);
          router.refresh();
        }}
      >
        Delete
      </Button>
    </div>
  );
}
