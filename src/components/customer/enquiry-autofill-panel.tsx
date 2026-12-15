"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { CustomerEnquiryAutofillDto } from "@/services/profile.service";

interface EnquiryAutofillPanelProps {
  initialAutofill?: CustomerEnquiryAutofillDto | null;
  compact?: boolean;
}

/**
 * Task 6: Displays server-verified customer profile autofill fields for enquiry review and editing.
 */
export function EnquiryAutofillPanel({
  initialAutofill = null,
  compact = false,
}: EnquiryAutofillPanelProps) {
  const authorized = Boolean(initialAutofill);
  const [name, setName] = useState(initialAutofill?.fullName ?? "");
  const [email, setEmail] = useState(initialAutofill?.email ?? "");
  const [phone, setPhone] = useState(initialAutofill?.phone ?? "");
  const [city, setCity] = useState(initialAutofill?.city ?? "");
  const [pincode, setPincode] = useState(initialAutofill?.pincode ?? "");
  const [reviewed, setReviewed] = useState(false);
  const [expanded, setExpanded] = useState(!compact);

  return (
    <Card>
      <CardHeader className={compact ? "pb-3" : undefined}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className={compact ? "text-base" : undefined}>
              Enquiry Contact Details (Profile Autofill)
            </CardTitle>
            <CardDescription>
              Authorized customer contact information fills automatically when signed in and remains
              editable before submission.
            </CardDescription>
          </div>
          {compact ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="min-h-10 shrink-0"
            >
              {expanded ? "Hide Contact Fields" : "Edit Contact Fields"}
            </Button>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {!authorized ? (
          <Alert variant="info">
            <AlertTitle>Sign In for Automatic Profile Autofill</AlertTitle>
            <AlertDescription>
              <Link href="/login?next=/builder" className="font-semibold underline">
                Sign in to your customer account
              </Link>{" "}
              to automatically populate your verified name, phone, email, and city for shop
              enquiries.
            </AlertDescription>
          </Alert>
        ) : (
          <Alert variant="success">
            <AlertTitle>Profile Autofill Applied</AlertTitle>
            <AlertDescription>
              Review and correct any contact fields below before sending your configuration to the
              selected shop.
            </AlertDescription>
          </Alert>
        )}

        {expanded ? (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="enq-autofill-name" className="block text-sm font-medium">
                  Contact Name
                </label>
                <Input
                  id="enq-autofill-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="enq-autofill-phone" className="block text-sm font-medium">
                  WhatsApp / Phone Number
                </label>
                <Input
                  id="enq-autofill-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+919876543210"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="enq-autofill-email" className="block text-sm font-medium">
                  Email Address
                </label>
                <Input
                  id="enq-autofill-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <label htmlFor="enq-autofill-city" className="block text-sm font-medium">
                    City
                  </label>
                  <Input
                    id="enq-autofill-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="enq-autofill-pin" className="block text-sm font-medium">
                    PIN Code
                  </label>
                  <Input
                    id="enq-autofill-pin"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="PIN"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" variant="secondary" onClick={() => setReviewed(true)}>
                Confirm Contact Details
              </Button>
              {reviewed ? (
                <span className="text-xs font-medium text-success-fg">
                  Contact details confirmed for upcoming enquiry submission.
                </span>
              ) : null}
            </div>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
