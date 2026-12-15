import * as z from "zod/v4";

// Input schemas for the member account family: wallet alert settings, funding and refund
// reads, the proof preference document, the notification recipient roster and the sender
// review, evidence and preference surfaces. Every object is closed and every primitive is
// bounded by what the SDK already validates, so an invented business value cannot enter.
const identifier = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);
// The sender families admit "." and ":" in an id beyond the shared identifier alphabet.
const senderID = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/);
const refundCursor = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[A-Za-z0-9_-]+$/);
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
// The proof preference version is zero-based: an unset preference is version 0.
const settingsVersion = z
  .number()
  .int()
  .min(0)
  .max(Number.MAX_SAFE_INTEGER);
// A money value is carried verbatim in the exact representation the contract declares. The
// alert threshold is an exact decimal string and is never parsed, rounded or re-scaled here.
const thresholdKRW = z.string().regex(/^[1-9][0-9]{4,15}$/);
const proofText = z.string().min(1).max(2000);
const mailbox = z
  .string()
  .min(3)
  .max(320)
  .regex(/^\S+@\S+$/);
const documentKind = z.enum([
  "COMPANY_BUSINESS_LICENSE_DOC",
  "COMPANY_EMPLOYEE_VERIFICATION_DOC",
  "SENDER_TELECOM_VERIFICATION_DOC",
  "SENDER_COMPANY_EMPLOYEE_VERIFICATION_DOC",
  "SENDER_NUMBER_PREREGISTRATION_DOC",
  "SENDER_DELEGATEE_PERSON_IDENTITY_DOC",
  "SENDER_DELEGATEE_EMPLOYEE_VERIFICATION_DOC",
  "SENDER_DELEGATOR_BUSINESS_LICENSE_DOC",
  "SENDER_DELEGATOR_PERSON_IDENTITY_DOC",
  "SENDER_DELEGATOR_EMPLOYEE_VERIFICATION_DOC",
]);
const documentList = z
  .array(z.strictObject({ kind: documentKind, evidence_id: senderID }))
  .min(1)
  .max(10);
const evidenceToken = z
  .string()
  .min(1)
  .max(4096)
  .regex(/^[!-~]+$/);
const registrationNumber = z.string().regex(/^[0-9]{10}$/);
const recipientChannels = z
  .array(z.enum(["ALL", "SMS", "KKO", "RCS"]))
  .min(1)
  .max(4);
const recipientName = z
  .string()
  .min(1)
  .max(10)
  .regex(/^[^\s\p{Cc}\p{Cf}](?:.*[^\s\p{Cc}\p{Cf}])?$/u);
const recipientPhone = z
  .string()
  .max(18)
  .regex(/^(?:\+82-?|0)1[016789]-?[0-9]{3,4}-?[0-9]{4}$/);
const recipientEmail = z
  .string()
  .min(3)
  .max(512)
  .regex(/^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9][A-Za-z0-9.-]*\.[A-Za-z0-9]+$/);

export const noInput = z.strictObject({});
export const fundingOrderInput = z.strictObject({ order_id: identifier });
// No default page size: an omitted limit is the server's documented page size.
export const refundListInput = z.strictObject({
  limit: z.number().int().min(1).max(25).optional(),
  cursor: refundCursor.optional(),
});
export const refundInput = z.strictObject({ refund_id: identifier });
export const refundByKeyInput = z.strictObject({
  idempotency_key: z
    .string()
    .min(16)
    .max(128)
    .regex(/^[A-Za-z0-9_-]+$/),
});
export const walletAlertReplaceInput = z.strictObject({
  enabled: z.boolean(),
  threshold_krw: thresholdKRW,
  expected_version: settingsVersion,
  idempotencyKey,
});

const proofNone = z.strictObject({ method: z.literal("NONE") });
const proofTax = z.strictObject({
  method: z.literal("TAX_INVOICE"),
  type: z.enum(["CHARGE", "USAGE", "BILLING", "MINUS", "SAVEPLAN", "REFUND_FEE"]),
  business_number: z.string().regex(/^-*([0-9]-*){10}$/),
  emails: z.array(mailbox).min(1).max(2),
  company_name: proofText,
  representative_name: z.string().max(2000),
  business_type: proofText,
  business_item: proofText,
  address: proofText,
  address_detail: z.string().max(2000).optional(),
});
const proofCash = z.strictObject({
  method: z.literal("CASH_RECEIPT"),
  type: z.enum(["INCOME_DEDUCTION", "EXPENSE_PROOF"]),
  name: proofText,
  identity_number: z.string().min(10).max(64).optional(),
});
export const proofSettingsReplaceInput = z.strictObject({
  expected_version: settingsVersion,
  settings: z.discriminatedUnion("method", [proofNone, proofTax, proofCash]),
  idempotencyKey,
});

export const recipientCreateInput = z.strictObject({
  name: recipientName,
  phone: recipientPhone,
  email: recipientEmail.optional(),
  channels: recipientChannels.optional(),
  notify_enabled: z.boolean().optional(),
});
// The patch carries the caller's expected version plus at least one changed field; a null
// email clears the stored address, which the route declares.
export const recipientUpdateInput = z.strictObject({
  recipient_id: identifier,
  expected_version: expectedVersion,
  name: recipientName.optional(),
  phone: recipientPhone.optional(),
  email: z.union([recipientEmail, z.null()]).optional(),
  channels: recipientChannels.optional(),
  notify_enabled: z.boolean().optional(),
});
export const recipientDeleteInput = z.strictObject({
  recipient_id: identifier,
  expected_version: expectedVersion,
});

export const senderRegistrationInput = z.strictObject({ sender_id: senderID });
export const senderAppealInput = z.strictObject({
  sender_id: senderID,
  expected_registration_version: expectedVersion,
  expected_policy_version: expectedVersion,
  rejection_id: senderID,
  notice_version: expectedVersion,
  retention_version: expectedVersion,
  replacements: documentList,
  duplicated_number_reason: z.string().min(1).max(200).optional(),
  idempotencyKey,
});
export const companyRegistrationInput = z.strictObject({
  company_registration_id: senderID,
});
export const companyCreateInput = z.strictObject({
  applicant_role: z.enum(["EMPLOYER", "EMPLOYEE"]),
  registration_number: registrationNumber,
  invoice_email: mailbox.max(254),
  identity_evidence: evidenceToken,
  business_status_evidence: evidenceToken,
  documents: documentList,
  notice_version: expectedVersion,
  retention_version: expectedVersion,
  idempotencyKey,
});
export const companyAppealInput = z.strictObject({
  company_registration_id: senderID,
  expected_version: expectedVersion,
  rejection_id: senderID,
  notice_version: expectedVersion,
  retention_version: expectedVersion,
  replacements: documentList,
  idempotencyKey,
});
export const businessStatusInput = z.strictObject({
  registration_number: registrationNumber,
});
export const evidenceDocumentInput = z.strictObject({ evidence_id: senderID });
// The display name is preserved verbatim: no trim and no normalisation. Control and bidi
// characters are rejected because they can rewrite a rendered line.
export const senderDisplayNameInput = z.strictObject({
  sender_id: identifier,
  display_name: z
    .string()
    .min(1)
    .max(128)
    .regex(
      /^[^\u0000-\u001F\u007F-\u009F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]+$/u,
    ),
  expected_version: expectedVersion,
});
export const defaultSenderInput = z.strictObject({
  sender_id: identifier,
  expected_version: expectedVersion,
});
