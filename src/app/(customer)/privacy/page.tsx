import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How BuildMyRig isolates customer contact details, protects commercial shop privacy, and governs WhatsApp enquiries.",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 py-4">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>Data Protection &amp; Isolation</span>
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground">
          BuildMyRig connects customers directly with approved computer shops while isolating
          private customer, commercial, and operational data strictly by role and authorization.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Customer Information &amp; Enquiry Scopes</CardTitle>
          <CardDescription>What is collected and who is authorized to view it.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm leading-relaxed text-secondary-foreground">
          <p>
            When you create a custom PC enquiry, your contact information and configuration snapshot
            are shared exclusively with the specific approved shop you selected. Other shops cannot
            view your enquiry, saved builds, or profile details.
          </p>
          <p>
            Public shop reviews mask customer full names (for example, showing first name plus last
            initial) and never publish personal email addresses, phone numbers, or street addresses.
          </p>
          <p>
            BuildMyRig does not cache private customer enquiries, saved builds, or user-specific API
            responses in shared public caches or Service Worker caches.
          </p>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" asChild>
          <Link href="/shops">Browse Approved Shops</Link>
        </Button>
        <Button variant="ghost" asChild>
          <Link href="/">Return Home</Link>
        </Button>
      </div>
    </div>
  );
}
