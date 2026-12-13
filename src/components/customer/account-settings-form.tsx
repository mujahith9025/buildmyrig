"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { LogoutButton } from "@/components/shared/logout-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { changePasswordSchema, deactivateAccountSchema } from "@/lib/validation/auth";

export function AccountSettingsForm({
  accountEmail,
  embedded = false,
}: {
  accountEmail: string;
  embedded?: boolean;
}) {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  const [confirmEmail, setConfirmEmail] = useState("");
  const [deactivating, setDeactivating] = useState(false);

  async function handleChangePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPwError(null);

    const parsed = changePasswordSchema.safeParse({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      setPwError(parsed.error.issues[0]?.message ?? "Check password fields.");
      return;
    }

    setSavingPassword(true);
    try {
      const response = await fetch("/api/v1/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const payload = (await response.json()) as {
        ok: boolean;
        error?: { message: string };
      };
      if (!response.ok || !payload.ok) {
        setPwError(payload.error?.message ?? "Unable to change password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated and other sessions revoked.");
    } catch {
      setPwError("Network error while changing password.");
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleDeactivate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = deactivateAccountSchema.safeParse({ confirmEmail });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Enter your exact account email.");
      return;
    }

    setDeactivating(true);
    try {
      const response = await fetch("/api/v1/profile/deactivate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const payload = (await response.json()) as {
        ok: boolean;
        error?: { message: string };
      };
      if (!response.ok || !payload.ok) {
        toast.error(payload.error?.message ?? "Could not deactivate account.");
        return;
      }
      toast.success("Account deactivated.");
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Network error during account deactivation.");
    } finally {
      setDeactivating(false);
    }
  }

  return (
    <div className="space-y-6">
      {!embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Account Settings
            </h1>
            <p className="text-sm text-muted-foreground">
              Manage password security, active sessions, and account lifecycle for {accountEmail}.
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link href="/account">Back to Profile</Link>
          </Button>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Change Password</CardTitle>
          <CardDescription>
            Verify your current password before setting a new one. Updating revokes other active
            devices.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {pwError ? (
            <Alert variant="error">
              <AlertTitle>Password Change Error</AlertTitle>
              <AlertDescription>{pwError}</AlertDescription>
            </Alert>
          ) : null}

          <form onSubmit={handleChangePassword} noValidate className="space-y-3.5 max-w-md">
            <div className="space-y-1.5">
              <label htmlFor="settings-cur-pw" className="block text-sm font-medium">
                Current Password
              </label>
              <Input
                id="settings-cur-pw"
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="settings-new-pw" className="block text-sm font-medium">
                New Password
              </label>
              <Input
                id="settings-new-pw"
                type="password"
                autoComplete="new-password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="settings-confirm-pw" className="block text-sm font-medium">
                Confirm New Password
              </label>
              <Input
                id="settings-confirm-pw"
                type="password"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            <Button type="submit" loading={savingPassword}>
              Update Password
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Active Sessions</CardTitle>
          <CardDescription>
            Sign out of this browser or revoke every active session across all devices.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <LogoutButton scope="local" label="Sign Out This Device" />
          <LogoutButton scope="global" variant="secondary" label="Sign Out All Devices" />
        </CardContent>
      </Card>

      <Card className="border-error-border">
        <CardHeader>
          <CardTitle className="text-error-fg">Deactivate Account</CardTitle>
          <CardDescription>
            Deactivation disables login immediately while preserving submitted enquiry snapshots for
            historical integrity.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleDeactivate} noValidate className="max-w-md space-y-3">
            <div className="space-y-1.5">
              <label htmlFor="deactivate-confirm" className="block text-sm font-medium">
                Type <span className="font-mono">{accountEmail}</span> to confirm
              </label>
              <Input
                id="deactivate-confirm"
                type="email"
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
                placeholder={accountEmail}
              />
            </div>
            <Button type="submit" variant="destructive" loading={deactivating}>
              Deactivate My Account
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
