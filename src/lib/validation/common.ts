import { z } from "zod";

export const uuidSchema = z.string().uuid("Expected a valid UUID.");

export const paginationSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strip();

export const whatsappPhoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[1-9]\d{9,14}$/, "Enter a valid phone number in international format.");

export const safeSearchQuerySchema = z
  .string()
  .trim()
  .max(120, "Search query is too long.")
  .transform((value) => value.replace(/[<>]/g, ""));
