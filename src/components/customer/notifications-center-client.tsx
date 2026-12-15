"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bell,
  BellOff,
  CheckCheck,
  CheckCircle2,
  Clock,
  Info,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useLiveNotifications } from "@/hooks/use-live-notifications";
import type { CustomerNotificationListDto } from "@/services/notification.service";

export function NotificationsCenterClient({
  initialData,
}: {
  initialData: CustomerNotificationListDto;
}) {
  const { items, unreadCount, loading, error, transportMode, refresh, markAsRead, markAllAsRead } =
    useLiveNotifications({
      initialData,
      pollIntervalMs: 20_000,
      silentAuthFailures: false,
    });

  const [unreadOnly, setUnreadOnly] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const visibleItems = unreadOnly ? items.filter((n) => !n.isRead) : items;

  async function handleRefresh() {
    setBusyAction("refresh");
    await refresh();
    setBusyAction(null);
  }

  async function handleMarkAll() {
    setBusyAction("read-all");
    await markAllAsRead();
    setBusyAction(null);
  }

  async function handleMarkOne(id: string) {
    setBusyAction(`read-${id}`);
    await markAsRead(id);
    setBusyAction(null);
  }

  return (
    <div className="space-y-6 pb-10">
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Notification Center
            </h1>
            <Badge variant={unreadCount > 0 ? "primary" : "neutral"}>{unreadCount} unread</Badge>
            <Badge variant="info" className="text-[11px]">
              {transportMode === "realtime" ? "Realtime Connected" : "Auto-Refresh Active"}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Persistent in-app updates for your submitted PC enquiries and shop lifecycle changes.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={busyAction === "refresh"}
            onClick={() => void handleRefresh()}
            className="min-h-11"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Refresh</span>
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            loading={busyAction === "read-all"}
            disabled={unreadCount === 0}
            onClick={() => void handleMarkAll()}
            className="min-h-11"
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            <span>Mark All Read</span>
          </Button>
        </div>
      </section>

      <Alert variant="info">
        <Info className="h-4 w-4" aria-hidden="true" />
        <AlertTitle>Notification Delivery Channels</AlertTitle>
        <AlertDescription className="text-xs">
          In-app notifications are stored persistently in BuildMyRig.{" "}
          {initialData.channels.email.configured
            ? `Email provider (${initialData.channels.email.provider}) configured.`
            : "Email & browser Web Push delivery require external provider keys and are currently inactive; check this center or WhatsApp for updates."}
        </AlertDescription>
      </Alert>

      {error ? (
        <Alert variant="error">
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Could Not Load Notifications</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>{error}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleRefresh()}
              className="min-h-11"
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant={!unreadOnly ? "primary" : "outline"}
            onClick={() => setUnreadOnly(false)}
            className="min-h-10"
          >
            All ({items.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={unreadOnly ? "primary" : "outline"}
            onClick={() => setUnreadOnly(true)}
            className="min-h-10"
          >
            Unread ({unreadCount})
          </Button>
        </div>

        <Button variant="ghost" size="sm" asChild className="min-h-10">
          <Link href="/my-enquiries">View All Enquiries</Link>
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3" aria-label="Loading notifications">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : visibleItems.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              {unreadOnly ? (
                <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
              ) : (
                <BellOff className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              )}
              <span>{unreadOnly ? "All Caught Up" : "No Notifications Yet"}</span>
            </CardTitle>
            <CardDescription>
              {unreadOnly
                ? "You have read every customer notification in your inbox."
                : "Notifications appear here automatically when you submit a custom PC build enquiry or when a shop updates its status."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {unreadOnly ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setUnreadOnly(false)}
                className="min-h-11"
              >
                Show All Notifications
              </Button>
            ) : (
              <Button asChild className="min-h-11">
                <Link href="/my-enquiries">Go to My Enquiries</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((notif) => (
            <Card
              key={notif.id}
              className={notif.isRead ? "opacity-85" : "border-primary/40 bg-primary/10"}
            >
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {!notif.isRead ? (
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-primary"
                        aria-label="Unread"
                      />
                    ) : (
                      <Bell className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    )}
                    <Badge
                      variant={notif.isRead ? "neutral" : "primary"}
                      className="font-mono text-[10px]"
                    >
                      {notif.notificationType}
                    </Badge>
                    <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {new Date(notif.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <p className="text-sm font-semibold text-foreground">{notif.title}</p>
                  <p className="text-xs text-muted-foreground sm:text-sm">{notif.message}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                  {!notif.isRead ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      loading={busyAction === `read-${notif.id}`}
                      onClick={() => void handleMarkOne(notif.id)}
                      className="min-h-10"
                    >
                      Mark Read
                    </Button>
                  ) : null}
                  {notif.destinationUrl ? (
                    <Button
                      variant={notif.isRead ? "outline" : "primary"}
                      size="sm"
                      asChild
                      className="min-h-10"
                      onClick={() => {
                        if (!notif.isRead) {
                          void markAsRead(notif.id);
                        }
                      }}
                    >
                      <Link href={notif.destinationUrl}>
                        <span>Open Enquiry</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
