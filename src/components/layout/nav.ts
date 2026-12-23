import {
  Bell,
  CalendarClock,
  FileText,
  LayoutDashboard,
  Logs,
  Package,
  Settings,
  Share2,
  Users,
  Flag,
} from "lucide-react";

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/accounts", label: "Facebook Accounts", icon: Users },
  { href: "/pages", label: "Facebook Pages", icon: Flag },
  { href: "/groups", label: "Facebook Groups", icon: Share2 },
  { href: "/products", label: "Products", icon: Package },
  { href: "/content", label: "Content", icon: FileText },
  { href: "/schedules", label: "Schedules", icon: CalendarClock },
  { href: "/logs", label: "Publishing Logs", icon: Logs },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;
