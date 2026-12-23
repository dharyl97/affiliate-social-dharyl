"use client";

import { useState } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";

export function DashboardShell({
  children,
  name,
  unreadCount,
}: {
  children: React.ReactNode;
  name: string;
  unreadCount: number;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-zinc-50">
      <div className="hidden lg:fixed lg:inset-y-0 lg:flex">
        <Sidebar />
      </div>
      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-zinc-900/40"
            onClick={() => setOpen(false)}
            aria-label="Close navigation"
          />
          <div className="relative h-full w-72">
            <Sidebar onNavigate={() => setOpen(false)} />
          </div>
        </div>
      ) : null}
      <div className="lg:pl-72">
        <Topbar name={name} unreadCount={unreadCount} onMenu={() => setOpen(true)} />
        <main className="px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
