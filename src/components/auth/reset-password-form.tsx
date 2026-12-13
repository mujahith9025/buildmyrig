"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { resetPasswordSchema } from "@/lib/validation/auth";

export function ResetPasswordForm() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const parsed = resetPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? "Check your password inputs.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await response.json()) as {
        ok: boolean;
        error?: { message: string };
      };

      if (!response.ok || !payload.ok) {
        setErrorMessage(payload.error?.message ?? "Unable to update password.");
        return;
      }

      setUpdated(true);
    } catch {
      setErrorMessage("Network error while resetting password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <h1 className="font-display text-2xl font-bold tracking-tight">Set New Password</h1>
        <CardDescription>
          Choose a new password with at least 8 characters including letters and numbers.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {errorMessage ? (
          <Alert variant="error">
            <AlertTitle>Reset Failed</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}

        {updated ? (
          <Alert variant="success">
            <AlertTitle>Password Updated</AlertTitle>
            <AlertDescription>
              Your password has been updated and prior sessions were signed out.
            </AlertDescription>
          </Alert>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
            <div className="space-y-1.5">
              <label htmlFor="reset-new-pw" className="block text-sm font-medium">
                New Password
              </label>
              <Input
                id="reset-new-pw"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reset-confirm-pw" className="block text-sm font-medium">
                Confirm New Password
              </label>
              <Input
                id="reset-confirm-pw"
                type="password"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            <Button type="submit" className="w-full" loading={submitting}>
              Update Password
            </Button>
          </form>
        )}

        <Link
          href="/login"
          className="inline-flex min-h-11 items-center text-sm text-primary hover:underline"
        >
          Continue to Sign In
        </Link>
      </CardContent>
    </Card>
  );
}
