import { notFound } from "next/navigation";
import { ShopEnquiryDetailClient } from "@/components/shop/shop-enquiry-detail-client";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { uuidSchema } from "@/lib/validation/common";
import { ENQUIRY_REFERENCE_REGEX } from "@/lib/validation/enquiry";
import { getShopEnquiryDetail } from "@/services/shop-enquiry.service";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ShopEnquiryDetailPage({ params }: PageProps) {
  const [{ id }, context] = await Promise.all([
    params,
    requirePageAccess(["SHOP_OWNER"], { loginPath: "/shop/login", requireApprovedShop: true }),
  ]);

  const validUuid = uuidSchema.safeParse(id).success;
  const validRef = ENQUIRY_REFERENCE_REGEX.test(id.trim().toUpperCase());
  if (!validUuid && !validRef) {
    notFound();
  }

  let detail = null;
  try {
    detail = await getShopEnquiryDetail(context, id);
  } catch {
    detail = null;
  }

  if (!detail) {
    notFound();
  }

  return <ShopEnquiryDetailClient initialDetail={detail} />;
}
