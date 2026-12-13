import { notFound } from "next/navigation";
import { CustomerEnquiryReviewCard } from "@/components/customer/customer-enquiry-review-card";
import { EnquiryDetailClient } from "@/components/customer/enquiry-detail-client";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { uuidSchema } from "@/lib/validation/common";
import { ENQUIRY_REFERENCE_REGEX } from "@/lib/validation/enquiry";
import { getCustomerEnquiryDetail } from "@/services/enquiry.service";
import { getCustomerReviewEligibilityForEnquiry } from "@/services/review.service";
import { getEnquiryWhatsAppHandoff } from "@/services/whatsapp.service";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ submitted?: string }>;
}

export default async function CustomerEnquiryDetailPage({ params, searchParams }: PageProps) {
  const [{ id }, query, context] = await Promise.all([
    params,
    searchParams,
    requirePageAccess(["CUSTOMER"], { loginPath: "/login" }),
  ]);

  const validUuid = uuidSchema.safeParse(id).success;
  const validRef = ENQUIRY_REFERENCE_REGEX.test(id.trim().toUpperCase());
  if (!validUuid && !validRef) {
    notFound();
  }

  let enquiry = null;
  let initialHandoff = null;
  try {
    [enquiry, initialHandoff] = await Promise.all([
      getCustomerEnquiryDetail(context, id),
      getEnquiryWhatsAppHandoff(context, id),
    ]);
  } catch {
    enquiry = null;
    initialHandoff = null;
  }

  if (!enquiry || !initialHandoff) {
    notFound();
  }

  const reviewEligibility = await getCustomerReviewEligibilityForEnquiry(context, enquiry.id).catch(
    () => null,
  );

  return (
    <div className="space-y-6">
      <EnquiryDetailClient
        enquiry={enquiry}
        initialHandoff={initialHandoff}
        justSubmitted={query.submitted === "1" || query.submitted === "true"}
      />
      {reviewEligibility ? (
        <CustomerEnquiryReviewCard enquiryId={enquiry.id} initialEligibility={reviewEligibility} />
      ) : null}
    </div>
  );
}
