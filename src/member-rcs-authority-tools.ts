import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-rcs-heads-schemas.js";
import {
  type MemberExecute,
  readOnly,
} from "./member-tool-kit.js";

// registerMemberRcsAuthorityTools exposes head 80 as reads only: the recorded agency contract,
// the stored webhook endpoint, the brand's grants with their history, and the caller's own
// effective authority over a brand.
//
// Every write of this head is deliberately absent, and each exclusion is its own decision:
//   - No contract confirmation. It asks the provider to confirm an agency relationship and
//     records the answer, and there is no member route that unrecords it.
//   - No grant and no delegation. Both hand authority over a brand to another account, which
//     is a decision about who may act, not a content edit a later write puts back.
//   - No revocation. It is terminal by design: a revoked grant stays readable as history and
//     can never be revived, and every descendant becomes ineffective in the same instant.
//   - No webhook write. It carries a shared secret, and a secret passed through a tool call
//     is a secret the transcript keeps. The surface cannot even read it back to confirm what
//     was stored - only a digest is kept - so a model could neither verify nor rotate what it
//     had sent. The caller is responsible for setting that endpoint and secret itself; this
//     adapter reads which endpoint is stored and who last changed it.
export function registerMemberRcsAuthorityTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  server.registerTool(
    "get_rcs_agency_contract",
    {
      description:
        "Read the confirmed agency contract link for one corporation under one RCS connection: the agency, the ten-digit corporation number, the provider's own immutable contract reference and the instant it was confirmed. The reference is the provider's fact, not ours: nothing here mints, edits or re-derives it, and a corporation with no confirmed contract answers not-found rather than an empty row. Read-only: confirming a contract calls the provider and is not exposed, because no member route unrecords it. The answer is not stored by this adapter.",
      inputSchema: schema.agencyCorporationInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.rcsAuthority.agencyContract(
          input.connection_id,
          input.agency_id,
          input.corp_reg_num,
          { signal },
        ),
      ),
  );
  server.registerTool(
    "get_rcs_agency_webhook",
    {
      description:
        "Read the webhook endpoint stored for one corporation under one RCS connection, with the instant it was last written and the account that wrote it. The shared secret is never part of this answer: the route accepts it once on write and stores only a digest, so it cannot be read back by anyone, including this tool. Setting or rotating that secret is the caller's own responsibility through the member console; it is deliberately not exposed as a tool, because a secret passed through a tool call is one the transcript retains. Read-only.",
      inputSchema: schema.agencyCorporationInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.rcsAuthority.agencyWebhook(
          input.connection_id,
          input.agency_id,
          input.corp_reg_num,
          { signal },
        ),
      ),
  );
  server.registerTool(
    "list_rcs_brand_authority",
    {
      description:
        "Read every authority grant recorded over one brand: who granted it, who holds it, the agency and corporation it belongs to, its depth (0 for a grant the owner originated, 1 for a delegation, which also names its parent), the permissions it carries from the closed set brand:read, brand:write, chatbot:admin and template:write, when it was granted, when it expires, and - for a revoked grant - when and by whom. Revoked grants stay in this answer as history and can never be revived; do not read their presence as live authority, and do not infer a delegate's current permissions from this list, because revoking a parent makes every descendant ineffective in the same instant. Use get_rcs_brand_authority_self for what is effective now. Read-only: granting, delegating and revoking are not exposed, because each decides who may act over the brand and a revocation has no inverse.",
      inputSchema: schema.brandAuthorityInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.rcsAuthority.listBrandAuthority(input.connection_id, input.brand_id, {
          signal,
        }),
      ),
  );
  server.registerTool(
    "get_rcs_brand_authority_self",
    {
      description:
        "Read what the acting member itself may do over one brand right now: the brand and the permissions that are effective at this instant, from the closed set brand:read, brand:write, chatbot:admin and template:write. This is the same check every brand operation makes, so it is the answer to act on rather than the grant list: an empty permission set is a real answer - it is what a caller whose parent grant was just revoked sees - and it means the operation would be refused, not that the brand is missing. Read-only.",
      inputSchema: schema.brandAuthorityInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.rcsAuthority.effectiveBrandAuthority(
          input.connection_id,
          input.brand_id,
          { signal },
        ),
      ),
  );
}
