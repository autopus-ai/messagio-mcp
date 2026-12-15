import * as z from "zod/v4";

export const mediaCreateInput = z.strictObject({
  jpeg_base64: z
    .string()
    .min(4)
    .max(266668)
    .refine((value) => {
      // Bound allocation before decoding; Buffer alone accepts noncanonical input.
      if (
        value.length > 266668 ||
        !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
          value,
        )
      )
        return false;
      const bytes = Buffer.from(value, "base64");
      return (
        bytes.length >= 1 &&
        bytes.length <= 200000 &&
        bytes.toString("base64") === value
      );
    }, "Invalid canonical media bytes"),
  idempotencyKey: z
    .string()
    .min(1)
    .max(128)
    .regex(/^[!-~]+$/),
});
export const mediaGetInput = z.strictObject({
  asset_id: z
    .string()
    .min(1)
    .max(128)
    .regex(/^[!-~]+$/)
    .refine(
      (value) => ![".", ".."].includes(value) && !/[\\/?#%]/.test(value),
      "Invalid asset ID",
    ),
});
