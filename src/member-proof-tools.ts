import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-proof-schemas.js";
import {
  memberTool,
  type MemberExecute,
} from "./member-tool-kit.js";

// registerMemberProofTools exposes the member half of the proof-document surface: the two
// metadata reads, and the one write a member owns, reissuing a failed cash receipt behind the
// management opt-in.
//
// Deliberate exclusions, stated rather than implied:
//   - The view route is not exposed at all. Its answer is a short-lived issuer URL, that is,
//     credential material, and a tool result is transcript content that a model, a log and a
//     cache all retain. No tool here can produce one, so none can leak one.
//   - Issue, cancel, negative correction, send-to-authority, statistics, export and the
//     monthly batch are operator routes. None is reachable from the member session and none is
//     invented.
//   - Reissue sends no body and no idempotency key, because the route declares neither. It is
//     never repeated from here: an uncertain outcome is reported so the caller re-reads the
//     document.
export function registerMemberProofTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  const tool = memberTool(server, execute);

  tool(
    "list_proof_documents",
    "Read one page of the member workspace's tax invoices and cash receipts, optionally filtered by kind, type, state, usage month or cursor. Each row carries the state (ISSUED means the tax-authority transmission succeeded; a document merely created at the issuer is still PENDING), the amount as three whole-KRW integers whose total equals supply plus tax, and a masked identity. Read-only, metadata only: no document is stored and this returns no document URL.",
    schema.proofDocumentListInput,
    false,
    (sdk, input, signal) => sdk.proofDocuments.list(input, { signal }),
  );
  tool(
    "get_proof_document",
    "Read one tax invoice or cash receipt by id: state, resolved title, the whole-KRW amount split into total, supply and tax, the masked identity, the usage month the document covers (never the issue date), and the linked charge, correction or origin document when one exists. Read-only, metadata only; it returns no document URL and mints no rendering.",
    schema.proofDocumentGetInput,
    false,
    (sdk, input, signal) =>
      sdk.proofDocuments.get(input.document_id, { signal }),
  );
  tool(
    "reissue_proof_document",
    "MUTATING: ask the issuer to send a failed cash receipt again. Requires explicit management opt-in. Only a CASH_RECEIPT in state FAILED may be reissued, the same document id is kept, and no amount is recomputed. State current_proof_method as the workspace's current proof preference: anything but CASH_RECEIPT is refused here, because the server re-reads the preference and refuses too. The route declares no idempotency key, so none is sent; if the outcome is uncertain, read the document back rather than calling this again.",
    schema.proofDocumentReissueInput,
    true,
    (sdk, input, signal) =>
      sdk.proofDocuments.reissue(input.document_id, input.current_proof_method, {
        signal,
      }),
  );
}
