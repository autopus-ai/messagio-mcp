import * as z from "zod/v4";

const visible = (maximum: number) =>
  z.string().min(1).max(maximum).regex(/^[!-~]+$/);
const identifier = visible(128).refine(
  (value) => ![".", ".."].includes(value) && !/[\\/?#%]/.test(value),
  "Invalid identifier",
);
const e164 = z.string().regex(/^\+[1-9][0-9]{7,14}$/);
const page = {
  limit: z.number().int().min(1).max(100).optional(),
  cursor: visible(256).optional(),
};

export const createSenderInput = z.strictObject({ canonical_sender: e164 });
export const getSenderInput = z.strictObject({ sender_id: identifier });
export const listSenderHistoryInput = z.strictObject({
  sender_id: identifier,
  ...page,
});
export const createSuppressionInput = z.strictObject({
  sender_id: visible(128),
  recipient: e164,
});
export const releaseSuppressionInput = z.strictObject({
  suppression_id: identifier,
  expected_version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});
export const createQuoteInput = z.strictObject({
  input: z.strictObject({
    product_code: z.enum(["message.sms", "message.lms"]),
    quantity: z.number().int().min(1).max(1_000_000),
  }),
  idempotencyKey: visible(128),
});
