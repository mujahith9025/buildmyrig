import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { assertRoleAccess } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { assertNoCommercialFields } from "@/lib/validation/catalogue";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import type { WhatsAppActionRequestInput } from "@/lib/validation/whatsapp";
import {
  buildWhatsAppClickToChatUrl,
  generateEnquiryWhatsAppMessage,
  validateAndNormalizeShopWhatsApp,
} from "@/lib/whatsapp/message-builder";
import {
  getCustomerEnquiryDetail,
  type CustomerEnquiryDetailDto,
} from "@/services/enquiry.service";
import type { Database } from "@/types/database.types";

export interface WhatsAppServiceDeps {
  supabase?: SupabaseClient<Database> | null;
}

export interface EnquiryWhatsAppHandoffDto {
  available: boolean;
  unavailableReason: "SHOP_SUSPENDED_OR_UNAVAILABLE" | "MISSING_OR_INVALID_WHATSAPP" | null;
  unavailableMessage: string | null;
  clickToChatUrl: string | null;
  previewMessage: string;
  isCompact: boolean;
  charCount: number;
  encodedLength: number;
  shopPublicContact: {
    shopName: string;
    contactPhone: string;
    contactEmail: string;
    whatsappDisplay: string | null;
  };
  tracking: {
    status: CustomerEnquiryDetailDto["status"];
    whatsappUrlGeneratedAt: string | null;
    whatsappOpenedAt: string | null;
    whatsappOpenCount: number;
    customerConfirmedSentAt: string | null;
  };
  deliveryDisclaimer: string;
}

export interface WhatsAppActionResultDto {
  handoff: EnquiryWhatsAppHandoffDto;
  enquiry: CustomerEnquiryDetailDto;
  recordedEvent: WhatsAppActionRequestInput["event"];
}

async function resolveDb(deps?: WhatsAppServiceDeps): Promise<SupabaseClient<Database>> {
  const client = deps?.supabase ?? (await getSupabaseServerClient());
  if (!client) {
    throw new AppError(
      "SUPABASE_NOT_CONFIGURED",
      "Supabase environment variables must be configured for WhatsApp handoff.",
      503,
    );
  }
  return client;
}

async function resolveShopWhatsAppState(supabase: SupabaseClient<Database>, shopId: string) {
  const { data: shopRow } = await supabase
    .from("shops")
    .select(
      "id, name, contact_phone, contact_email, whatsapp_number, whatsapp_greeting, approval_status, is_active, deleted_at",
    )
    .eq("id", shopId)
    .maybeSingle();

  const isShopActive = Boolean(
    shopRow &&
    shopRow.approval_status === "APPROVED" &&
    shopRow.is_active &&
    shopRow.deleted_at === null,
  );

  const normalizedPhone = validateAndNormalizeShopWhatsApp(shopRow?.whatsapp_number);

  return {
    shopRow,
    isShopActive,
    normalizedPhone,
  };
}

