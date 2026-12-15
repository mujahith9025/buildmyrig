"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { GoogleOAuthButton } from "@/components/auth/google-oauth-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { resolveLoginNoticeMessage } from "@/lib/auth/oauth";
import { loginSchema } from "@/lib/validation/auth";
import type { AppRole } from "@/types/database.types";

interface LoginFormProps {
  portalRole: AppRole;
  title: string;
  description: string;
  supabaseConfigured: boolean;
  nextPath?: string;
  reason?: string;
  urlError?: string;
}

export function LoginForm({
  portalRole,
  title,
  description,
  supabaseConfigured,
  nextPath,
  reason,
  urlError,
}: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(() =>
    resolveLoginNoticeMessage(reason, urlError),
  );

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const parsed = loginSchema.safeParse({ email, password, next: nextPath });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? "Enter valid credentials.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: parsed.data.email,
          password: parsed.data.password,
          next: nextPath,
          portalRole,
        }),
      });

      const payload = (await response.json()) as {
        ok: boolean;
        data?: { redirectTo: string; fullName: string };
        error?: { code: string; message: string };
      };

      if (!response.ok || !payload.ok || !payload.data) {
        setErrorMessage(payload.error?.message ?? "Unable to sign in.");
        return;
      }

      toast.success("Signed in successfully.");
      router.push(payload.data.redirectTo);
      router.refresh();
    } catch {
      setErrorMessage("Network error while signing in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <h1 className="font-display text-2xl font-bold tracking-tight">{title}</h1>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!supabaseConfigured ? (
          <Alert variant="warning">
            <AlertTitle>Supabase Credentials Not Configured</AlertTitle>
            <AlertDescription>
              Authentication runs through Supabase Auth SSR cookies. Configure{" "}
              <code className="font-mono text-xs">.env.local</code> to activate live sign-in.
            </AlertDescription>
          </Alert>
        ) : null}

        {errorMessage ? (
          <Alert variant="error" aria-live="polite">
            <AlertTitle>Sign-In Notice</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}

        <div className="space-y-3">
          <GoogleOAuthButton
            portalRole={portalRole}
            supabaseConfigured={supabaseConfigured}
            nextPath={nextPath}
            disabled={submitting}
            onError={setErrorMessage}
          />
          <div className="relative flex items-center py-0.5" aria-hidden="true">
            <div className="w-full border-t border-border" />
            <span className="shrink-0 bg-surface px-3 text-xs font-medium text-muted-foreground">
              or continue with email
            </span>
            <div className="w-full border-t border-border" />
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="block text-sm font-medium text-foreground">
              Email Address
            </label>
            <Input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-password" className="block text-sm font-medium text-foreground">
              Password
            </label>
            <Input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
            />
          </div>

          <Button type="submit" className="w-full" loading={submitting}>
            Sign In
          </Button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <Link
            href="/forgot-password"
            className="inline-flex min-h-11 items-center text-primary hover:underline"
          >
            Forgot password?
          </Link>
          {portalRole === "CUSTOMER" ? (
            <Link
              href="/register"
              className="inline-flex min-h-11 items-center text-primary hover:underline"
            >
              Create account
            </Link>
          ) : portalRole === "SHOP_OWNER" ? (
            <Link
              href="/shop/apply"
              className="inline-flex min-h-11 items-center text-primary hover:underline"
            >
              Apply as Partner Shop
            </Link>
          ) : (
            <Link
              href="/"
              className="inline-flex min-h-11 items-center text-muted-foreground hover:underline"
            >
              Back to Home
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
