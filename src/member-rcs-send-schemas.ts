import * as z from "zod/v4";

// The declared RCS send requests, closed. No field is optional-with-a-default: a
// classification, a sender and a brand are business values only the caller can state. A
// template send names the messagebase and its product code and carries variables, and the
// server renders its body; a free-text send carries the body and neither of the others.
const identifier = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[!-~]+$/);
const recipient = z.string().regex(/^\+[1-9][0-9]{7,14}$/);
const variables = z
  .record(z.string().regex(/^[A-Za-z0-9_.-]{1,64}$/), z.string().max(1000))
  .refine((value) => Object.keys(value).length <= 32, "At most 32 variables");
// The SMS/LMS substitute (head 110): a title only on LMS, the text bounded here and checked
// against the SMS/LMS rules by the server after #{variable} substitution.
const fallback = z
  .strictObject({
    type: z.enum(["SMS", "LMS"]),
    sender_id: identifier.optional(),
    title: z.string().max(256).optional(),
    body: z.string().min(1).max(8000),
  })
  .refine(
    (value) => value.title === undefined || value.type === "LMS",
    "Only an LMS fallback carries a title",
  );
const shared = {
  idempotencyKey: identifier,
  fallback: fallback.optional(),
  sender_id: identifier,
  brand_id: identifier,
  classification: z.enum(["TRANSACTIONAL", "ADVERTISEMENT"]),
  body: z.string().min(1).max(2000).optional(),
  messagebase_id: identifier.optional(),
  product_code: z
    .string()
    .min(1)
    .max(32)
    .regex(/^[A-Za-z0-9_.-]+$/)
    .optional(),
};
type Shared = {
  body?: string;
  messagebase_id?: string;
  product_code?: string;
};
// The template pair is all or nothing, and exactly one source of the text is named.
const pair = (value: Shared) =>
  (value.messagebase_id === undefined) === (value.product_code === undefined);
const oneText = (value: Shared) =>
  (value.messagebase_id === undefined) !== (value.body === undefined);

export const rcsSendInput = z
  .strictObject({
    ...shared,
    recipient,
    variables: variables.optional(),
    scheduled_at: z.string().min(20).max(30).optional(),
  })
  .refine(pair, "A template send names both the messagebase and its product code")
  .refine(oneText, "A template send carries no body; a free-text send requires one")
  .refine(
    (value) => value.variables === undefined || value.messagebase_id !== undefined,
    "Only a template send carries variables",
  )
  .refine(
    (value) => value.fallback === undefined || value.scheduled_at === undefined,
    "A fallback answers an immediate send only",
  );

export const rcsGroupInput = z
  .strictObject({
    ...shared,
    recipients: z
      .array(z.strictObject({ recipient, variables: variables.optional() }))
      .min(1)
      .max(100)
      .refine(
        (rows) => new Set(rows.map((row) => row.recipient)).size === rows.length,
        "Recipients must be unique",
      )
      .optional(),
    audience_snapshot_id: identifier.optional(),
  })
  .refine(
    (value) =>
      (value.recipients === undefined) !== (value.audience_snapshot_id === undefined),
    "Name exactly one of recipients and audience_snapshot_id",
  )
  .refine(pair, "A template send names both the messagebase and its product code")
  .refine(oneText, "A template send carries no body; a free-text send requires one")
  .refine(
    (value) =>
      value.messagebase_id !== undefined ||
      (value.recipients ?? []).every((row) => row.variables === undefined),
    "Only a template send carries variables",
  );

