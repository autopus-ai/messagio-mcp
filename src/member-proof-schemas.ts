import * as z from "zod/v4";

// Input schemas for the member half of the proof-document surface. Nothing carries a default:
// an omitted filter is left out of the request rather than restated here, so this adapter
// cannot invent a page size, a month or a state.
const documentId = z.string().regex(/^pdc_[A-Za-z0-9_-]{43}$/);

export const proofDocumentListInput = z.strictObject({
  kind: z.enum(["TAX_INVOICE", "CASH_RECEIPT"]).optional(),
  type: z
    .enum([
      "CHARGE",
      "USAGE",
      "BILLING",
      "MINUS",
      "SAVEPLAN",
      "REFUND_FEE",
      "INCOME_DEDUCTION",
      "EXPENSE_PROOF",
    ])
    .optional(),
  state: z.enum(["PENDING", "ISSUED", "FAILED", "CANCELED"]).optional(),
  usage_month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional(),
  cursor: documentId.optional(),
  limit: z.number().int().min(1).max(100).optional(),
});
export const proofDocumentGetInput = z.strictObject({ document_id: documentId });
// The reissue states the proof preference the caller is acting on, so a workspace that no
// longer selects cash receipts is refused before the request is issued.
export const proofDocumentReissueInput = z.strictObject({
  document_id: documentId,
  current_proof_method: z.enum(["NONE", "TAX_INVOICE", "CASH_RECEIPT"]),
});
