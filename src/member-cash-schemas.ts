import * as z from "zod/v4";

// Input schemas for the two member cash-instrument reads. The account read declares no query
// at all, so its input is empty. The certificate read declares its name and its window, and
// none of the three is defaulted here: an omitted window is refused, never widened.
export const noInput = z.strictObject({});
export const refundConfirmationInput = z.strictObject({
  refund_name: z.string().min(1).max(60),
  from: z.string().min(20).max(30),
  to: z.string().min(20).max(30),
});
