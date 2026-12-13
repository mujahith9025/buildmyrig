import { z } from "zod";
import { AppError } from "@/lib/api/errors";

export const WHATSAPP_TRACKING_EVENTS = [
  "LINK_GENERATED",
  "CLICKED_OPEN",
  "CUSTOMER_REPORTED_SENT",
] as const;

export type WhatsAppTrackingEvent = (typeof WHATSAPP_TRACKING_EVENTS)[number];

const RESTRICTED_WHATSAPP_SPOOF_KEYS = new Set([
  "whatsappNumber",
  "whatsapp_number",
  "clickToChatUrl",
  "click_to_chat_url",
  "messageText",
  "message_text",
  "status",
  "enquiryStatus",
  "verifiedDelivered",
  "deliveredAt",
  "readAt",
]);

export function assertNoClientWhatsAppSpoofFields(payload: unknown): void {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return;
  }
  for (const key of Object.keys(payload as Record<string, unknown>)) {
    if (RESTRICTED_WHATSAPP_SPOOF_KEYS.has(key)) {
      throw new AppError(
        "FORBIDDEN",
        `Protected WhatsApp field '${key}' cannot be supplied by the browser.`,
        403,
      );
    }
  }
}

export const whatsappActionRequestSchema = z
  .object({
    event: z.enum(WHATSAPP_TRACKING_EVENTS).default("CLICKED_OPEN"),
  })
  .strip();

export type WhatsAppActionRequestInput = z.infer<typeof whatsappActionRequestSchema>;
