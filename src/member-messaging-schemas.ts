import * as z from "zod/v4";

// Input models for the member messaging families (immediate message groups, saved texts).
// Every bound restates the contract's own bound. No page size, window, state filter or version
// is defaulted here: an omitted optional stays omitted.

const identifier = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);
const cursor = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[a-zA-Z0-9_-]+$/);
const idempotencyKey = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[!-~]+$/);
const expectedVersion = z
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER);
const instant = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,5}[1-9])?Z$/);
const limit = z.number().int().min(1).max(100);
const requestedType = z.enum(["SMS", "LMS", "AUTO"]);
const classification = z.enum(["TRANSACTIONAL", "ADVERTISEMENT"]);
const body = z.string().min(1).max(65536);
const title = z.string().max(65536);
const recipient = z.strictObject({
  recipient: z
    .string()
    .regex(/^\+[1-9][0-9]{7,14}$/),
  variables: z
    .record(z.string().min(1).max(32), z.string().max(512))
    .optional(),
});

// The window is a declared pair: both bounds or neither, and never a client-chosen one.
export const listMessageGroupsInput = z.strictObject({
  limit: limit.optional(),
  cursor: cursor.optional(),
  state: z
    .enum([
      "WAITING",
      "DISPATCHING",
      "COMPLETED",
      "CANCELLED",
      "FAILED",
      "PARTIAL",
    ])
    .optional(),
  from: instant.optional(),
  until: instant.optional(),
});
export const getMessageGroupInput = z.strictObject({
  reservation_id: identifier,
  item_limit: limit.optional(),
  item_cursor: cursor.optional(),
});
export const getMessageGroupResendSourceInput = z.strictObject({
  source_group_id: identifier,
});
export const listMessageGroupFailedRecipientsInput = z.strictObject({
  reservation_id: identifier,
  limit: limit.optional(),
  cursor: cursor.optional(),
});
export const getMessageGroupContextInput = z.strictObject({
  message_id: identifier,
});
// mode is a contract constant rather than a caller-chosen value, so it is not an input.
export const createMessageGroupInput = z.strictObject({
  sender_id: identifier,
  requested_type: requestedType,
  classification,
  title: title.optional(),
  body,
  recipients: z.array(recipient).min(1).max(1000),
  idempotencyKey,
});
// The resend scope is the caller's: every recipient, only the failures, or an explicit ordinal
// set. Nothing is chosen on the caller's behalf, so no scope is defaulted.
export const resendMessageGroupInput = z.strictObject({
  source_group_id: identifier,
  source_version: expectedVersion,
  selection: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.enum(["ALL", "FAILED"]) }),
    z.strictObject({
      kind: z.literal("ORDINALS"),
      ordinals: z.array(z.number().int().min(1).max(1000)).min(1).max(1000),
    }),
  ]),
  sender_id: identifier,
  requested_type: requestedType,
  classification,
  title: title.optional(),
  body,
  idempotencyKey,
});

const savedTextType = z.enum(["SMS", "LMS", "MMS", "AUTO"]);
const savedTextName = z.string().min(1).max(64);
const savedTextContent = z.string().min(1).max(2000);
const media = z.array(identifier).max(1);

export const listSavedTextsInput = z.strictObject({
  limit: limit.optional(),
  cursor: cursor.optional(),
});
export const getSavedTextInput = z.strictObject({
  saved_text_id: identifier,
});
export const createSavedTextInput = z.strictObject({
  name: savedTextName,
  requested_type: savedTextType,
  content: savedTextContent,
  media: media.optional(),
  idempotencyKey,
});
// Update is a partial change guarded by compare-and-set: the expected version is the caller's,
// and a patch that changes nothing is refused rather than silently accepted.
export const updateSavedTextInput = z.strictObject({
  saved_text_id: identifier,
  expected_version: expectedVersion,
  name: savedTextName.optional(),
  requested_type: savedTextType.optional(),
  content: savedTextContent.optional(),
  media: media.optional(),
  idempotencyKey,
});
export const deleteSavedTextInput = z.strictObject({
  saved_text_id: identifier,
  expected_version: expectedVersion,
  idempotencyKey,
});
