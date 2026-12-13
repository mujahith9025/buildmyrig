"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Pencil,
  Search,
  UserCheck,
  XCircle,
} from "lucide-react";
import { useCallback, useState } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FOLLOW_UP_PRIORITIES } from "@/lib/validation/follow-up";
import type {
  GeneratedReminderSummaryDto,
  ShopFollowUpDashboardDto,
  ShopFollowUpItemDto,
} from "@/services/shop-followup.service";

const EFFECTIVE_BADGE_VARIANT = {
  OVERDUE: "error",
  DUE_TODAY: "warning",
  PENDING: "info",
  COMPLETED: "success",
  CANCELLED: "neutral",
} as const;

const PRIORITY_BADGE_VARIANT = {
  URGENT: "error",
  HIGH: "warning",
  NORMAL: "info",
  LOW: "neutral",
} as const;

export function ShopFollowUpsClient({
  initialDashboard,
}: {
  initialDashboard: ShopFollowUpDashboardDto;
}) {
  const [dashboard, setDashboard] = useState<ShopFollowUpDashboardDto>(initialDashboard);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [assignedFilter, setAssignedFilter] = useState<string>("ALL");
  const [dateFilter, setDateFilter] = useState<string>("");
  const [searchInput, setSearchInput] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [reminderResult, setReminderResult] = useState<GeneratedReminderSummaryDto | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [modalMode, setModalMode] = useState<"COMPLETE" | "RESCHEDULE" | "CANCEL" | "NOTE" | null>(
    null,
  );
  const [activeItem, setActiveItem] = useState<ShopFollowUpItemDto | null>(null);
  const [modalSchedule, setModalSchedule] = useState("");
  const [modalNote, setModalNote] = useState("");
  const [modalPriority, setModalPriority] = useState<string>("NORMAL");
  const [savingModal, setSavingModal] = useState(false);

  const fetchFollowUps = useCallback(
    async (overrides?: {
      status?: string;
      priority?: string;
      assignedTo?: string;
      date?: string;
      q?: string;
    }) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const params = new URLSearchParams();
        const st = overrides?.status ?? statusFilter;
        const pr = overrides?.priority ?? priorityFilter;
        const as = overrides?.assignedTo ?? assignedFilter;
        const dt = overrides?.date ?? dateFilter;
        const q = overrides?.q ?? searchInput;

        if (st !== "ALL") params.set("status", st);
        if (pr !== "ALL") params.set("priority", pr);
        if (as !== "ALL") params.set("assignedTo", as);
        if (dt) params.set("date", dt);
        if (q.trim()) params.set("q", q.trim());

        const res = await fetch(`/api/v1/shop/follow-ups?${params.toString()}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as {
          ok: boolean;
          data?: ShopFollowUpDashboardDto;
          error?: { message?: string };
        };
        if (!res.ok || !json.ok || !json.data) {
          setErrorMsg(json.error?.message ?? "Unable to load follow-ups.");
          return;
        }
        setDashboard(json.data);
      } catch {
        setErrorMsg("Network error while refreshing follow-ups.");
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, priorityFilter, assignedFilter, dateFilter, searchInput],
  );

  async function handleSyncReminders() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/shop/reminders/sync", { method: "POST" });
      const json = (await res.json()) as {
        ok: boolean;
        data?: GeneratedReminderSummaryDto;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Could not evaluate internal shop reminders.");
        return;
      }
      setReminderResult(json.data);
      setSuccessMsg(
        `Evaluated shop reminders: ${json.data.generatedCount} new internal alert(s) queued (customers are never auto-messaged).`,
      );
    } catch {
      setErrorMsg("Network error while generating shop reminders.");
    } finally {
      setLoading(false);
    }
  }

  function openActionModal(
    mode: "COMPLETE" | "RESCHEDULE" | "CANCEL" | "NOTE",
    item: ShopFollowUpItemDto,
  ) {
    setActiveItem(item);
    setModalMode(mode);
    setModalSchedule(item.scheduledFor.slice(0, 16));
    setModalNote(mode === "NOTE" ? (item.note ?? "") : "");
    setModalPriority(item.priority);
    setErrorMsg(null);
  }

  async function handleModalSubmit() {
    if (!activeItem || !modalMode) return;
    setSavingModal(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const payload: Record<string, unknown> =
        modalMode === "COMPLETE"
          ? { action: "COMPLETE", outcomeNote: modalNote.trim() || null }
          : modalMode === "RESCHEDULE"
            ? {
                action: "RESCHEDULE",
                scheduledFor: new Date(modalSchedule).toISOString(),
                priority: modalPriority,
                note: modalNote.trim() || activeItem.note,
              }
            : modalMode === "CANCEL"
              ? { action: "CANCEL", reason: modalNote.trim() }
              : { action: "UPDATE_NOTE", note: modalNote.trim() || null, priority: modalPriority };

      const res = await fetch(`/api/v1/shop/follow-ups/${activeItem.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error?.message ?? "Follow-up update failed.");
        return;
      }
      setModalMode(null);
      setSuccessMsg("Follow-up updated and logged in enquiry activity history.");
      await fetchFollowUps();
    } catch {
      setErrorMsg("Network error while saving follow-up update.");
    } finally {
      setSavingModal(false);
    }
  }

  return (
    <div className="space-y-6 pb-10">
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Shop Follow-Up Dashboard
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Schedule, track, complete, and reschedule customer outreach follow-ups with accurate
            due-today &amp; overdue tracking.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={loading}
            onClick={() => void handleSyncReminders()}
            className="min-h-11"
          >
            <BellRing className="h-4 w-4" aria-hidden="true" />
            <span>Check Reminders</span>
          </Button>
          <Button asChild size="sm" className="min-h-11">
            <Link href="/shop/enquiries">
              <span>Enquiry Inbox</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </section>

      {errorMsg ? (
        <Alert variant="error">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
        </Alert>
      ) : null}

      {successMsg ? (
        <Alert variant="success">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Updated</AlertTitle>
          <AlertDescription className="text-xs">{successMsg}</AlertDescription>
        </Alert>
      ) : null}

      {reminderResult ? (
        <Alert variant="info">
          <BellRing className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Internal Reminder Evaluation Summary</AlertTitle>
          <AlertDescription className="text-xs">
            Overdue: {reminderResult.overdueCount} &middot; Due Today:{" "}
            {reminderResult.dueTodayCount} &middot; Quotation Approaching:{" "}
            {reminderResult.quotationApproachingCount} &middot; Inactive (&gt;72h):{" "}
            {reminderResult.inactiveEnquiryCount} &middot; Pending Decision (&gt;5d):{" "}
            {reminderResult.pendingDecisionCount}.
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Overdue</p>
            <p className="mt-1 font-display text-2xl font-bold text-error tabular-nums">
              {dashboard.counts.overdue}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Due Today</p>
            <p className="mt-1 font-display text-2xl font-bold text-warning tabular-nums">
              {dashboard.counts.dueToday}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Upcoming</p>
            <p className="mt-1 font-display text-2xl font-bold text-primary tabular-nums">
              {dashboard.counts.upcoming}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Assigned to Me</p>
            <p className="mt-1 font-display text-2xl font-bold text-foreground tabular-nums">
              {dashboard.counts.assignedToMe}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Completed</p>
            <p className="mt-1 font-display text-2xl font-bold text-success tabular-nums">
              {dashboard.counts.completed}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Cancelled</p>
            <p className="mt-1 font-display text-2xl font-bold text-muted-foreground tabular-nums">
              {dashboard.counts.cancelled}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              aria-label="Search enquiry ref, customer, or note"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                void fetchFollowUps({ q: e.target.value });
              }}
              placeholder="Search ref or customer..."
              className="min-h-11 pl-9 text-xs"
            />
          </div>

          <select
            aria-label="Filter by follow-up status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              void fetchFollowUps({ status: e.target.value });
            }}
            className="min-h-11 rounded-lg border border-input bg-surface px-3 text-xs text-foreground"
          >
            <option value="ALL">All Statuses</option>
            <option value="TODAY_AND_OVERDUE">Due Today &amp; Overdue</option>
            <option value="OVERDUE">Overdue</option>
            <option value="DUE_TODAY">Due Today</option>
            <option value="PENDING">Pending (Upcoming)</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              void fetchFollowUps({ priority: e.target.value });
            }}
            className="min-h-11 rounded-lg border border-input bg-surface px-3 text-xs text-foreground"
          >
            <option value="ALL">All Priorities</option>
            {FOLLOW_UP_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by assigned team member"
            value={assignedFilter}
            onChange={(e) => {
              setAssignedFilter(e.target.value);
              void fetchFollowUps({ assignedTo: e.target.value });
            }}
            className="min-h-11 rounded-lg border border-input bg-surface px-3 text-xs text-foreground"
          >
            <option value="ALL">All Team Members</option>
            <option value="ME">Assigned to Me</option>
            {dashboard.teamMembers.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.fullName} ({m.role})
              </option>
            ))}
          </select>

          <Input
            aria-label="Filter by scheduled date"
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              void fetchFollowUps({ date: e.target.value });
            }}
            className="min-h-11 text-xs"
          />
        </CardContent>
      </Card>

      {/* Follow-Up List */}
      {dashboard.items.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarClock className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>No Follow-Ups Match Current Filter</span>
            </CardTitle>
            <CardDescription>
              Schedule a follow-up from any enquiry detail page inside the Shop Enquiry Inbox.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" asChild className="min-h-11">
              <Link href="/shop/enquiries">Open Shop Enquiries</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {dashboard.items.map((item) => (
            <Card
              key={item.id}
              className={item.effectiveStatus === "OVERDUE" ? "border-error/50" : undefined}
            >
              <CardHeader className="space-y-2 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={EFFECTIVE_BADGE_VARIANT[item.effectiveStatus]}>
                      {item.effectiveStatus === "OVERDUE" ? (
                        <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
                      ) : null}
                      {item.effectiveStatus.replace(/_/g, " ")}
                    </Badge>
                    <Badge variant={PRIORITY_BADGE_VARIANT[item.priority]}>{item.priority}</Badge>
                    <StatusBadge status={item.enquiryStatus} />
                  </div>
                  <Link
                    href={`/shop/enquiries/${item.enquiryId}`}
                    className="font-mono text-xs font-bold text-primary hover:underline"
                  >
                    {item.enquiryNo}
                  </Link>
                </div>
                <CardTitle className="text-base">{item.followUpTypeLabel}</CardTitle>
                <CardDescription className="text-xs">
                  {item.customerName} &middot; {item.buildName}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    {new Date(item.scheduledFor).toLocaleString()}
                  </span>
                  {item.assignedToName ? (
                    <span className="flex items-center gap-1">
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      {item.assignedToName}
                    </span>
                  ) : null}
                  {item.completedAt ? (
                    <span className="flex items-center gap-1 text-success">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      Completed {new Date(item.completedAt).toLocaleString()}
                    </span>
                  ) : null}
                </div>

                {item.note ? (
                  <p className="rounded-lg border border-border bg-surface-elevated p-2.5 text-foreground">
                    {item.note}
                  </p>
                ) : null}
                {item.outcomeNote ? (
                  <p className="rounded-lg border border-success/30 bg-success/5 p-2.5 text-foreground">
                    Outcome: {item.outcomeNote}
                  </p>
                ) : null}
                {item.cancellationReason ? (
                  <p className="rounded-lg border border-border bg-surface p-2 text-muted-foreground">
                    Cancelled: {item.cancellationReason}
                  </p>
                ) : null}

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button variant="outline" size="sm" asChild className="min-h-10">
                    <Link href={`/shop/enquiries/${item.enquiryId}`}>Open Enquiry</Link>
                  </Button>
                  {item.storedStatus === "PENDING" ? (
                    <>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => openActionModal("COMPLETE", item)}
                        className="min-h-10"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Complete</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openActionModal("RESCHEDULE", item)}
                        className="min-h-10"
                      >
                        <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reschedule</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => openActionModal("NOTE", item)}
                        className="min-h-10"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit Note</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => openActionModal("CANCEL", item)}
                        className="min-h-10 text-error hover:text-error"
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cancel</span>
                      </Button>
                    </>
                  ) : item.storedStatus === "CANCELLED" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openActionModal("RESCHEDULE", item)}
                      className="min-h-10"
                    >
                      Reschedule
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalMode !== null} onOpenChange={(open) => !open && setModalMode(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {modalMode === "COMPLETE"
                ? "Complete Follow-Up"
                : modalMode === "RESCHEDULE"
                  ? "Reschedule Follow-Up"
                  : modalMode === "CANCEL"
                    ? "Cancel Follow-Up"
                    : "Edit Follow-Up Note"}
            </DialogTitle>
            <DialogDescription>
              {activeItem
                ? `${activeItem.enquiryNo} — ${activeItem.followUpTypeLabel} (${activeItem.customerName})`
                : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-3 space-y-3 text-xs">
            {modalMode === "RESCHEDULE" ? (
              <div className="space-y-1.5">
                <label htmlFor="modal-fu-date" className="font-medium text-foreground">
                  New Scheduled Date &amp; Time
                </label>
                <Input
                  id="modal-fu-date"
                  type="datetime-local"
                  value={modalSchedule}
                  onChange={(e) => setModalSchedule(e.target.value)}
                  className="min-h-10 text-xs"
                />
              </div>
            ) : null}

            {modalMode === "RESCHEDULE" || modalMode === "NOTE" ? (
              <div className="space-y-1.5">
                <label htmlFor="modal-fu-priority" className="font-medium text-foreground">
                  Priority
                </label>
                <select
                  id="modal-fu-priority"
                  value={modalPriority}
                  onChange={(e) => setModalPriority(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-input bg-surface px-2.5 text-xs text-foreground"
                >
                  {FOLLOW_UP_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="modal-fu-note" className="font-medium text-foreground">
                {modalMode === "COMPLETE"
                  ? "Outcome Note (optional)"
                  : modalMode === "CANCEL"
                    ? "Cancellation Reason (min 3 characters)"
                    : "Follow-Up Note"}
              </label>
              <textarea
                id="modal-fu-note"
                rows={3}
                value={modalNote}
                onChange={(e) => setModalNote(e.target.value)}
                maxLength={1000}
                placeholder="Record communication outcome or next step..."
                className="w-full rounded-lg border border-input bg-surface px-3 py-2 text-sm text-foreground"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalMode(null)}
                className="min-h-10"
              >
                Close
              </Button>
              <Button
                type="button"
                variant={modalMode === "CANCEL" ? "destructive" : "primary"}
                loading={savingModal}
                disabled={
                  (modalMode === "CANCEL" && modalNote.trim().length < 3) ||
                  (modalMode === "RESCHEDULE" && !modalSchedule)
                }
                onClick={() => void handleModalSubmit()}
                className="min-h-10"
              >
                Save Follow-Up
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
