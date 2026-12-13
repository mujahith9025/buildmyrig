import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Platform terms governing BuildMyRig custom PC configuration enquiries, shop participation, and WhatsApp communication.",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 py-4">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
          <FileText className="h-4 w-4" aria-hidden="true" />
          <span>Platform Terms</span>
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Terms of Service</h1>
        <p className="text-sm text-muted-foreground">
          Terms governing custom PC hardware configuration, customer-to-shop enquiry submission, and
          community review conduct on BuildMyRig.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Configuration Enquiries &amp; Shop Quotations</CardTitle>
          <CardDescription>
            Specification-first architecture without automated checkout.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm leading-relaxed text-secondary-foreground">
          <p>
            BuildMyRig is a configuration and enquiry platform. Submitting a build saves an
            immutable configuration snapshot for your chosen approved shop and opens a prefilled
            WhatsApp Click-to-Chat draft that you manually review and send.
          </p>
          <p>
            Final pricing, stock confirmation, assembly timelines, and payment terms are discussed
            and agreed privately between you and the approved shop outside BuildMyRig.
          </p>
          <p>
            Customer reviews require an enquiry marked as completed and remain subject to Super
            Admin moderation against spam, phishing URLs, and abusive content.
          </p>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" asChild>
          <Link href="/builder">Open PC Builder</Link>
        </Button>
        <Button variant="ghost" asChild>
          <Link href="/">Return Home</Link>
        </Button>
      </div>
    </div>
  );
}
