import {
  Box,
  Cpu,
  FolderHeart,
  GitCompare,
  Home,
  Layers,
  MessageSquare,
  Store,
  type LucideIcon,
} from "lucide-react";

export interface CustomerNavItem {
  href: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  exact?: boolean;
}

/**
 * Canonical verified customer routes for desktop pill, tablet/mobile drawer, and mobile dock.
 */
export const CUSTOMER_DESKTOP_NAV_LINKS: readonly CustomerNavItem[] = [
  { href: "/", label: "Home", icon: Home, exact: true },
  { href: "/shops", label: "Shops", icon: Store },
  { href: "/components", label: "Catalogue", icon: Layers },
  { href: "/visualizer", label: "3D View", icon: Box },
  { href: "/compare", label: "Compare", icon: GitCompare },
  { href: "/my-builds", label: "My Builds", icon: FolderHeart },
  { href: "/my-enquiries", label: "Enquiries", icon: MessageSquare },
];

export const CUSTOMER_BUILDER_CTA = {
  href: "/builder",
  label: "Build Now",
  icon: Cpu,
} as const;

/**
 * Symmetrical 4+1 mobile dock shortcuts (<640px) framing the central Build Now FAB.
 */
export const CUSTOMER_MOBILE_DOCK_LEFT: readonly CustomerNavItem[] = [
  { href: "/shops", label: "Shops", icon: Store },
  { href: "/components", label: "Parts", icon: Layers },
];

export const CUSTOMER_MOBILE_DOCK_RIGHT: readonly CustomerNavItem[] = [
  { href: "/my-builds", label: "Builds", icon: FolderHeart },
  { href: "/my-enquiries", label: "Enquiries", icon: MessageSquare },
];

export function isNavItemActive(pathname: string, href: string, exact = false): boolean {
  if (exact || href === "/") {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
