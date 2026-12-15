import * as z from "zod/v4";

// Input schemas for the reservation dashboard, the Kakao profile reads, the Alimtalk and 네이버
// 톡톡 histories and the workspace sender directory. Every object is closed and every primitive is bounded by
// what the SDK already validates, so an invented business value cannot enter.
const identifier = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);
const senderID = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/);
const opaqueCursor = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[!-~]+$/);
const visibleID = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[!-~]+$/);
const pageLimit = z.number().int().min(1).max(100);
// Canonical UTC with at most microsecond precision, exactly as the history route declares its
// window. The window is always the caller's: no default range is offered here.
const instant = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{0,5}[1-9])?Z$/);
const expectedVersion = z
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER);

export const noInput = z.strictObject({});
export const profileListInput = z.strictObject({
  limit: pageLimit.optional(),
  after_id: identifier.optional(),
});
export const profileInput = z.strictObject({ profile_id: identifier });
export const alimtalkListInput = z.strictObject({
  from: instant,
  to: instant,
  status: z
    .enum([
      "accepted",
      "dispatching",
      "provider_accepted",
      "sent",
      "delivered",
      "failed",
      "delivery_unknown",
    ])
    .optional(),
  limit: pageLimit.optional(),
  after_id: visibleID.optional(),
});
// The 네이버 톡톡 history declares the same window, states and page as the Alimtalk history.
export const navertalkListInput = alimtalkListInput;
export const senderListInput = z.strictObject({
  limit: pageLimit.optional(),
  cursor: opaqueCursor.optional(),
  // Accepted only by a workspace with the retirement capability; the server refuses it
  // elsewhere, so it is sent only when the caller states it.
  lifecycle: z.enum(["active", "retired"]).optional(),
});
export const senderInput = z.strictObject({ sender_id: senderID });
export const senderHistoryInput = z.strictObject({
  sender_id: senderID,
  limit: pageLimit.optional(),
  cursor: opaqueCursor.optional(),
});
export const senderLifecycleInput = z.strictObject({
  sender_id: senderID,
  expected_version: expectedVersion,
});
