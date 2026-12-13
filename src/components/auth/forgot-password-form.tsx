"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { forgotPasswordSchema } from "@/lib/validation/auth";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSentMessage(null);

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? "Enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await response.json()) as {
        ok: boolean;
        data?: { message: string };
        error?: { message: string };
      };

      if (!response.ok || !payload.ok) {
        setErrorMessage(payload.error?.message ?? "Unable to request recovery link.");
        return;
      }

      setSentMessage(
        payload.data?.message ??
          "If an account exists for that email address, a recovery email has been sent.",
      );
    } catch {
      setErrorMessage("Network error while sending password recovery email.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <h1 className="font-display text-2xl font-bold tracking-tight">Password Recovery</h1>
        <CardDescription>
          Enter your account email address to receive a single-use password reset link.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {errorMessage ? (
          <Alert variant="error">
            <AlertTitle>Recovery Error</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}

        {sentMessage ? (
          <Alert variant="success">
            <AlertTitle>Recovery Requested</AlertTitle>
            <AlertDescription>{sentMessage}</AlertDescription>
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          <div className="space-y-1.5">
            <label htmlFor="recovery-email" className="block text-sm font-medium">
              Email Address
            </label>
            <Input
              id="recovery-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
            />
          </div>
          <Button type="submit" className="w-full" loading={submitting}>
            Send Recovery Link
          </Button>
        </form>

        <Link
          href="/login"
          className="inline-flex min-h-11 items-center text-sm text-primary hover:underline"
        >
          Back to Sign In
        </Link>
      </CardContent>
    </Card>
  );
}
