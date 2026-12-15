import * as z from "zod/v4";

// Input schemas for the head-119 local CRM write tools, the same inputs as the remote MCP's
// create_segment, update_segment, create_tag and tag_profiles (contract.md §5), restating
// contracts/v1/crm.schema.json (CRM02, CRM09, CRM11) and crm-plus.schema.json (CRM55).
const idempotencyKey = z.string().min(1).max(128).regex(/^[!-~]+$/);
const version = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
// A name is member-written: 1 to 64 characters, counted as code points like the server.
const name = z.string().refine((value) => [...value].length >= 1 && [...value].length <= 64, "1 to 64 characters");
// The condition is the server's segment AST; this bound only keeps it within the 4 KiB stored.
const condition = z
  .record(z.string(), z.unknown())
  .refine((value) => Object.keys(value).length <= 16, "At most 16 members")
  .refine((value) => new TextEncoder().encode(JSON.stringify(value)).length <= 4096, "At most 4096 bytes");

export const crmCreateSegmentInput = z.strictObject({ name, condition, idempotency_key: idempotencyKey });
export const crmUpdateSegmentInput = z
  .strictObject({
    segment_id: z.string().regex(/^seg_[0-9a-f]{32}$/),
    name: name.optional(),
    condition: condition.optional(),
    version,
  })
  .refine((value) => value.name !== undefined || value.condition !== undefined, "Change name or condition");
// CRM02 requires the colour, so the local tool does too.
export const crmCreateTagInput = z.strictObject({
  name,
  color: z.enum(["gray", "red", "orange", "yellow", "green", "blue", "purple", "pink"]),
  idempotency_key: idempotencyKey,
});
export const crmTagProfilesInput = z.strictObject({
  tag_id: z.string().regex(/^tag_[0-9a-f]{32}$/),
  action: z.enum(["add", "remove"]),
  profile_ids: z
    .array(z.string().regex(/^prf_[0-9a-f]{32}$/))
    .min(1)
    .max(1000),
});
