import * as z from "zod/v4";

export const walletEntriesInput = z.strictObject({
  cursor: z
    .string()
    .min(1)
    .max(512)
    // The ledger cursor is the signed envelope "<payload>.<signature>", both base64url.
    .regex(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/)
    .optional(),
  limit: z.number().int().min(1).max(100).optional(),
});
