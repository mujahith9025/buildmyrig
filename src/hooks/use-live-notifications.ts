"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  CustomerNotificationDto,
  CustomerNotificationListDto,
} from "@/services/notification.service";

export type NotificationTransportMode = "realtime" | "polling" | "idle";

export function dedupeNotifications(items: CustomerNotificationDto[]): CustomerNotificationDto[] {
  const seen = new Set<string>();
  const unique: CustomerNotificationDto[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    unique.push(item);
  }
  return unique;
}

export interface UseLiveNotificationsOptions {
  initialData?: CustomerNotificationListDto | null;
  enabled?: boolean;
  pollIntervalMs?: number;
  silentAuthFailures?: boolean;
  onRemoteUpdate?: () => void;
}

export function useLiveNotifications({
  initialData = null,
  enabled = true,
  pollIntervalMs = 25_000,
  silentAuthFailures = true,
  onRemoteUpdate,
}: UseLiveNotificationsOptions = {}) {
  const [items, setItems] = useState<CustomerNotificationDto[]>(
    initialData ? dedupeNotifications(initialData.items) : [],
  );
  const [unreadCount, setUnreadCount] = useState<number>(initialData?.unreadCount ?? 0);
  const [loading, setLoading] = useState<boolean>(!initialData && enabled);
  const [error, setError] = useState<string | null>(null);
  const [authenticatedCustomer, setAuthenticatedCustomer] = useState<boolean>(Boolean(initialData));
  const [transportMode, setTransportMode] = useState<NotificationTransportMode>("idle");

  const onUpdateRef = useRef(onRemoteUpdate);
  useEffect(() => {
    onUpdateRef.current = onRemoteUpdate;
  }, [onRemoteUpdate]);

  const fetchNotifications = useCallback(async () => {
    if (!enabled) return;
    try {
      const res = await fetch("/api/v1/notifications?limit=40", {
        cache: "no-store",
      });
      if (res.status === 401 || res.status === 403 || res.status === 503) {
        setAuthenticatedCustomer(false);
        setTransportMode("idle");
        if (!silentAuthFailures) {
          setError("Please sign in to a customer account to view notifications.");
        }
        return;
      }

      const json = (await res.json()) as {
        ok: boolean;
        data?: CustomerNotificationListDto;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.error?.message ?? "Unable to load notifications.");
        return;
      }

      setAuthenticatedCustomer(true);
      setError(null);
      setItems(dedupeNotifications(json.data.items));
      setUnreadCount(json.data.unreadCount);
    } catch {
      setError("Network issue while refreshing notifications.");
    } finally {
      setLoading(false);
    }
  }, [enabled, silentAuthFailures]);

  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(() => {
      void fetchNotifications();
    }, 0);
    return () => clearTimeout(timer);
  }, [enabled, fetchNotifications]);

  // Subscribe via Supabase Realtime when authenticated + configured; fall back cleanly to polling
  useEffect(() => {
    if (!enabled || !authenticatedCustomer) return;

    let active = true;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    const supabase = getSupabaseBrowserClient();
    let cleanupRealtime: (() => void) | null = null;

    const startPolling = () => {
      if (pollTimer || !active) return;
      setTransportMode("polling");
      pollTimer = setInterval(() => {
        if (document.visibilityState === "visible") {
          void fetchNotifications();
          onUpdateRef.current?.();
        }
      }, pollIntervalMs);
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void fetchNotifications();
      }
    };
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    async function setupRealtime() {
      if (!supabase) {
        startPolling();
        return;
      }
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!active || !user) {
          startPolling();
          return;
        }

        const channel = supabase
          .channel(`customer-notifications-${user.id}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "notifications",
              filter: `user_id=eq.${user.id}`,
            },
            () => {
              void fetchNotifications();
              onUpdateRef.current?.();
            },
          )
          .on(
            "postgres_changes",
            {
              event: "UPDATE",
              schema: "public",
              table: "enquiries",
              filter: `customer_id=eq.${user.id}`,
            },
            () => {
              onUpdateRef.current?.();
            },
          )
          .subscribe((status) => {
            if (!active) return;
            if (status === "SUBSCRIBED") {
              setTransportMode("realtime");
            } else if (
              status === "CHANNEL_ERROR" ||
              status === "TIMED_OUT" ||
              status === "CLOSED"
            ) {
              startPolling();
            }
          });

        cleanupRealtime = () => {
          void supabase.removeChannel(channel);
        };
      } catch {
        startPolling();
      }
    }

    void setupRealtime();

    return () => {
      active = false;
      if (pollTimer) clearInterval(pollTimer);
      cleanupRealtime?.();
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [enabled, authenticatedCustomer, pollIntervalMs, fetchNotifications]);

  const markAsRead = useCallback(async (notificationId: string) => {
    const res = await fetch(`/api/v1/notifications/${notificationId}/read`, {
      method: "POST",
    });
    if (!res.ok) return false;

    const now = new Date().toISOString();
    setItems((prev) =>
      prev.map((item) =>
        item.id === notificationId ? { ...item, isRead: true, readAt: item.readAt ?? now } : item,
      ),
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    return true;
  }, []);

  const markAllAsRead = useCallback(async () => {
    const res = await fetch("/api/v1/notifications/read-all", {
      method: "POST",
    });
    if (!res.ok) return false;

    const now = new Date().toISOString();
    setItems((prev) => prev.map((item) => ({ ...item, isRead: true, readAt: item.readAt ?? now })));
    setUnreadCount(0);
    return true;
  }, []);

  return {
    items,
    unreadCount,
    loading,
    error,
    authenticatedCustomer,
    transportMode,
    refresh: fetchNotifications,
    markAsRead,
    markAllAsRead,
  };
}
