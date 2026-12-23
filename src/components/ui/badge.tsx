import { cn } from "@/lib/utils";

const styles: Record<string, string> = {
  connected: "bg-emerald-50 text-emerald-700",
  active: "bg-emerald-50 text-emerald-700",
  published: "bg-emerald-50 text-emerald-700",
  completed: "bg-emerald-50 text-emerald-700",
  approved: "bg-teal-50 text-teal-700",
  scheduled: "bg-sky-50 text-sky-700",
  pending: "bg-amber-50 text-amber-700",
  pending_approval: "bg-amber-50 text-amber-700",
  processing: "bg-indigo-50 text-indigo-700",
  draft: "bg-zinc-100 text-zinc-700",
  expired: "bg-orange-50 text-orange-700",
  disconnected: "bg-zinc-100 text-zinc-600",
  failed: "bg-red-50 text-red-700",
  error: "bg-red-50 text-red-700",
  cancelled: "bg-zinc-100 text-zinc-600",
  manual_required: "bg-violet-50 text-violet-700",
  inactive: "bg-zinc-100 text-zinc-600",
  archived: "bg-zinc-100 text-zinc-600",
};

export function Badge({ value }: { value: string }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize",
        styles[value] ?? "bg-zinc-100 text-zinc-700",
      )}
    >
      {value.replaceAll("_", " ")}
    </span>
  );
}
