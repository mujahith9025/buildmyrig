import { z } from "zod";
import { publicShopSlugSchema } from "@/lib/validation/shop";
import { uuidSchema } from "@/lib/validation/common";

export const SHOP_SELECTION_COOKIE = "bmr_selected_shop";
export const SHOP_SELECTION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

const persistedDraftItemSchema = z.object({
  componentId: uuidSchema,
  quantity: z.number().int().min(1).max(24).default(1),
});

const persistedShopSelectionSchema = z.object({
  shopId: uuidSchema,
  shopSlug: publicShopSlugSchema,
  draftComponentIds: z.array(uuidSchema).max(40).default([]),
  draftItems: z.array(persistedDraftItemSchema).max(40).optional(),
  buildId: uuidSchema.nullable().optional(),
  buildName: z.string().max(140).optional(),
  purpose: z.string().max(64).nullable().optional(),
  purposeNotes: z.string().max(400).nullable().optional(),
  selectedAt: z.string(),
});

export type PersistedShopSelectionCookie = z.infer<typeof persistedShopSelectionSchema>;

export function serializeShopSelectionCookie(payload: PersistedShopSelectionCookie): string {
  return encodeURIComponent(JSON.stringify(payload));
}

export function parseShopSelectionCookie(
  rawCookie: string | null | undefined,
): PersistedShopSelectionCookie | null {
  if (!rawCookie || rawCookie.trim().length === 0) {
    return null;
  }

  try {
    const decoded = rawCookie.startsWith("%7B") ? decodeURIComponent(rawCookie) : rawCookie;
    const parsed = persistedShopSelectionSchema.safeParse(JSON.parse(decoded));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
