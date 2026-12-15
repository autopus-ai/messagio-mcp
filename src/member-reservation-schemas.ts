import * as z from "zod/v4";

// Input models for the member reservation families (reservations, split groups, repeat plans).
// Every bound restates the contract's own bound so an obviously invalid request is refused
// before it reaches the network. No page size, window, state filter, schedule or version is
// defaulted here: an omitted optional stays omitted.

const identifier = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);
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
const instant = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/);
const limit = z.number().int().min(1).max(100);
const requestedType = z.enum(["SMS", "LMS", "AUTO"]);
const classification = z.enum(["TRANSACTIONAL", "ADVERTISEMENT"]);
const reservationState = z.enum([
  "WAITING",
  "DISPATCHING",
  "COMPLETED",
  "CANCELLED",
  "FAILED",
  "PARTIAL",
]);
// The batch and round ordinals are path segments bounded by the contract at 52.
const ordinal = z.number().int().min(1).max(52);
const body = z.string().min(1).max(65536);
const title = z.string().max(65536);
const variables = z.record(
  z.string().min(1).max(32),
  z.string().max(512),
);
// The reservation route declares a free-form recipient string, so only its length is bounded
// here; the split route declares E.164 and is bounded to that shape.
const reservationRecipient = z.strictObject({
  recipient: z.string().min(1).max(32),
  variables: variables.optional(),
});
const splitRecipient = z.strictObject({
  recipient: z
    .string()
    .regex(/^\+[1-9][0-9]{7,14}$/),
  variables: variables.optional(),
});

export const listReservationsInput = z.strictObject({
  limit: limit.optional(),
  cursor: cursor.optional(),
  state: reservationState.optional(),
});
export const getReservationInput = z.strictObject({
  reservation_id: identifier,
  item_limit: limit.optional(),
  item_cursor: cursor.optional(),
});
// Exactly one target form is legal: an inline recipient list or an audience snapshot. The
// route decides which, so neither is supplied on the caller's behalf.
export const createReservationInput = z.strictObject({
  sender_id: identifier,
  requested_type: requestedType,
  classification,
  title: title.optional(),
  body,
  scheduled_at: instant,
  recipients: z.array(reservationRecipient).min(1).max(1000).optional(),
  audience_snapshot_id: identifier.optional(),
  idempotencyKey,
});
export const cancelReservationInput = z.strictObject({
  reservation_id: identifier,
  expected_version: expectedVersion,
  idempotencyKey,
});
export const dispatchReservationNowInput = z.strictObject({
  reservation_id: identifier,
  expected_version: expectedVersion,
  idempotencyKey,
});
export const rescheduleReservationInput = z.strictObject({
  reservation_id: identifier,
  expected_version: expectedVersion,
  scheduled_at: instant,
  idempotencyKey,
});

export const listReservationSplitGroupsInput = z.strictObject({
  limit: limit.optional(),
  cursor: cursor.optional(),
});
export const getReservationSplitGroupInput = z.strictObject({
  group_id: identifier,
});
// mode is a contract constant rather than a caller-chosen value, so it is not an input.
export const createReservationSplitGroupInput = z.strictObject({
  sender_id: identifier,
  requested_type: requestedType,
  classification,
  title: title.optional(),
  body,
  recipients: z.array(splitRecipient).min(1).max(1000),
  batch_size: z.number().int().min(1).max(1000),
  interval_minutes: z.number().int().min(0).max(1440),
  first_at: instant,
  idempotencyKey,
});
export const cancelReservationSplitGroupInput = z.strictObject({
  group_id: identifier,
  expected_version: expectedVersion,
  idempotencyKey,
});
export const cancelReservationSplitBatchInput = z.strictObject({
  group_id: identifier,
  ordinal,
  expected_version: expectedVersion,
  idempotencyKey,
});

export const listReservationRepeatPlansInput = z.strictObject({
  limit: limit.optional(),
  cursor: cursor.optional(),
});
export const getReservationRepeatPlanInput = z.strictObject({
  plan_id: identifier,
});
export const createReservationRepeatPlanInput = z.strictObject({
  origin_reservation_id: identifier,
  unit: z.enum(["DAY", "WEEK", "MONTH"]),
  interval: z.number().int().min(1).max(52),
  count: z.number().int().min(1).max(52),
  deny_night: z.boolean().optional(),
  first_at: instant,
  idempotencyKey,
});
export const cancelReservationRepeatPlanInput = z.strictObject({
  plan_id: identifier,
  expected_version: expectedVersion,
  idempotencyKey,
});
export const cancelReservationRepeatRoundInput = z.strictObject({
  plan_id: identifier,
  ordinal,
  expected_version: expectedVersion,
  idempotencyKey,
});
