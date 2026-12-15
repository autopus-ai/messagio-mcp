import * as z from "zod/v4";

// Input schemas for the member catalog family: the Kakao template trash, the RCS template
// catalog and command routes, and the automation routines and exclusions. Every object is
// closed, every primitive is bounded by what the SDK validates, and every declared enum is
// mirrored here instead of accepting a free string.
const identifier = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);
// The RCS routes declare their own id shapes: a brand is short, a path id is the shared
// alphabet, and a template or form id admits "." and ":".
const pathID = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/);
const brandID = z
  .string()
  .min(1)
  .max(13)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/);
const templateID = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/);
const providerID = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/);
const cursor = z
  .string()
  .min(1)
  .max(2048)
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
// The automation routine version is zero-based: an untouched routine is version 0.
const routineVersion = z
  .number()
  .int()
  .min(0)
  .max(Number.MAX_SAFE_INTEGER);
// No default offset or page size: an omitted window is the server's documented default.
const offset = z.number().int().min(0).max(2147483647).optional();
const rcsLimit = z.number().int().min(1).max(1000).optional();
const cardType = z.enum([
  "standalone",
  "standalone media top",
  "standalone horizontal",
  "carousel medium",
  "carousel small",
  "Highlighted Image n Title",
  "Highlighted Image",
  "Thumbnail",
  "SNS",
  "format",
  "formatBr",
]);
// The automation catalog is a closed enum in the SDK (automationFeatureKeys); it is mirrored
// here so an unknown key never reaches a framed path.
export const automationFeature = z.enum([
  "BLOCKLIST_REGISTERED",
  "CONSENT_REGISTERED",
  "CONSENT_REEXPIRE_2Y",
]);

export const noInput = z.strictObject({});
export const kakaoTrashInput = z.strictObject({
  profile_id: identifier,
  limit: z.number().int().min(1).max(100).optional(),
  cursor: z
    .string()
    .min(1)
    .max(2048)
    .regex(/^[^\u0000-\u001f\u007f]+$/)
    .optional(),
});
export const kakaoRestoreInput = z.strictObject({
  profile_id: identifier,
  template_id: identifier,
  expected_version: expectedVersion,
  idempotencyKey,
});

const connection = { connection_id: identifier, brand: brandID };
export const rcsTemplateListInput = z.strictObject({
  ...connection,
  offset,
  limit: rcsLimit,
});
export const rcsTemplateInput = z.strictObject({
  ...connection,
  messagebase_id: templateID,
});
export const rcsCommonListInput = z.strictObject({
  ...connection,
  offset,
  limit: rcsLimit,
  product_code: z.enum(["sms", "lms", "mms", "chat", "tmplt"]).optional(),
  card_type: cardType.optional(),
});
export const rcsCommonInput = z.strictObject({
  ...connection,
  messagebase_id: providerID,
});
export const rcsFormListInput = z.strictObject({
  ...connection,
  offset,
  limit: rcsLimit,
  card_type: cardType.optional(),
  biz_condition: z.string().min(1).max(200).optional(),
  biz_category: z.string().min(1).max(200).optional(),
  biz_service: z
    .enum(["승인", "입금", "출금", "출고", "주문", "배송", "예약", "회원가입", "인증"])
    .optional(),
});
export const rcsFormInput = z.strictObject({
  ...connection,
  form_id: templateID,
});
// Only the two lifecycle commands are exposed. The create and update arms carry the
// provider-opaque template payload, which no closed tool input can describe.
export const rcsOperationSubmitInput = z.strictObject({
  ...connection,
  operation: z.enum(["cancel", "delete"]),
  messagebase_id: templateID,
  idempotencyKey,
});
export const rcsOperationLookupInput = z.strictObject({
  ...connection,
  idempotencyKey,
});
export const rcsOperationInput = z.strictObject({
  ...connection,
  attempt_id: pathID,
});
export const rcsFileInput = z.strictObject({
  ...connection,
  file_id: pathID,
});

export const automationRoutineSetInput = z.strictObject({
  feature_key: automationFeature,
  enabled: z.boolean(),
  weekdays: z.number().int().min(1).max(127),
  send_hour: z.number().int().min(8).max(20),
  expected_version: routineVersion,
  sender_id: identifier.optional(),
  body: z.string().min(1).max(2000).optional(),
  idempotencyKey,
});
export const automationExclusionListInput = z.strictObject({
  limit: z.number().int().min(1).max(100).optional(),
  cursor: cursor.optional(),
});
// The recipient is the declared E.164 number: it is passed through exactly as given.
const recipient = z.string().regex(/^\+[1-9][0-9]{7,14}$/);
export const automationExclusionCreateInput = z.strictObject({
  recipient,
  idempotencyKey,
});
export const automationExclusionLinkInput = z.strictObject({
  recipient,
  idempotencyKey,
});
export const automationExclusionReleaseInput = z.strictObject({
  exclusion_id: identifier,
  expected_version: expectedVersion,
  idempotencyKey,
});
export const automationPreviewInput = z.strictObject({
  feature_key: automationFeature,
});
