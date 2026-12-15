import * as z from "zod/v4";
const visible = (maximum: number) =>
  z
    .string()
    .min(1)
    .max(maximum)
    .regex(/^[!-~]+$/);
export const suppressionListInput = z.strictObject({
  sender_id: visible(128).optional(),
  limit: z.number().int().min(1).max(100).optional(),
  cursor: visible(256).optional(),
});
