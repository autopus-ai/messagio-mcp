import * as z from "zod/v4";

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

export const assignKakaoGroupInput = z.strictObject({
  profile_id: identifier,
  group_id: identifier,
  idempotencyKey,
});
export const releaseKakaoGroupInput = z.strictObject({
  profile_id: identifier,
  group_id: identifier,
  version: expectedVersion,
  idempotencyKey,
});
// No default limit is declared: an omitted limit is the server's documented page size, not a
// value this adapter invents.
export const listKakaoGroupAssignmentsInput = z.strictObject({
  profile_id: identifier,
  limit: z.number().int().min(1).max(100).optional(),
  after_group_id: identifier.optional(),
});
// Promote and delete are the same compare-and-set over the same stored instrument, whichever
// kind it is, so they take the same input rather than two descriptions of one thing.
export const promotePaymentMethodInput = z.strictObject({
  payment_method_id: identifier,
  expected_version: expectedVersion,
  idempotencyKey,
});
export const deletePaymentMethodInput = promotePaymentMethodInput;
export const supportHistoryInput = z.strictObject({
  limit: z.number().int().min(1).max(100).optional(),
  cursor: cursor.optional(),
});
