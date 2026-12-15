import * as z from "zod/v4";

// Input schemas for the head-108 CRM read tools, restating contracts/v1/crm.schema.json. Every
// field is optional only where the route itself leaves it to the server's documented default.
export const crmEmptyInput = z.strictObject({});

// The condition is the server's segment AST: ids, enums, dates and numbers only. The server
// validates the tree and answers crm_segment_invalid; this bound only keeps the body within
// the 4 KiB the server evaluates.
export const crmCountSegmentInput = z.strictObject({
  condition: z
    .record(z.string(), z.unknown())
    .refine((value) => Object.keys(value).length <= 16, "At most 16 members")
    .refine(
      (value) => new TextEncoder().encode(JSON.stringify(value)).length <= 4096,
      "At most 4096 bytes",
    ),
});

export const crmListEventsInput = z.strictObject({
  limit: z.number().int().min(1).max(200).optional(),
  name_id: z.number().int().min(1).max(500).optional(),
  source: z.enum(["server", "browser", "ios", "android", "commerce", "form", "automation"]).optional(),
  profile_id: z
    .string()
    .regex(/^prf_[0-9a-f]{32}$/)
    .optional(),
});

export const crmProfileInput = z.strictObject({
  profile_id: z.string().regex(/^prf_[0-9a-f]{32}$/),
});
