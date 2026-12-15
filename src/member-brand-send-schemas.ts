import * as z from "zod/v4";

// Input schemas for the head-105 Kakao brand send tools, restating the frozen member contract
// (contracts/v1/kakao-brand-send.schema.json). No field is optional-with-a-default: the
// template, its expected version, the sender, the audience and the consent reference are
// business values only the caller can state.
const identifier = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[!-~]+$/);
const recipient = z.string().regex(/^\+8210[0-9]{8}$/);
const variables = z
  .record(z.string(), z.string())
  .refine((value) => Object.keys(value).length <= 32, "At most 32 variables");
const common = {
  idempotencyKey: identifier,
  template_id: identifier,
  expected_template_version: z.number().int().min(1),
  sender_id: identifier,
  // I reaches channel friends only; M and N reach marketing-consented users.
  targeting: z.enum(["I", "M", "N"]),
  consent_reference: identifier.optional(),
  fallback: z.boolean().optional(),
};
// A marketing audience is refused without its consent reference here, as the route would.
const consented = (value: { targeting: string; consent_reference?: string }) =>
  value.targeting === "I" || value.consent_reference !== undefined;
const consentMessage = "M and N targeting require a consent_reference";

export const brandSendInput = z
  .strictObject({ ...common, recipient, variables: variables.optional() })
  .refine(consented, consentMessage);

export const brandGroupInput = z
  .strictObject({
    ...common,
    recipients: z
      .array(z.strictObject({ recipient, variables: variables.optional() }))
      .min(1)
      .max(1000)
      .refine(
        (list) => new Set(list.map((entry) => entry.recipient)).size === list.length,
        "Recipients must be unique",
      )
      .optional(),
    audience_snapshot_id: identifier.optional(),
  })
  .refine(consented, consentMessage)
  .refine(
    (value) => (value.recipients === undefined) !== (value.audience_snapshot_id === undefined),
    "Name exactly one of recipients and audience_snapshot_id",
  );

export const brandListInput = z.strictObject({
  limit: z.number().int().min(1).max(100).optional(),
  cursor: z
    .string()
    .min(1)
    .max(256)
    .regex(/^[!-~]+$/)
    .optional(),
});
export const brandMessageInput = z.strictObject({ message_id: identifier });
export const brandGroupReadInput = z.strictObject({ group_id: identifier });
