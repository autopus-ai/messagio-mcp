import * as z from "zod/v4";

// Input schemas for the member half of the voucher surface. The code is accepted in the shape
// a human reads off a printed coupon - any case, with the spaces or hyphens they insert - and
// the SDK normalises and validates it before any request is issued. Nothing is defaulted and
// no phase is implied: the money phase is a separate tool with its own name.
export const noInput = z.strictObject({});
// Twelve alphanumerics after separators are removed. The bound is stated here so an obviously
// impossible code is refused before it reaches the SDK, which refuses it again by shape.
export const voucherCodeInput = z.strictObject({
  code: z
    .string()
    .min(1)
    .max(32)
    .regex(/^[A-Za-z0-9 -]+$/),
});
