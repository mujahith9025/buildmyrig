"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { shopApplySchema } from "@/lib/validation/auth";

export function ShopApplyForm({
  supabaseConfigured,
  initialInviteToken,
}: {
  supabaseConfigured: boolean;
  initialInviteToken?: string;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [inviteToken, setInviteToken] = useState(initialInviteToken ?? "");
  const [shopName, setShopName] = useState("");
  const [legalBusinessName, setLegalBusinessName] = useState("");
  const [gstOrRegNo, setGstOrRegNo] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{ shopSlug: string } | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const parsed = shopApplySchema.safeParse({
      fullName,
      email,
      phone,
      password,
      inviteToken: inviteToken || undefined,
      shopName,
      legalBusinessName: legalBusinessName || undefined,
      gstOrRegNo: gstOrRegNo || undefined,
      contactEmail: contactEmail || email,
      contactPhone: contactPhone || phone,
      whatsappNumber: whatsappNumber || phone,
      addressLine1,
      city,
      state,
      pincode,
      acceptedTerms,
    });

    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? "Check shop application details.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/auth/shop-apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await response.json()) as {
        ok: boolean;
        data?: { shopSlug: string; approvalStatus: string };
        error?: { message: string };
      };

      if (!response.ok || !payload.ok || !payload.data) {
        setErrorMessage(payload.error?.message ?? "Unable to submit shop application.");
        return;
      }

      setSubmittedResult({ shopSlug: payload.data.shopSlug });
    } catch {
      setErrorMessage("Network error while submitting application.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <h1 className="font-display text-2xl font-bold tracking-tight">Partner Shop Application</h1>
        <CardDescription>
          Submit your shop profile for BuildMyRig verification review. Dashboard access unlocks only
          after approval.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!supabaseConfigured ? (
          <Alert variant="warning">
            <AlertTitle>Supabase Credentials Not Configured</AlertTitle>
            <AlertDescription>
              Shop owner onboarding and invite verification require configured Supabase keys in{" "}
              <code className="font-mono text-xs">.env.local</code>.
            </AlertDescription>
          </Alert>
        ) : null}

        {errorMessage ? (
          <Alert variant="error">
            <AlertTitle>Application Validation Error</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}

        {submittedResult ? (
          <Alert variant="success">
            <AlertTitle>Application Received — Pending Approval</AlertTitle>
            <AlertDescription>
              Your shop reference (<code className="font-mono">{submittedResult.shopSlug}</code>) is
              queued as <strong>PENDING_APPROVAL</strong>. Sign in at{" "}
              <Link href="/shop/login" className="font-semibold underline">
                Shop Owner Sign In
              </Link>{" "}
              to monitor review status.
            </AlertDescription>
          </Alert>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
            {initialInviteToken ? (
              <Alert variant="info">
                <AlertTitle>Invitation Token Attached</AlertTitle>
                <AlertDescription>
                  Complete owner credentials using the email address invited by the Super Admin.
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="shop-owner-name" className="block text-sm font-medium">
                Owner Full Name
              </label>
              <Input
                id="shop-owner-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Karthik Nair"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="shop-owner-email" className="block text-sm font-medium">
                  Owner Email
                </label>
                <Input
                  id="shop-owner-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@rigshop.in"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="shop-owner-phone" className="block text-sm font-medium">
                  Owner Mobile
                </label>
                <Input
                  id="shop-owner-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+919876543210"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="shop-owner-pw" className="block text-sm font-medium">
                Account Password
              </label>
              <Input
                id="shop-owner-pw"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="shop-invite-token" className="block text-sm font-medium">
                Admin Invite Code (Optional)
              </label>
              <Input
                id="shop-invite-token"
                value={inviteToken}
                onChange={(e) => setInviteToken(e.target.value)}
                placeholder="Paste invitation token if provided"
              />
            </div>

            <div className="border-t border-border pt-2" />

            <div className="space-y-1.5">
              <label htmlFor="shop-name" className="block text-sm font-medium">
                Shop Display Name
              </label>
              <Input
                id="shop-name"
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="Silicon Core Computers"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="shop-legal" className="block text-sm font-medium">
                  Legal Business Name (Optional)
                </label>
                <Input
                  id="shop-legal"
                  value={legalBusinessName}
                  onChange={(e) => setLegalBusinessName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="shop-gst" className="block text-sm font-medium">
                  GST / Registration No (Optional)
                </label>
                <Input
                  id="shop-gst"
                  value={gstOrRegNo}
                  onChange={(e) => setGstOrRegNo(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="shop-whatsapp" className="block text-sm font-medium">
                  WhatsApp Business Number
                </label>
                <Input
                  id="shop-whatsapp"
                  type="tel"
                  required
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="+919876543210"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="shop-contact-email" className="block text-sm font-medium">
                  Shop Support Email (Optional)
                </label>
                <Input
                  id="shop-contact-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="Defaults to owner email"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="shop-contact-phone" className="block text-sm font-medium">
                Shop Desk Phone (Optional)
              </label>
              <Input
                id="shop-contact-phone"
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="Defaults to owner mobile"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="shop-address" className="block text-sm font-medium">
                Shop Address
              </label>
              <Input
                id="shop-address"
                required
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
                placeholder="42 SP Road, Near Tech Plaza"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="shop-city" className="block text-sm font-medium">
                  City
                </label>
                <Input
                  id="shop-city"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Bengaluru"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="shop-state" className="block text-sm font-medium">
                  State
                </label>
                <Input
                  id="shop-state"
                  required
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="Karnataka"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="shop-pincode" className="block text-sm font-medium">
                  PIN Code
                </label>
                <Input
                  id="shop-pincode"
                  required
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="560002"
                />
              </div>
            </div>

            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="h-5 w-5 shrink-0 accent-primary"
              />
              <span>
                I confirm these business details are accurate and accept Partner Shop terms.
              </span>
            </label>

            <Button type="submit" className="w-full" loading={submitting}>
              Submit Shop Application
            </Button>
          </form>
        )}

        <Link
          href="/shop/login"
          className="inline-flex min-h-11 items-center text-sm text-primary hover:underline"
        >
          Already applied? Shop Owner Sign In
        </Link>
      </CardContent>
    </Card>
  );
}
