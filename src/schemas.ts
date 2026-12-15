import * as z from "zod/v4";

const visible = (maximum: number) =>
  z
    .string()
    .min(1)
    .max(maximum)
    .regex(/^[!-~]+$/);
const text = (maximum: number, minimum = 0) =>
  z
    .string()
    .min(minimum)
    .max(maximum)
    .refine(
      (value) => value.isWellFormed() && Buffer.byteLength(value) <= maximum,
      "Invalid text length",
    );
const variables = z
  .record(z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,31}$/), text(512))
  .refine((value) => Object.keys(value).length <= 16, "Too many variables");
export const maxGroupRecipients = 100;
// ADVERTISEMENT only; the server refuses them on a TRANSACTIONAL send.
const advertising = {
  ad_compose: z.enum(["auto", "manual"]).optional(),
  ad_sender_name: z
    .string()
    .min(1)
    .max(20)
    .refine((value) => Buffer.byteLength(value) <= 60, "Invalid sender name")
    .optional(),
  night_policy: z.enum(["defer", "refuse", "allow"]).optional(),
};
const advertisingOnly = (value: { classification: string } & Partial<Record<keyof typeof advertising, unknown>>) =>
  value.classification === "ADVERTISEMENT" ||
  (value.ad_compose === undefined && value.ad_sender_name === undefined && value.night_policy === undefined);
export const composition = z
  .strictObject({
    sender_id: text(128, 1),
    recipient: z.string().regex(/^\+[1-9][0-9]{7,14}$/),
    classification: z.enum(["TRANSACTIONAL", "ADVERTISEMENT"]),
    mode: z.enum(["NORMAL", "TEST"]),
    requested_type: z.enum(["SMS", "LMS", "MMS", "AUTO"]),
    title: text(64).optional(),
    body: text(2000, 1),
    variables: variables.optional(),
    media: z.tuple([z.strictObject({ asset_id: visible(128) })]).optional(),
    ...advertising,
  })
  .refine(advertisingOnly, "Advertising fields need classification ADVERTISEMENT")
  .refine((value) => {
    if (Object.hasOwn(value, "media") && value.media === undefined)
      return false;
    if (value.requested_type === "MMS") return value.media?.length === 1;
    return value.requested_type === "AUTO" || value.media === undefined;
  }, "Invalid media composition");
// The group composition is the same route with the other addressing form: the shared
// recipient and variables are absent, because each entry owns its own variables.
export const groupComposition = z
  .strictObject({
    sender_id: text(128, 1),
    recipients: z
      .array(
        z.strictObject({
          recipient: z.string().regex(/^\+[1-9][0-9]{7,14}$/),
          variables: variables.optional(),
        }),
      )
      .min(1)
      .max(maxGroupRecipients)
      .refine(
        (value) =>
          new Set(value.map((entry) => entry.recipient)).size === value.length,
        "Repeated recipient",
      ),
    classification: z.enum(["TRANSACTIONAL", "ADVERTISEMENT"]),
    mode: z.enum(["NORMAL", "TEST"]),
    requested_type: z.enum(["SMS", "LMS", "MMS", "AUTO"]),
    title: text(64).optional(),
    body: text(2000, 1),
    media: z.tuple([z.strictObject({ asset_id: visible(128) })]).optional(),
    ...advertising,
  })
  .refine(advertisingOnly, "Advertising fields need classification ADVERTISEMENT")
  .refine(
    (value) => value.requested_type !== "MMS" || value.media?.length === 1,
    "Invalid media composition",
  );
export const sendGroupInput = z.strictObject({
  composition: groupComposition,
  idempotencyKey: visible(128),
});
export const sendInput = z.strictObject({
  composition,
  idempotencyKey: visible(128),
  // The preview's composition_digest: the send is refused unless a fresh preview of the same
  // composition still answers it.
  composition_digest: z.string().regex(/^[0-9a-f]{64}$/).optional(),
});
export const getInput = z.strictObject({
  message_id: visible(128).refine(
    (value) => ![".", ".."].includes(value) && !/[\\/?#%]/.test(value),
    "Invalid message ID",
  ),
});
export const listInput = z.strictObject({
  limit: z.number().int().min(1).max(100).optional(),
  cursor: visible(256).optional(),
});
