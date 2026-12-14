"use client";

import Link from "next/link";
import { Copy, Plus, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ShopWithOwnerSummary } from "@/services/admin.service";
import type { ShopApprovalStatus, ShopInvitationRow } from "@/types/database.types";

const STATUS_TABS: Array<{ key: ShopApprovalStatus | "ALL"; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "PENDING_APPROVAL", label: "Pending" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Rejected" },
  { key: "SUSPENDED", label: "Suspended" },
];

export function AdminShopsClient({
  initialShops,
  initialInvitations,
  initialStatus = "ALL",
}: {
  initialShops: ShopWithOwnerSummary[];
  initialInvitations: ShopInvitationRow[];
  initialStatus?: ShopApprovalStatus | "ALL";
}) {
  const [shops, setShops] = useState(initialShops);
  const [invitations, setInvitations] = useState(initialInvitations);
  const [statusFilter, setStatusFilter] = useState<ShopApprovalStatus | "ALL">(initialStatus);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingList, setLoadingList] = useState(false);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [targetEmail, setTargetEmail] = useState("");
  const [intendedShopName, setIntendedShopName] = useState("");
  const [linkedShopId, setLinkedShopId] = useState("");
  const [expiresInDays, setExpiresInDays] = useState("7");
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [generatedInvite, setGeneratedInvite] = useState<{
    invitationUrl: string;
    deliveryNote: string;
  } | null>(null);

  async function refreshShops(nextStatus = statusFilter, nextQ = searchQuery) {
    setLoadingList(true);
    try {
      const params = new URLSearchParams({ status: nextStatus });
      if (nextQ.trim()) params.set("q", nextQ.trim());
      const res = await fetch(`/api/v1/admin/shops?${params.toString()}`, { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; data?: ShopWithOwnerSummary[] };
      if (res.ok && json.ok && json.data) {
        setShops(json.data);
      }
    } catch {
      toast.error("Failed to filter shops.");
    } finally {
      setLoadingList(false);
    }
  }

  async function handleCreateInvite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatingInvite(true);
    setGeneratedInvite(null);
    try {
      const res = await fetch("/api/v1/admin/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetEmail,
          intendedShopName: intendedShopName || undefined,
          shopId: linkedShopId || undefined,
          expiresInDays: Number(expiresInDays),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: {
          invitation: ShopInvitationRow;
          invitationUrl: string;
          deliveryNote: string;
        };
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Could not generate invitation.");
        return;
      }
      setInvitations((prev) => [json.data!.invitation, ...prev]);
      setGeneratedInvite({
        invitationUrl: json.data.invitationUrl,
        deliveryNote: json.data.deliveryNote,
      });
      setTargetEmail("");
      setIntendedShopName("");
      setLinkedShopId("");
      toast.success("Shop owner invitation link generated.");
    } catch {
      toast.error("Network error while creating invitation.");
    } finally {
      setCreatingInvite(false);
    }
  }

  async function handleRevokeInvite(invitationId: string) {
    try {
      const res = await fetch(`/api/v1/admin/invitations/${invitationId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error("Unable to revoke invitation.");
        return;
      }
      setInvitations((prev) =>
        prev.map((item) => (item.id === invitationId ? { ...item, status: "REVOKED" } : item)),
      );
      toast.success("Invitation revoked.");
    } catch {
      toast.error("Network error revoking invitation.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Shop Management &amp; Approvals
          </h1>
          <p className="text-sm text-muted-foreground">
            Review applications, issue shop owner invitations, and govern active shops.
          </p>
        </div>

        <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Invite Shop Owner</span>
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Invite Shop Owner</DialogTitle>
              <DialogDescription>
                Generate a time-limited SHA-256 invitation link for onboarding a verified shop.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateInvite} className="mt-3 space-y-3">
              <div className="space-y-1.5">
                <label htmlFor="inv-email" className="block text-sm font-medium">
                  Target Owner Email
                </label>
                <Input
                  id="inv-email"
                  type="email"
                  required
                  value={targetEmail}
                  onChange={(e) => setTargetEmail(e.target.value)}
                  placeholder="partner@shop.in"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="inv-shop-name" className="block text-sm font-medium">
                  Intended Shop Name (Optional)
                </label>
                <Input
                  id="inv-shop-name"
                  value={intendedShopName}
                  onChange={(e) => setIntendedShopName(e.target.value)}
                  placeholder="Apex Hardware"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="inv-shop-id" className="block text-sm font-medium">
                    Existing Shop UUID (Optional)
                  </label>
                  <Input
                    id="inv-shop-id"
                    value={linkedShopId}
                    onChange={(e) => setLinkedShopId(e.target.value)}
                    placeholder="Link pre-created shop"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="inv-expiry" className="block text-sm font-medium">
                    Expiry (Days, 1–30)
                  </label>
                  <Input
                    id="inv-expiry"
                    type="number"
                    min={1}
                    max={30}
                    required
                    value={expiresInDays}
                    onChange={(e) => setExpiresInDays(e.target.value)}
                  />
                </div>
              </div>

              {generatedInvite ? (
                <Alert variant="success">
                  <AlertTitle>Invitation Link Ready</AlertTitle>
                  <AlertDescription className="space-y-2">
                    <p className="text-xs">{generatedInvite.deliveryNote}</p>
                    <div className="flex items-center gap-2">
                      <Input
                        readOnly
                        value={generatedInvite.invitationUrl}
                        aria-label="Invitation URL"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="Copy invitation URL"
                        onClick={() => {
                          void navigator.clipboard.writeText(generatedInvite.invitationUrl);
                          toast.success("Invitation link copied.");
                        }}
                      >
                        <Copy className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </AlertDescription>
                </Alert>
              ) : null}

              <Button type="submit" className="w-full" loading={creatingInvite}>
                Generate Secure Invitation Link
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Shop approval status filter">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <Button
              key={tab.key}
              type="button"
              variant={active ? "primary" : "outline"}
              size="sm"
              className="rounded-full"
              onClick={() => {
                setStatusFilter(tab.key);
                void refreshShops(tab.key, searchQuery);
              }}
            >
              {tab.label}
            </Button>
          );
        })}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void refreshShops(statusFilter, searchQuery);
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <div className="relative flex-1 sm:max-w-md">
          <Input
            aria-label="Search shops by name, city, owner email, or GST"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search shop name, city, GST, or owner..."
          />
        </div>
        <Button type="submit" variant="secondary" loading={loadingList}>
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>Filter</span>
        </Button>
      </form>

      {shops.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            No shop applications match the current filter.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {shops.map((shop) => (
            <Card key={shop.id} className="rounded-2xl transition-colors hover:border-primary/40">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle>{shop.name}</CardTitle>
                    <CardDescription>
                      {shop.city}, {shop.state} &middot; {shop.whatsapp_number}
                    </CardDescription>
                  </div>
                  <StatusBadge status={shop.approval_status} />
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="text-xs text-muted-foreground">
                  Owner:{" "}
                  <span className="font-medium text-foreground">
                    {shop.ownerProfile?.full_name || shop.contact_email}
                  </span>{" "}
                  ({shop.ownerProfile?.email ?? shop.contact_email})
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-muted-foreground">
                    {new Date(shop.created_at).toLocaleDateString()}
                  </span>
                  <Button size="sm" asChild>
                    <Link href={`/admin/shops/${shop.id}`}>Inspect &amp; Review</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Issued Shop Owner Invitations</CardTitle>
          <CardDescription>
            Tracks invitation status (`PENDING`, `ACCEPTED`, `EXPIRED`, `REVOKED`) without exposing
            raw invite hashes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {invitations.length === 0 ? (
            <p className="text-sm text-muted-foreground">No invitations issued yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {invitations.map((inv) => (
                <li
                  key={inv.id}
                  className="flex flex-col gap-2 rounded-lg border border-border bg-surface-elevated p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{inv.target_email}</span>
                      <Badge
                        variant={
                          inv.status === "ACCEPTED"
                            ? "success"
                            : inv.status === "PENDING"
                              ? "warning"
                              : "neutral"
                        }
                      >
                        {inv.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {inv.intended_shop_name ?? "New Shop"} &middot; Expires{" "}
                      {new Date(inv.expires_at).toLocaleDateString()}
                    </p>
                  </div>
                  {inv.status === "PENDING" ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRevokeInvite(inv.id)}
                    >
                      <Trash2 className="h-4 w-4 text-error-fg" aria-hidden="true" />
                      <span>Revoke</span>
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
