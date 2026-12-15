import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-cash-schemas.js";
import {
  memberTool,
  type MemberExecute,
} from "./member-tool-kit.js";

// registerMemberCashTools exposes the member half of the cash-instrument surface: the virtual
// account this workspace was assigned, and the confirmation certificate of its own completed
// refunds. Both are reads and both stay read-only.
//
// Deliberate exclusions, stated rather than implied:
//   - No operator cash row is exposed. Provisioning or releasing a pool account, matching or
//     cancelling a deposit, registering, reviewing, restricting or terminating a withdrawal
//     consent, the two provider validations and the charge cancellation with its exports are
//     all operator routes that a member session cannot reach, and none is invented here.
//   - No tool cancels a charge or opens a refund. The certificate reports refunds that already
//     completed; nothing here moves money.
//   - Neither answer is stored. A deposit destination and a refund certificate are returned to
//     the caller for the turn that asked and are not retained by this adapter.
export function registerMemberCashTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  const tool = memberTool(server, execute);

  tool(
    "get_virtual_account",
    "Read the virtual bank account assigned to this member workspace: the bank code, the account number to deposit into, the holder name shown on the transfer, and the row's version. The account comes from an operator-provisioned pool, so a workspace that has not been assigned one gets a not-found refusal rather than an invented account. Nothing wider than the deposit destination is reported: the pool state, the release instant and every other pool account stay out. Read-only; the answer is not stored.",
    schema.noInput,
    false,
    (sdk, _input, signal) => sdk.cashInstruments.virtualAccount({ signal }),
  );
  tool(
    "get_refund_confirmation",
    "Read the confirmation document for the refunds that completed in a window: each refunded line with its whole-KRW supply, tax, fee and total, and the same four totals for the document. The name it is issued to and the half-open window (from inclusive, to exclusive, both RFC3339 instants) are required and are never defaulted or widened. Supply plus tax always equals the total and the fee is stated beside the total, never inside it; a document whose split does not add up is refused rather than reinterpreted. Only refunds an operator already completed appear, so an empty document means none completed in that window. Read-only; the answer is not stored.",
    schema.refundConfirmationInput,
    false,
    (sdk, input, signal) =>
      sdk.cashInstruments.refundConfirmations(
        { refund_name: input.refund_name, from: input.from, to: input.to },
        { signal },
      ),
  );
}
