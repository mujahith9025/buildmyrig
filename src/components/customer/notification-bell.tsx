"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useLiveNotifications } from "@/hooks/use-live-notifications";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

interface NotificationBellProps {
  buttonClassName?: string;
}

export function NotificationBell({ buttonClassName }: NotificationBellProps = {}) {
  const [customerSessionActive, setCustomerSessionActive] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return;
    }

    let cancelled = false;
    async function verifyCustomerSession() {
      try {
        const {
          data: { session },
        } = await supabase!.auth.getSession();
        if (!session?.user || cancelled) return;

        const res = await fetch("/api/v1/auth/session", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as {
          ok: boolean;
          data?: { authenticated?: boolean; user?: { role?: string } | null };
        };
        if (
          !cancelled &&
          json.ok &&
          json.data?.authenticated &&
          json.data.user?.role === "CUSTOMER"
        ) {
          setCustomerSessionActive(true);
        }
      } catch {
        // Keep bell dormant on unauthenticated or network-offline views
      }
    }

    void verifyCustomerSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const { unreadCount } = useLiveNotifications({
    enabled: customerSessionActive,
    pollIntervalMs: 30_000,
    silentAuthFailures: true,
  });

  const label =
    unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Customer notifications";

  return (
    <Button
      variant="outline"
      size="icon"
      asChild
      className={
        buttonClassName
          ? `relative min-h-11 min-w-11 ${buttonClassName}`
          : "relative min-h-11 min-w-11"
      }
    >
      <Link href="/notifications" aria-label={label}>
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 ? (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </Link>
    </Button>
  );
}
