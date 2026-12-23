"use client";

import { Bell, Menu } from "lucide-react";
import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";

export function Topbar({
  name,
  unreadCount,
  onMenu,
}: {
  name: string;
  unreadCount: number;
  onMenu: () => void;
}) {
  return (
    <header className="flex h-16 items-center justify-between border-b border-zinc-200 bg-white px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 lg:hidden"
          onClick={onMenu}
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div>
          <p className="text-sm font-medium text-zinc-900">{name}</p>
          <p className="text-xs text-zinc-500">Asia/Manila timezone</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Link
          href="/notifications"
          className="relative rounded-lg p-2 text-zinc-600 hover:bg-zinc-100"
          aria-label="Notifications"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 ? (
            <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-teal-600" />
          ) : null}
        </Link>
        <form action={logoutAction}>
          <Button type="submit" variant="secondary" size="sm">
            Sign out
          </Button>
        </form>
      </div>
    </header>
  );
}
