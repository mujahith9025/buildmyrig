import { EnquiryAutofillPanel } from "@/components/customer/enquiry-autofill-panel";
import { MyEnquiriesClient } from "@/components/customer/my-enquiries-client";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { queryCustomerEnquiries } from "@/services/enquiry.service";
import { getCustomerEnquiryAutofill } from "@/services/profile.service";

export const dynamic = "force-dynamic";

export default async function MyEnquiriesPage() {
  const context = await requirePageAccess(["CUSTOMER"], { loginPath: "/login" });

  const [initialResult, autofill] = await Promise.all([
    queryCustomerEnquiries(context, { page: 1, pageSize: 12 }).catch(() => ({
      items: [],
      shops: [],
      pagination: { page: 1, pageSize: 12, totalCount: 0, totalPages: 1 },
    })),
    getCustomerEnquiryAutofill(context.userId).catch(() => null),
  ]);

  return (
    <div className="space-y-8">
      <MyEnquiriesClient initialResult={initialResult} />
      <EnquiryAutofillPanel initialAutofill={autofill} />
    </div>
  );
}
