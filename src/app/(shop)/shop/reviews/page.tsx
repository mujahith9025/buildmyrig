import { ShopReviewsClient } from "@/components/shop/shop-reviews-client";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { hasShopPermission } from "@/lib/auth/permissions";
import { listShopReviewsForOwner } from "@/services/review.service";

export const dynamic = "force-dynamic";

export default async function ShopReviewsPage() {
  const context = await requirePageAccess(["SHOP_OWNER"], {
    loginPath: "/shop/login",
    requireApprovedShop: true,
  });

  const initialData = await listShopReviewsForOwner(context, { page: 1, pageSize: 12 }).catch(
    () => ({
      summary: {
        averageRating: null,
        publishedReviewCount: 0,
        distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
        categoryAverages: {
          communication: null,
          availability: null,
          service: null,
          enquiryHandling: null,
        },
      },
      analytics: {
        responseRatePercent: 0,
        averageResponseHours: null,
        respondedCount: 0,
        pendingResponseCount: 0,
        openFlagsCount: 0,
      },
      reviews: [],
      pagination: { page: 1, pageSize: 12, totalCount: 0, totalPages: 1 },
    }),
  );

  return (
    <ShopReviewsClient
      initialData={initialData}
      canRespond={hasShopPermission(context.shopMemberRole, "SHOP_REVIEW_RESPOND")}
      canFlag={hasShopPermission(context.shopMemberRole, "SHOP_REVIEW_FLAG")}
    />
  );
}
