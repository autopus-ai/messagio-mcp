import * as z from "zod/v4";

// Input schemas for the account inbox and the member's own support inquiries. Every object is
// closed and every primitive is bounded by what the SDK already validates, so an invented
// business value cannot enter. No idempotency key appears here: no route in either family
// declares one.
const noticeID = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/);
const cutoffToken = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^(?:[A-Za-z0-9][A-Za-z0-9_-]{0,127}|inb49_[A-Za-z0-9_-]{1,1018})$/);
const supportID = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);
const supportCursor = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^[a-zA-Z0-9_-]+$/);
const pageLimit = z.number().int().min(1).max(100);
const inquiryBody = z.string().min(1).max(10000);
const expectedVersion = z
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER);

export const noInput = z.strictObject({});
export const inboxListInput = z.strictObject({
  limit: pageLimit.optional(),
  cursor: noticeID.optional(),
});
export const inboxNoticeInput = z.strictObject({ notification_id: noticeID });
// The bulk read is anchored on the cutoff the cutoff read reports, and walks backwards with
// the anchor the previous answer returned. Neither anchor is invented by the tool.
export const inboxReadAllInput = z.strictObject({
  cutoff_notification_id: cutoffToken,
  before_notification_id: noticeID.optional(),
});
export const supportListInput = z.strictObject({
  limit: pageLimit.optional(),
  cursor: supportCursor.optional(),
  status: z.enum(["STANDBY", "IN_PROGRESS", "FINISHED"]).optional(),
});
export const supportInquiryInput = z.strictObject({ support_id: supportID });
// An attachment input is the object key a member-side upload target already issued, with the
// declared content type and the byte size of the uploaded object. No value is defaulted and no
// upload URL appears here: obtaining a target is not a tool.
const attachmentInput = z.strictObject({
  object_key: z
    .string()
    .min(1)
    .max(255)
    .regex(/^[!-~]+$/),
  content_type: z.enum(["image/jpeg", "image/png", "application/pdf"]),
  byte_size: z.number().int().min(1).max(10485760),
});
export const supportCreateInput = z.strictObject({
  body: inquiryBody,
  attachments: z.array(attachmentInput).max(5).optional(),
});
export const supportUpdateInput = z.strictObject({
  support_id: supportID,
  body: inquiryBody,
  expected_version: expectedVersion,
});
export const supportHistoryInput = z.strictObject({
  limit: pageLimit.optional(),
  cursor: supportCursor.optional(),
});
