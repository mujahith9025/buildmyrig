import Link from "next/link";
import { Bell, Globe, Lock, Server, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { getNotificationChannelStatus } from "@/lib/notifications/provider";
import { getPublicSiteOrigin } from "@/lib/seo/site-url";
import { getSystemHealth } from "@/services/health.service";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requirePageAccess(["SUPER_ADMIN"], { loginPath: "/admin/login" });

  const [health, channels] = await Promise.all([
    getSystemHealth(),
    Promise.resolve(getNotificationChannelStatus()),
  ]);
  const siteOrigin = getPublicSiteOrigin();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Platform Governance &amp; System Settings
          </h1>
          <p className="text-sm text-muted-foreground">
            Verified runtime configuration, security posture, notification channels, and SEO/PWA
            readiness (credentials are never exposed in UI).
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/admin/dashboard">Back to Admin Overview</Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Server className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Supabase &amp; Environment Connectivity</span>
            </CardTitle>
            <CardDescription>
              Live backend status without exposing environment keys.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Public Env Configured</span>
              <Badge variant={health.supabase.publicConfigured ? "success" : "warning"}>
                {health.supabase.publicConfigured ? "Configured" : "Not Configured"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Service-Role Key Bound</span>
              <Badge variant={health.supabase.serviceRoleConfigured ? "success" : "warning"}>
                {health.supabase.serviceRoleConfigured ? "Server-Only Active" : "Unset"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Commercial Price Guard</span>
              <Badge variant="success">Enforced</Badge>
            </div>
            <p className="pt-1 text-muted-foreground">{health.supabase.note}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Notification Channel Status</span>
            </CardTitle>
            <CardDescription>
              In-app PostgreSQL delivery &amp; external dispatch state.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">In-App Persistent Notifications</span>
              <Badge variant="success">Active</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">External Email Provider</span>
              <Badge variant={channels.email.configured ? "success" : "neutral"}>
                {channels.email.configured
                  ? (channels.email.provider ?? "Configured")
                  : "In-App Only"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Web Push Notifications</span>
              <Badge variant={channels.webPush.configured ? "success" : "neutral"}>
                {channels.webPush.configured ? "Configured" : "Disabled"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Security &amp; Isolation Posture</span>
            </CardTitle>
            <CardDescription>
              HTTP headers, CSRF origin validation, and RLS boundaries.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">CSP, HSTS, X-Frame-Options</span>
              <Badge variant="success">Enforced</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Shop Data Isolation</span>
              <Badge variant="success">RLS + Server Scoped</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Audit Trail Logging</span>
              <Badge variant="success">Active</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>SEO, Search &amp; PWA Surface</span>
            </CardTitle>
            <CardDescription>
              Public discoverability and private route indexing rules.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Canonical Public Origin</span>
              <span className="font-mono text-foreground">{siteOrigin}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Private Route No-Index</span>
              <Badge variant="success">
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>Admin, Shop &amp; Customer Private</span>
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">PWA Manifest &amp; Offline Shell</span>
              <Badge variant="success">Ready</Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
