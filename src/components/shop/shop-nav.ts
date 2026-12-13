import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  CalendarClock,
  Inbox,
  LayoutDashboard,
  Package,
  Settings,
  Star,
  Store,
  Users,
} from "lucide-react";

export interface NavLinkItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  dock?: boolean;
}

export const SHOP_NAV_ITEMS: readonly NavLinkItem[] = [
  {
    href: "/shop/dashboard",
    label: "Overview",
    shortLabel: "Home",
    icon: LayoutDashboard,
    dock: true,
  },
  { href: "/shop/enquiries", label: "Enquiries", shortLabel: "Enquiries", icon: Inbox, dock: true },
  {
    href: "/shop/follow-ups",
    label: "Follow-Ups",
    shortLabel: "Follow-Ups",
    icon: CalendarClock,
    dock: true,
  },
  { href: "/shop/inventory", label: "Inventory", shortLabel: "Stock", icon: Package },
  { href: "/shop/customers", label: "Customers", shortLabel: "Customers", icon: Users },
  { href: "/shop/reviews", label: "Reviews", shortLabel: "Reviews", icon: Star },
  { href: "/shop/profile", label: "Shop Profile", shortLabel: "Profile", icon: Store },
  { href: "/shop/reports", label: "Reports", shortLabel: "Reports", icon: BarChart3, dock: true },
  { href: "/shop/settings", label: "Settings", shortLabel: "Settings", icon: Settings },
];
