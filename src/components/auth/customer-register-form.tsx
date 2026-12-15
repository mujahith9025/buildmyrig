"use client";

import Link from "next/link";
import { useState } from "react";
import { GoogleOAuthButton } from "@/components/auth/google-oauth-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { customerRegisterSchema } from "@/lib/validation/auth";

export function CustomerRegisterForm({ supabaseConfigured }: { supabaseConfigured: boolean }) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const parsed = customerRegisterSchema.safeParse({
      fullName,
      email,
      phone,
      password,
      city,
      state,
      pincode,
      acceptedTerms,
    });

    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? "Check your registration details.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/auth/register", {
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
        setErrorMessage(payload.error?.message ?? "Unable to register account.");
        return;
      }

      setSuccessMessage(
        payload.data?.message ??
          "Account created. Check your inbox to verify your email address before signing in.",
      );
    } catch {
      setErrorMessage("Network error while creating your account.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <h1 className="font-display text-2xl font-bold tracking-tight">Create Customer Account</h1>
        <CardDescription>
          Save custom PC builds, track enquiry timelines, and autofill your contact details cleanly.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!supabaseConfigured ? (
          <Alert variant="warning">
            <AlertTitle>Supabase Credentials Not Configured</AlertTitle>
            <AlertDescription>
              Registration requires active Supabase Auth keys in{" "}
              <code className="font-mono text-xs">.env.local</code>.
            </AlertDescription>
          </Alert>
        ) : null}

        {errorMessage ? (
          <Alert variant="error" aria-live="polite">
            <AlertTitle>Registration Issue</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}

        {successMessage ? (
          <Alert variant="success" aria-live="polite">
            <AlertTitle>Account Created</AlertTitle>
            <AlertDescription>{successMessage}</AlertDescription>
          </Alert>
        ) : null}

        <div className="space-y-3">
          <GoogleOAuthButton
            portalRole="CUSTOMER"
            supabaseConfigured={supabaseConfigured}
            disabled={submitting}
            onError={setErrorMessage}
          />
          <div className="relative flex items-center py-0.5" aria-hidden="true">
            <div className="w-full border-t border-border" />
            <span className="shrink-0 bg-surface px-3 text-xs font-medium text-muted-foreground">
              or register with email
            </span>
            <div className="w-full border-t border-border" />
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          <div className="space-y-1.5">
            <label htmlFor="reg-fullname" className="block text-sm font-medium">
              Full Name
            </label>
            <Input
              id="reg-fullname"
              name="fullName"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Aarav Sharma"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-email" className="block text-sm font-medium">
              Email Address
            </label>
            <Input
              id="reg-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="aarav@example.com"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-phone" className="block text-sm font-medium">
              Mobile / WhatsApp Number
            </label>
            <Input
              id="reg-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9876543210 or +919876543210"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="reg-city" className="block text-sm font-medium">
                City
              </label>
              <Input
                id="reg-city"
                name="city"
                autoComplete="address-level2"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Bengaluru"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-pincode" className="block text-sm font-medium">
                PIN Code (Optional)
              </label>
              <Input
                id="reg-pincode"
                name="pincode"
                autoComplete="postal-code"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="560001"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-state" className="block text-sm font-medium">
              State (Optional)
            </label>
            <Input
              id="reg-state"
              name="state"
              autoComplete="address-level1"
              value={state}
              onChange={(e) => setState(e.target.value)}
              placeholder="Karnataka"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-password" className="block text-sm font-medium">
              Password (min 8 chars, letters + numbers)
            </label>
            <Input
              id="reg-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
            />
          </div>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="h-5 w-5 shrink-0 accent-primary"
            />
            <span>
              I agree to the{" "}
              <Link href="/terms" className="font-medium text-primary underline">
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="font-medium text-primary underline">
                Privacy Policy
              </Link>
              .
            </span>
          </label>

          <Button type="submit" className="w-full" loading={submitting}>
            Create Customer Account
          </Button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center text-primary hover:underline"
          >
            Already registered? Sign in
          </Link>
          <Link
            href="/shop/apply"
            className="inline-flex min-h-11 items-center text-muted-foreground hover:underline"
          >
            Partner Shop Signup
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
