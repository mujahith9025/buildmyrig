import { ShopEnquiryInboxClient } from "@/components/shop/shop-enquiry-inbox-client";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { shopEnquiryFilterSchema } from "@/lib/validation/shop-enquiry";
import { listShopEnquiries } from "@/services/shop-enquiry.service";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ShopEnquiriesPage({ searchParams }: PageProps) {
  const [context, rawSearch] = await Promise.all([
    requirePageAccess(["SHOP_OWNER"], { loginPath: "/shop/login", requireApprovedShop: true }),
    searchParams,
  ]);

  const flatParams: Record<string, string> = {};
  for (const [key, val] of Object.entries(rawSearch)) {
    if (typeof val === "string") flatParams[key] = val;
  }

  const parsedFilter = shopEnquiryFilterSchema.safeParse(flatParams);
  const filter = parsedFilter.success ? parsedFilter.data : shopEnquiryFilterSchema.parse({});

  const initialData = await listShopEnquiries(context, filter).catch(() => ({
    shopId: context.shopId ?? "",
    memberRole: context.shopMemberRole ?? "OWNER",
    metrics: {
      totalEnquiries: 0,
      newCount: 0,
      whatsappInitiatedCount: 0,
      contactedCount: 0,
      underDiscussionCount: 0,
      quotationSharedCount: 0,
      confirmedCount: 0,
      completedCount: 0,
      cancelledCount: 0,
      pendingFollowUpsCount: 0,
    },
    items: [],
    pagination: { page: 1, pageSize: 12, totalCount: 0, totalPages: 1 },
  }));

  return <ShopEnquiryInboxClient initialData={initialData} initialFilter={filter} />;
}
