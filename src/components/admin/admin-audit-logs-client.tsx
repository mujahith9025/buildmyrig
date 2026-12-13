"use client";

import { ChevronLeft, ChevronRight, Download, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { AdminAuditLogPageDto } from "@/services/admin-analytics.service";

export function AdminAuditLogsClient({ initialPage }: { initialPage: AdminAuditLogPageDto }) {
  const [pageData, setPageData] = useState<AdminAuditLogPageDto>(initialPage);
  const [actionQuery, setActionQuery] = useState("");
  const [actorRole, setActorRole] = useState("ALL");
  const [entityType, setEntityType] = useState("ALL");
  const [actorUserId, setActorUserId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(false);

  async function fetchLogs(targetPage = 1) {
    setLoading(true);
    try {
      const params = new URLSearchParams({ advanced: "1", page: String(targetPage) });
      if (actionQuery.trim()) params.set("action", actionQuery.trim());
      if (actorRole !== "ALL") params.set("actorRole", actorRole);
      if (entityType !== "ALL") params.set("entityType", entityType);
      if (actorUserId.trim()) params.set("actorUserId", actorUserId.trim());
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);

      const res = await fetch(`/api/v1/admin/audit-logs?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: AdminAuditLogPageDto;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Failed to filter audit logs.");
        return;
      }
      setPageData(json.data);
    } catch {
      toast.error("Network error while filtering audit records.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Immutable Audit Logs
          </h1>
          <p className="text-sm text-muted-foreground">
            Append-only governance trail. Passwords, tokens, and secrets are never recorded or
            exposed.
          </p>
        </div>

        <Button variant="outline" asChild className="min-h-11 shrink-0">
          <a href="/api/v1/admin/analytics/export?type=AUDIT_LOGS" download>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export Audit CSV</span>
          </a>
        </Button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void fetchLogs(1);
        }}
        className="grid grid-cols-1 gap-2.5 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <Input
          aria-label="Filter by audit action name"
          value={actionQuery}
          onChange={(e) => setActionQuery(e.target.value)}
          placeholder="Action (e.g. SHOP_APPROVED)"
          className="min-h-11 text-xs"
        />
        <Input
          aria-label="Filter by actor user UUID"
          value={actorUserId}
          onChange={(e) => setActorUserId(e.target.value)}
          placeholder="Actor User ID (UUID)"
          className="min-h-11 font-mono text-xs"
        />
        <select
          aria-label="Filter by actor role"
          value={actorRole}
          onChange={(e) => setActorRole(e.target.value)}
          className="min-h-11 rounded-lg border border-input bg-surface px-3 text-xs text-foreground"
        >
          <option value="ALL">All Roles</option>
          <option value="SUPER_ADMIN">SUPER_ADMIN</option>
          <option value="SHOP_OWNER">SHOP_OWNER</option>
          <option value="CUSTOMER">CUSTOMER</option>
        </select>
        <select
          aria-label="Filter by entity table"
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="min-h-11 rounded-lg border border-input bg-surface px-3 text-xs text-foreground"
        >
          <option value="ALL">All Entities</option>
          <option value="shops">shops</option>
          <option value="shop_invitations">shop_invitations</option>
          <option value="profiles">profiles</option>
          <option value="components">components</option>
          <option value="enquiries">enquiries</option>
          <option value="enquiry_follow_ups">enquiry_follow_ups</option>
          <option value="admin_reports">admin_reports</option>
        </select>
        <div className="flex gap-1.5">
          <Input
            aria-label="From date"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="min-h-11 text-xs"
          />
          <Input
            aria-label="To date"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="min-h-11 text-xs"
          />
        </div>
        <Button type="submit" variant="primary" loading={loading} className="min-h-11">
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>Apply Filters</span>
        </Button>
      </form>

      {pageData.items.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            No audit events found for the current filter criteria.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {pageData.items.map((entry) => (
            <Card key={entry.id}>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="font-mono text-sm text-primary">{entry.action}</CardTitle>
                    <Badge variant="neutral">{entry.entityType}</Badge>
                    {entry.actorRole ? <Badge variant="info">{entry.actorRole}</Badge> : null}
                  </div>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {new Date(entry.createdAt).toLocaleString()}
                  </span>
                </div>
                <CardDescription className="text-xs">
                  Actor ID: {entry.actorUserId ?? "System"}
                  {entry.entityId ? ` · Target: ${entry.entityId}` : ""}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-1 text-xs">
                <p className="text-foreground">{entry.changeSummary}</p>
                {entry.reason ? (
                  <p className="text-muted-foreground">Reason: {entry.reason}</p>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {pageData.pagination.totalPages > 1 ? (
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground">
            Page {pageData.pagination.page} of {pageData.pagination.totalPages} (
            {pageData.pagination.totalCount} total events)
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pageData.pagination.page <= 1}
              onClick={() => void fetchLogs(pageData.pagination.page - 1)}
              className="min-h-10"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Previous</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pageData.pagination.page >= pageData.pagination.totalPages}
              onClick={() => void fetchLogs(pageData.pagination.page + 1)}
              className="min-h-10"
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
