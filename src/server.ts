import { McpServer, type CallToolResult } from "@modelcontextprotocol/server";
import { MsgmcpClient, MsgmcpError, MsgmcpMemberClient } from "@messagio/sdk";
import { z } from "zod";
import { suppressionListInput } from "./suppression-schemas.js";
import { walletEntriesInput } from "./finance-schemas.js";
import {
  composition,
  getInput,
  listInput,
  maxGroupRecipients,
  sendGroupInput,
  sendInput,
} from "./schemas.js";
import { mediaCreateInput, mediaGetInput } from "./media-schemas.js";
import { registerReportingTools } from "./reporting-tools.js";
import { registerManagementTools } from "./management-tools.js";
import { registerExportTools } from "./export-tools.js";
import {
  attempt,
  failure,
  mediaRetryAdvice,
  memberAdvice,
  retryAdvice,
} from "./tool-execute.js";
import { memberClient } from "./member-tools.js";
import { registerMemberGroups } from "./member-groups.js";
import { withProjections } from "./tool-projections.js";

type Environment = Record<string, string | undefined>;
export function createServer(env: Environment = process.env): McpServer {
  // Customer tool results leave only through their declared allowlist (tool-projections.ts).
  const server = withProjections(new McpServer({ name: "msgmcp-local", title: "메시지오(Messagio) MCP", version: "0.3.0" }));
  const enabled = env.MSGMCP_MCP_NETWORK_ENABLED === "true";
  const sendEnabled = env.MSGMCP_MCP_SEND_ENABLED === "true";
  const managementEnabled = env.MSGMCP_MCP_MANAGEMENT_ENABLED === "true";
  const key = env.MSGMCP_MCP_CUSTOMER_API_KEY;
  let client: MsgmcpClient | undefined;
  if (enabled) {
    try {
      client = new MsgmcpClient({
        publicBaseURL: env.MSGMCP_MCP_PUBLIC_BASE_URL ?? "",
        p5BaseURL: env.MSGMCP_MCP_P5_BASE_URL ?? "",
        apiKey: key ?? "",
        // One tool call is one request: the tool result already tells the agent how to retry, so an
        // SDK retry would multiply attempts and delay.
        maxRetries: 0,
      });
    } catch {
      /* Configuration errors must not print environment values. */
    }
  }
  const sessionToken = env.MSGMCP_MCP_MEMBER_SESSION_TOKEN;
  const member = enabled ? memberClient(env) : undefined;
  async function execute(
    signal: AbortSignal,
    mutation: boolean,
    run: (sdk: MsgmcpClient, signal: AbortSignal) => Promise<unknown>,
    advice = retryAdvice,
    management = false,
  ): Promise<CallToolResult> {
    if (!enabled) return failure("network_disabled");
    if (!client) return failure("configuration_invalid");
    if (mutation && !(management ? managementEnabled : sendEnabled))
      return failure(management ? "management_disabled" : "send_disabled");
    const sdk = client;
    return attempt(signal, mutation, advice, [key], (inner) =>
      run(sdk, inner),
    );
  }
  async function executeMember(
    signal: AbortSignal,
    mutation: boolean,
    run: (sdk: MsgmcpMemberClient, signal: AbortSignal) => Promise<unknown>,
  ): Promise<CallToolResult> {
    if (!enabled) return failure("network_disabled");
    if (!member) return failure("member_unconfigured");
    if (mutation && !managementEnabled) return failure("management_disabled");
    const sdk = member;
    return attempt(signal, mutation, memberAdvice, [key, sessionToken], (inner) =>
      run(sdk, inner),
    );
  }
  const readOnly = {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  };
  server.registerTool(
    "preview_message",
    {
      description:
        "Preview one SMS/LMS/MMS/AUTO composition through authoritative policy. Read-only; does not send, reserve funds or prove provider readiness or delivery. For ADVERTISEMENT the server inserts the (광고) label, the sender name and the 무료거부 080 footer (ad_compose=auto; manual only checks them) and the answer shows the final body, advertising (rendered_prefix/rendered_suffix, type_before/type_after) and price. compliance_warnings may carry ad_prefix_missing, ad_optout_missing, ad_sender_missing, ad_night_window, ad_label_changed_type (the inserted text moved SMS to LMS), ad_night_deferred and looks_like_advertisement (a TRANSACTIONAL body that reads like an ad; ad_keywords lists the matches). ADVISORY warnings do not block the send. Pass the answer's composition_digest to send_message to send exactly what was previewed.",
      inputSchema: composition,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.preview(input, { signal }),
      ),
  );
  server.registerTool(
    "send_message",
    {
      description:
        "MUTATING: accept one SMS/LMS/MMS/AUTO composition and reserve funds. Explicit caller idempotencyKey required; no automatic retries. For ADVERTISEMENT, preview first is recommended: the server inserts the label, sender name and opt-out footer, which can change SMS to LMS and the price, and a send inside 20:50-08:01 KST is deferred to 08:01 (night_policy). Optional composition_digest (the preview's) previews the composition again first and refuses with composition_digest_mismatch, sending nothing, if it differs. Accepted is not delivered or provider readiness. TEST is not free. After uncertain failure, manually retry the exact original composition/key only.",
      inputSchema: sendInput,
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, async (sdk, signal) => {
        // The local adapter reaches the key route, which takes no digest, so it compares the
        // digest of a fresh preview of the same composition before accepting.
        if (input.composition_digest !== undefined) {
          const preview = await sdk.preview(input.composition, { signal });
          if (preview.composition_digest !== input.composition_digest)
            throw new MsgmcpError("validation", undefined, "composition_digest_mismatch");
        }
        return sdk.send(input.composition, {
          idempotencyKey: input.idempotencyKey,
          signal,
        });
      }),
  );
  // The group send is the same route as the single send under one idempotency key, so it is
  // registered exactly where the single send is and gated by the same send opt-in at call
  // time. The adapter never fans out: one call is one request the server splits per
  // recipient.
  server.registerTool(
    "send_message_group",
    {
      description: `MUTATING: accept one SMS/LMS/MMS/AUTO composition for up to ${maxGroupRecipients} recipients in a single request and reserve funds for all of them. Each recipient carries its own variables; a shared variables object beside the list is refused. Explicit caller idempotencyKey required; no automatic retries. The answer carries one masked status per recipient and no single message id, because one request produces one message per recipient. Accepted is not delivered. After uncertain failure, manually retry the exact original composition/key only.`,
      inputSchema: sendGroupInput,
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.send(input.composition, {
          idempotencyKey: input.idempotencyKey,
          signal,
        }),
      ),
  );
  server.registerTool(
    "get_message",
    {
      description:
        "Read one customer-scoped message status; do not equate acceptance with delivery.",
      inputSchema: getInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.getMessage(input.message_id, { signal }),
      ),
  );
  server.registerTool(
    "list_senders",
    {
      description:
        "Read a bounded page of customer senders. No automatic pagination.",
      inputSchema: listInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.listSenders(input, { signal }),
      ),
  );
  server.registerTool(
    "list_suppressions",
    {
      description:
        "Read one customer-scoped opt-out page with masked recipients. Requires suppression:read. No automatic pagination, mutation, or provider-readiness claim.",
      inputSchema: suppressionListInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.listSuppressions(input, { signal }),
      ),
  );
  server.registerTool(
    "create_media",
    {
      description:
        "MUTATING: create customer JPEG media metadata from bounded canonical base64 bytes. Explicit idempotencyKey and send opt-in required. No automatic retry; preserve original bytes/key after uncertain errors. Backend validates JPEG. Does not prove MMS provider readiness.",
      inputSchema: mediaCreateInput,
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    (input, context) =>
      execute(
        context.mcpReq.signal,
        true,
        (sdk, signal) =>
          sdk.createMedia(Buffer.from(input.jpeg_base64, "base64"), {
            idempotencyKey: input.idempotencyKey,
            signal,
          }),
        mediaRetryAdvice,
      ),
  );
  server.registerTool(
    "get_media",
    {
      description:
        "Read customer-scoped safe JPEG media metadata only, never image bytes or download URLs.",
      inputSchema: mediaGetInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.getMedia(input.asset_id, { signal }),
      ),
  );
  server.registerTool(
    "get_wallet_balance",
    {
      description:
        "Read the current customer wallet snapshot: posted, held and available KRW amounts. Does not fund, reserve or transfer money; not a free-credit balance.",
      inputSchema: z.strictObject({}),
      annotations: readOnly,
    },
    (_input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.getWalletBalance({ signal }),
      ),
  );
  server.registerTool(
    "list_wallet_entries",
    {
      description:
        "Read one bounded customer wallet ledger page of signed KRW deltas. Requires wallet:read. No automatic pagination, quote, funding, refund, reserve or transfer.",
      inputSchema: walletEntriesInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.listWalletEntries(input, { signal }),
      ),
  );
  server.registerTool(
    "get_current_pricing",
    {
      description:
        "Read the current customer SMS/LMS/MMS pricing snapshot. Not a quote, charge, shared snapshot with wallet reads, or Kakao/RCS price catalog.",
      inputSchema: z.strictObject({}),
      annotations: readOnly,
    },
    (_input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.getCurrentPricing({ signal }),
      ),
  );
  registerReportingTools(server, (signal, run) => execute(signal, false, run));
  registerExportTools(server, (signal, run) => execute(signal, false, run));
  registerManagementTools(server, (signal, mutation, run, advice) =>
    execute(signal, mutation, run, advice, true),
  );
  registerMemberGroups(server, executeMember);
  return server;
}