export async function getEnquiryWhatsAppHandoff(
  context: AuthenticatedContext,
  enquiryIdOrNo: string,
  deps?: WhatsAppServiceDeps,
): Promise<EnquiryWhatsAppHandoffDto> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const supabase = await resolveDb(deps);

  const detail = await getCustomerEnquiryDetail(context, enquiryIdOrNo, { supabase });
  const { shopRow, isShopActive, normalizedPhone } = await resolveShopWhatsAppState(
    supabase,
    detail.shop.id,
  );

  const generated = generateEnquiryWhatsAppMessage(detail, shopRow?.whatsapp_greeting);
  assertNoCommercialFields(generated);

  const contactPhone = shopRow?.contact_phone ?? detail.shopPublicDetails.contactPhone;
  const contactEmail = shopRow?.contact_email ?? "";

  if (!isShopActive) {
    return assertCustomerPricePrivacy<EnquiryWhatsAppHandoffDto>({
      available: false,
      unavailableReason: "SHOP_SUSPENDED_OR_UNAVAILABLE",
      unavailableMessage:
        "This shop is currently suspended or inactive on BuildMyRig. WhatsApp handoff is disabled; preserve your enquiry reference ID for your records.",
      clickToChatUrl: null,
      previewMessage: generated.message,
      isCompact: generated.isCompact,
      charCount: generated.charCount,
      encodedLength: generated.encodedLength,
      shopPublicContact: {
        shopName: detail.shopPublicDetails.name,
        contactPhone,
        contactEmail,
        whatsappDisplay: null,
      },
      tracking: {
        status: detail.status,
        whatsappUrlGeneratedAt: detail.whatsappUrlGeneratedAt,
        whatsappOpenedAt: detail.whatsappOpenedAt,
        whatsappOpenCount: detail.whatsappOpenCount,
        customerConfirmedSentAt: detail.customerConfirmedSentAt,
      },
      deliveryDisclaimer:
        "Opening WhatsApp does NOT confirm delivery, receipt, or shop confirmation. Only you control sending the message.",
    });
  }

  if (!normalizedPhone.valid || !normalizedPhone.waDigits || !normalizedPhone.e164) {
    return assertCustomerPricePrivacy<EnquiryWhatsAppHandoffDto>({
      available: false,
      unavailableReason: "MISSING_OR_INVALID_WHATSAPP",
      unavailableMessage:
        normalizedPhone.reason ??
        "This shop has not published a valid international WhatsApp number. Please copy your enquiry message and reach them using their public phone or email below.",
      clickToChatUrl: null,
      previewMessage: generated.message,
      isCompact: generated.isCompact,
      charCount: generated.charCount,
      encodedLength: generated.encodedLength,
      shopPublicContact: {
        shopName: detail.shopPublicDetails.name,
        contactPhone,
        contactEmail,
        whatsappDisplay: null,
      },
      tracking: {
        status: detail.status,
        whatsappUrlGeneratedAt: detail.whatsappUrlGeneratedAt,
        whatsappOpenedAt: detail.whatsappOpenedAt,
        whatsappOpenCount: detail.whatsappOpenCount,
        customerConfirmedSentAt: detail.customerConfirmedSentAt,
      },
      deliveryDisclaimer:
        "Opening WhatsApp does NOT confirm delivery, receipt, or shop confirmation. Only you control sending the message.",
    });
  }

  const clickToChatUrl = buildWhatsAppClickToChatUrl(normalizedPhone.waDigits, generated.message);

  return assertCustomerPricePrivacy<EnquiryWhatsAppHandoffDto>({
    available: true,
    unavailableReason: null,
    unavailableMessage: null,
    clickToChatUrl,
    previewMessage: generated.message,
    isCompact: generated.isCompact,
    charCount: generated.charCount,
    encodedLength: generated.encodedLength,
    shopPublicContact: {
      shopName: detail.shopPublicDetails.name,
      contactPhone,
      contactEmail,
      whatsappDisplay: normalizedPhone.e164,
    },
    tracking: {
      status: detail.status,
      whatsappUrlGeneratedAt: detail.whatsappUrlGeneratedAt,
      whatsappOpenedAt: detail.whatsappOpenedAt,
      whatsappOpenCount: detail.whatsappOpenCount,
      customerConfirmedSentAt: detail.customerConfirmedSentAt,
    },
    deliveryDisclaimer:
      "You must review and press Send inside WhatsApp. Opening the WhatsApp link never proves message delivery or shop acknowledgement.",
  });
}

