"use client";

import { UserPlus, UserX } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AccountSettingsForm } from "@/components/customer/account-settings-form";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { hasShopPermission } from "@/lib/auth/permissions";
import type { ShopMemberView, ShopProfileView } from "@/services/shop.service";
import type { ShopMemberRole } from "@/types/database.types";

export function ShopSettingsClient({
  accountEmail,
  initialProfile,
  initialMembers,
}: {
  accountEmail: string;
  initialProfile: ShopProfileView;
  initialMembers: ShopMemberView[];
}) {
  const [profile, setProfile] = useState(initialProfile);
  const [members, setMembers] = useState(initialMembers);
  const [togglingStatus, setTogglingStatus] = useState(false);

  const canManageStatus = hasShopPermission(profile.memberRole, "SHOP_STATUS_TOGGLE");
  const canManageMembers = hasShopPermission(profile.memberRole, "SHOP_MEMBERS_MANAGE");

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"MANAGER" | "STAFF">("STAFF");
  const [addingMember, setAddingMember] = useState(false);

  async function handleToggleActive(nextActive: boolean) {
    if (!canManageStatus) return;
    setTogglingStatus(true);
    try {
      const res = await fetch("/api/v1/shop/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: ShopProfileView;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Unable to update shop status.");
        return;
      }
      setProfile(json.data);
      toast.success(
        nextActive
          ? "Storefront activated in customer shop discovery."
          : "Storefront paused without affecting approval status.",
      );
    } catch {
      toast.error("Network error updating shop visibility.");
    } finally {
      setTogglingStatus(false);
    }
  }

  async function handleAddMember(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManageMembers) return;

    setAddingMember(true);
    try {
      const res = await fetch("/api/v1/shop/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, memberRole: inviteRole }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: ShopMemberView[];
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Could not add team member.");
        return;
      }
      setMembers(json.data);
      setInviteEmail("");
      toast.success("Team member added to shop.");
    } catch {
      toast.error("Network error adding member.");
    } finally {
      setAddingMember(false);
    }
  }

  async function handleUpdateMember(
    memberId: string,
    patch: { memberRole?: Exclude<ShopMemberRole, "OWNER">; isActive?: boolean },
  ) {
    if (!canManageMembers) return;
    try {
      const res = await fetch(`/api/v1/shop/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: ShopMemberView[];
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Could not update shop member.");
        return;
      }
      setMembers(json.data);
      toast.success("Member updated.");
    } catch {
      toast.error("Network error updating member.");
    }
  }

  async function handleDeactivateMember(memberId: string) {
    if (!canManageMembers) return;
    try {
      const res = await fetch(`/api/v1/shop/members/${memberId}`, { method: "DELETE" });
      const json = (await res.json()) as {
        ok: boolean;
        data?: ShopMemberView[];
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Could not deactivate member.");
        return;
      }
      setMembers(json.data);
      toast.success("Member access deactivated.");
    } catch {
      toast.error("Network error removing member.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={profile.shop.approval_status} />
          <Badge variant="neutral">Your Role: {profile.memberRole}</Badge>
        </div>
        <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">
          Shop Settings &amp; Team Access
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage storefront visibility, isolated team permissions, and owner account security.
        </p>
      </div>

      {!canManageStatus ? (
        <Alert variant="info">
          <AlertTitle>Restricted Shop Owner Controls</AlertTitle>
          <AlertDescription>
            Storefront status toggles and team membership management require the primary{" "}
            <strong>OWNER</strong> shop role.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Storefront Operational Status</CardTitle>
          <CardDescription>
            Separately pause or resume public storefront visibility without losing your Super Admin{" "}
            <strong>{profile.shop.approval_status}</strong> approval.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium">
              Current Storefront Visibility:{" "}
              <strong>{profile.shop.is_active ? "Active (Public)" : "Inactive (Paused)"}</strong>
            </p>
            <p className="text-xs text-muted-foreground">
              Pausing hides your shop from new customer discovery while keeping existing dashboard
              tools open to you.
            </p>
          </div>
          <Switch
            aria-label="Toggle storefront active status"
            checked={profile.shop.is_active}
            disabled={!canManageStatus || togglingStatus}
            onCheckedChange={(checked) => void handleToggleActive(checked)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Shop Team Members &amp; Role Matrix</CardTitle>
          <CardDescription>
            <strong>OWNER</strong> controls status, team, and settings; <strong>MANAGER</strong>{" "}
            edits profile &amp; media; <strong>STAFF</strong> has operational view/inventory/enquiry
            access.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="space-y-2.5">
            {members.map((member) => (
              <li
                key={member.id}
                className="flex flex-col gap-3 rounded-lg border border-border bg-surface-elevated p-3.5 text-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{member.fullName}</span>
                    <Badge variant="primary">{member.memberRole}</Badge>
                    <Badge variant={member.isActive ? "success" : "error"}>
                      {member.isActive ? "Active" : "Inactive"}
                    </Badge>
                    {member.isPrimaryOwner ? <Badge variant="info">Primary Owner</Badge> : null}
                  </div>
                  <p className="text-xs text-muted-foreground">{member.email}</p>
                </div>

                {canManageMembers && !member.isPrimaryOwner ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Change role for ${member.email}`}
                      value={member.memberRole === "MANAGER" ? "MANAGER" : "STAFF"}
                      onChange={(e) =>
                        void handleUpdateMember(member.id, {
                          memberRole: e.target.value as "MANAGER" | "STAFF",
                        })
                      }
                      className="min-h-11 rounded-lg border border-border bg-surface px-3 py-1.5 text-base md:text-xs"
                    >
                      <option value="MANAGER">MANAGER</option>
                      <option value="STAFF">STAFF</option>
                    </select>
                    {member.isActive ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleDeactivateMember(member.id)}
                      >
                        <UserX className="h-4 w-4 text-error-fg" aria-hidden="true" />
                        <span>Deactivate</span>
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleUpdateMember(member.id, { isActive: true })}
                      >
                        Reactivate
                      </Button>
                    )}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>

          {canManageMembers ? (
            <form
              onSubmit={handleAddMember}
              className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row"
            >
              <Input
                type="email"
                required
                aria-label="Registered team member email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="staff@shop.in (registered account email)"
                className="sm:max-w-sm"
              />
              <select
                aria-label="Assign shop member role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as "MANAGER" | "STAFF")}
                className="min-h-11 rounded-lg border border-border bg-surface px-3 py-2 text-base md:text-sm"
              >
                <option value="STAFF">STAFF</option>
                <option value="MANAGER">MANAGER</option>
              </select>
              <Button type="submit" variant="secondary" loading={addingMember}>
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Add Member</span>
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>

      <AccountSettingsForm accountEmail={accountEmail} embedded />
    </div>
  );
}
