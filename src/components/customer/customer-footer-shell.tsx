"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function CustomerFooterShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/builder" || pathname.startsWith("/builder/")) {
    return null;
  }
  return <>{children}</>;
}
