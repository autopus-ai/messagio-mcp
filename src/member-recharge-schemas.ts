import * as z from "zod/v4";

// Input schemas for the member auto-recharge surface. The bounds are the adopted ones and
// nothing carries a default: an omitted value is a rejected call, never a minted one. There is
// deliberately no quiet window and no daily or monthly cap in the contract, so none is offered.
const idempotencyKey = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[!-~]+$/);

export const noInput = z.strictObject({});
export const autoRechargeReplaceInput = z.strictObject({
  // Only the runtime suspends, so a caller may write ON or OFF and nothing else.
  status: z.enum(["ON", "OFF"]),
  minimum_balance_krw: z.number().int().min(1000).max(5000000),
  charge_amount_krw: z.number().int().min(100000).max(5000000),
  expected_version: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  idempotencyKey,
});