export async function recordEnquiryWhatsAppEvent(
  context: AuthenticatedContext,
  enquiryIdOrNo: string,
  input: WhatsAppActionRequestInput,
  deps?: WhatsAppServiceDeps,
): Promise<WhatsAppActionResultDto> {
  assertRoleAccess(context, ["CUSTOMER"]);
  assertNoCommercialFields(input);

  const supabase = await resolveDb(deps);
  const current = await getCustomerEnquiryDetail(context, enquiryIdOrNo, { supabase });
  const { isShopActive, normalizedPhone } = await resolveShopWhatsAppState(
    supabase,
    current.shop.id,
  );

  if (!isShopActive) {
    throw new AppError(
      "CONFLICT",
      "Selected shop is currently suspended or inactive; WhatsApp handoff cannot be initiated.",
      409,
    );
  }

  if (
    (input.event === "LINK_GENERATED" || input.event === "CLICKED_OPEN") &&
    !normalizedPhone.valid
  ) {
    throw new AppError(
      "VALIDATION_ERROR",
      normalizedPhone.reason ??
        "Shop has no valid registered WhatsApp number. Copy your message and use alternative contact info.",
      400,
    );
  }

  const now = new Date().toISOString();

  if (input.event === "LINK_GENERATED") {
    await Promise.all([
      supabase
        .from("enquiries")
        .update({
          whatsapp_url_generated_at: current.whatsappUrlGeneratedAt ?? now,
        })
        .eq("id", current.id)
        .eq("customer_id", context.userId),
      supabase.from("enquiry_activities").insert({
        enquiry_id: current.id,
        activity_type: "WHATSAPP_LINK_GENERATED",
        actor_user_id: context.userId,
        actor_role: "CUSTOMER",
        description: "Generated WhatsApp Click-to-Chat URL from persisted enquiry snapshot.",
        metadata: { enquiryNo: current.enquiryNo, verifiedDelivery: false },
      }),
    ]);
  } else if (input.event === "CLICKED_OPEN") {
    const nextOpenCount = (current.whatsappOpenCount ?? 0) + 1;
    const shouldTransitionToInitiated = current.status === "NEW";

    const updatePayload: Partial<Database["public"]["Tables"]["enquiries"]["Row"]> = {
      whatsapp_url_generated_at: current.whatsappUrlGeneratedAt ?? now,
      whatsapp_opened_at: current.whatsappOpenedAt ?? now,
      whatsapp_open_count: nextOpenCount,
      ...(shouldTransitionToInitiated ? { status: "WHATSAPP_INITIATED" } : {}),
    };

    const ops: Array<PromiseLike<unknown>> = [
      supabase
        .from("enquiries")
        .update(updatePayload)
        .eq("id", current.id)
        .eq("customer_id", context.userId)
        .then(),
      supabase
        .from("enquiry_activities")
        .insert({
          enquiry_id: current.id,
          activity_type: "WHATSAPP_OPEN_INITIATED",
          actor_user_id: context.userId,
          actor_role: "CUSTOMER",
          description:
            "Customer clicked Continue to WhatsApp (browser handoff initiated; delivery not verified).",
          metadata: {
            openCount: nextOpenCount,
            verifiedDelivery: false,
            previousStatus: current.status,
          },
        })
        .then(),
    ];

    if (shouldTransitionToInitiated) {
      ops.push(
        supabase
          .from("enquiry_status_history")
          .insert({
            enquiry_id: current.id,
            from_status: "NEW",
            to_status: "WHATSAPP_INITIATED",
            changed_by_user_id: context.userId,
            change_reason:
              "Customer opened WhatsApp Click-to-Chat link (delivery/contact unverified).",
          })
          .then(),
      );
    }

    await Promise.all(ops);

    try {
      await supabase.from("audit_logs").insert({
        actor_user_id: context.userId,
        actor_role: "CUSTOMER",
        action: "WHATSAPP_OPEN_INITIATED",
        entity_type: "enquiries",
        entity_id: current.id,
        after_state: {
          enquiryNo: current.enquiryNo,
          status: shouldTransitionToInitiated ? "WHATSAPP_INITIATED" : current.status,
          openCount: nextOpenCount,
        },
      });
    } catch {
      // Optional in lightweight test doubles
    }
  } else if (input.event === "CUSTOMER_REPORTED_SENT") {
    // Strictly logged as self-reported without advancing enquiry to CONTACTED/SENT/DELIVERED
    await Promise.all([
      supabase
        .from("enquiries")
        .update({
          customer_confirmed_sent_at: now,
        })
        .eq("id", current.id)
        .eq("customer_id", context.userId),
      supabase.from("enquiry_activities").insert({
        enquiry_id: current.id,
        activity_type: "WHATSAPP_CUSTOMER_REPORTED_SENT",
        actor_user_id: context.userId,
        actor_role: "CUSTOMER",
        description:
          "Customer reported sending the WhatsApp message manually (self-reported; shop confirmation pending).",
        metadata: { verifiedDelivery: false, source: "CUSTOMER_SELF_REPORT" },
      }),
    ]);
  }

  const [handoff, refreshedEnquiry] = await Promise.all([
    getEnquiryWhatsAppHandoff(context, current.id, { supabase }),
    getCustomerEnquiryDetail(context, current.id, { supabase }),
  ]);

  return assertCustomerPricePrivacy<WhatsAppActionResultDto>({
    handoff,
    enquiry: refreshedEnquiry,
    recordedEvent: input.event,
  });
}
