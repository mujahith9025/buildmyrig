"use client";

import Link from "next/link";
import { Search, ShieldAlert, ShieldCheck, ShieldOff } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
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
import type { AdminUserListItem } from "@/services/admin.service";
import type { AccountStatus, AppRole } from "@/types/database.types";

const ROLE_TABS: Array<{ key: AppRole | "ALL"; label: string }> = [
  { key: "ALL", label: "All Users" },
  { key: "CUSTOMER", label: "Customers" },
  { key: "SHOP_OWNER", label: "Shop Owners" },
  { key: "SUPER_ADMIN", label: "Admins" },
];

export function AdminUsersClient({ initialUsers }: { initialUsers: AdminUserListItem[] }) {
  const [users, setUsers] = useState(initialUsers);
  const [roleFilter, setRoleFilter] = useState<AppRole | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<AccountStatus | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);

  const [selectedUser, setSelectedUser] = useState<AdminUserListItem | null>(null);
  const [reason, setReason] = useState("");
  const [nextRole, setNextRole] = useState<AppRole>("CUSTOMER");
  const [mutating, setMutating] = useState(false);

  async function refreshUsers(nextR = roleFilter, nextS = statusFilter, nextQ = searchQuery) {
    setLoading(true);
    try {
      const params = new URLSearchParams({ role: nextR, status: nextS });
      if (nextQ.trim()) params.set("q", nextQ.trim());
      const res = await fetch(`/api/v1/admin/users?${params.toString()}`, { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; data?: AdminUserListItem[] };
      if (res.ok && json.ok && json.data) {
        setUsers(json.data);
      }
    } catch {
      toast.error("Could not filter users.");
    } finally {
      setLoading(false);
    }
  }

  async function handleStatusChange(action: "SUSPEND" | "REACTIVATE") {
    if (!selectedUser) return;
    if (reason.trim().length < 5) {
      toast.error("Enter a reason of at least 5 characters.");
      return;
    }

    setMutating(true);
    try {
      const res = await fetch(`/api/v1/admin/users/${selectedUser.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: AdminUserListItem;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Failed to update account status.");
        return;
      }
      setUsers((prev) =>
        prev.map((u) =>
          u.id === selectedUser.id ? { ...u, account_status: json.data!.account_status } : u,
        ),
      );
      setSelectedUser((prev) =>
        prev ? { ...prev, account_status: json.data!.account_status } : null,
      );
      setReason("");
      toast.success(`User account ${action === "SUSPEND" ? "suspended" : "reactivated"}.`);
    } catch {
      toast.error("Network error updating user status.");
    } finally {
      setMutating(false);
    }
  }

  async function handleRoleChange() {
    if (!selectedUser) return;
    if (reason.trim().length < 5) {
      toast.error("Role changes require a justification note of at least 5 characters.");
      return;
    }

    setMutating(true);
    try {
      const res = await fetch(`/api/v1/admin/users/${selectedUser.id}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole, reason }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: AdminUserListItem;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Failed to update user role.");
        return;
      }
      setUsers((prev) =>
        prev.map((u) => (u.id === selectedUser.id ? { ...u, role: json.data!.role } : u)),
      );
      setSelectedUser((prev) => (prev ? { ...prev, role: json.data!.role } : null));
      setReason("");
      toast.success(`User role changed to ${json.data.role}.`);
    } catch {
      toast.error("Network error changing role.");
    } finally {
      setMutating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
          User Account Management
        </h1>
        <p className="text-sm text-muted-foreground">
          Inspect customers, shop owners, and administrators, enforce suspensions, and govern roles.
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="User role filter">
        {ROLE_TABS.map((tab) => (
          <Button
            key={tab.key}
            type="button"
            variant={roleFilter === tab.key ? "primary" : "outline"}
            size="sm"
            onClick={() => {
              setRoleFilter(tab.key);
              void refreshUsers(tab.key, statusFilter, searchQuery);
            }}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void refreshUsers(roleFilter, statusFilter, searchQuery);
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <Input
          aria-label="Search users by name, email, phone, or UUID"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search name, email, phone, or UUID..."
          className="sm:max-w-md"
        />
        <select
          aria-label="Filter by account status"
          value={statusFilter}
          onChange={(e) => {
            const next = e.target.value as AccountStatus | "ALL";
            setStatusFilter(next);
            void refreshUsers(roleFilter, next, searchQuery);
          }}
          className="min-h-11 rounded-lg border border-border bg-surface px-3 py-2 text-base md:text-sm"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="PENDING_VERIFICATION">Pending Verification</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="DEACTIVATED">Deactivated</option>
        </select>
        <Button type="submit" variant="secondary" loading={loading}>
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>Search</span>
        </Button>
      </form>

      {users.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            No user records match the selected filters.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {users.map((user) => (
            <Card key={user.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle>{user.full_name || "Unnamed User"}</CardTitle>
                    <CardDescription>{user.email}</CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="primary">{user.role}</Badge>
                    <Badge variant={user.account_status === "ACTIVE" ? "success" : "error"}>
                      {user.account_status}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs text-muted-foreground">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>{user.phone ?? "No phone recorded"}</span>
                  <span>Joined {new Date(user.created_at).toLocaleDateString()}</span>
                </div>
                {user.linkedShop ? (
                  <div>
                    Linked Shop:{" "}
                    <Link
                      href={`/admin/shops/${user.linkedShop.id}`}
                      className="font-medium text-primary underline"
                    >
                      {user.linkedShop.name}
                    </Link>{" "}
                    ({user.linkedShop.approval_status})
                  </div>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedUser(user);
                    setNextRole(user.role);
                    setReason("");
                  }}
                >
                  Inspect &amp; Manage Account
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(selectedUser)}
        onOpenChange={(open) => (!open ? setSelectedUser(null) : undefined)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedUser?.full_name || selectedUser?.email}</DialogTitle>
            <DialogDescription>
              High-privilege status and role transitions are logged to audit records and protect
              against self-lockout or demoting the final Super Admin.
            </DialogDescription>
          </DialogHeader>
          {selectedUser ? (
            <div className="mt-3 space-y-4 text-sm">
              <div className="rounded-lg border border-border bg-surface-elevated p-3 text-xs">
                <p className="font-mono">UUID: {selectedUser.id}</p>
                <p className="mt-1">
                  Role: <strong>{selectedUser.role}</strong> &middot; Status:{" "}
                  <strong>{selectedUser.account_status}</strong>
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="user-admin-reason" className="block text-sm font-medium">
                  Mandatory Justification Note / Reason
                </label>
                <Input
                  id="user-admin-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Provide reason for suspension, reactivation, or role update..."
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {selectedUser.account_status !== "SUSPENDED" ? (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    loading={mutating}
                    onClick={() => handleStatusChange("SUSPEND")}
                  >
                    <ShieldOff className="h-4 w-4" aria-hidden="true" />
                    <span>Suspend User</span>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="accent"
                    size="sm"
                    loading={mutating}
                    onClick={() => handleStatusChange("REACTIVATE")}
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Reactivate User</span>
                  </Button>
                )}
              </div>

              <div className="space-y-2 border-t border-border pt-3">
                <label htmlFor="user-role-select" className="block text-sm font-medium">
                  Controlled Role Assignment
                </label>
                <div className="flex flex-wrap gap-2">
                  <select
                    id="user-role-select"
                    value={nextRole}
                    onChange={(e) => setNextRole(e.target.value as AppRole)}
                    className="min-h-11 flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-base md:text-sm"
                  >
                    <option value="CUSTOMER">CUSTOMER</option>
                    <option value="SHOP_OWNER">SHOP_OWNER</option>
                    <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                  </select>
                  <Button type="button" size="sm" loading={mutating} onClick={handleRoleChange}>
                    <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                    <span>Apply Role</span>
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
