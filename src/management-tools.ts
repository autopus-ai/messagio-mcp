import { McpServer, type CallToolResult } from "@modelcontextprotocol/server";
import type { MsgmcpClient } from "@messagio/sdk";
import {
  createQuoteInput,
  createSenderInput,
  createSuppressionInput,
  getSenderInput,
  listSenderHistoryInput,
  releaseSuppressionInput,
} from "./management-schemas.js";

type Advice = { outcome: string; retry: string };
type Execute = (
  signal: AbortSignal,
  mutation: boolean,
  run: (sdk: MsgmcpClient, signal: AbortSignal) => Promise<unknown>,
  advice?: Advice,
) => Promise<CallToolResult>;
const readOnly = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};
const createOnce = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true,
};
const idempotentCreate = { ...createOnce, idempotentHint: true };
const releaseCAS = { ...idempotentCreate, destructiveHint: true };
const senderAdvice = {
  outcome: "uncertain",
  retry:
    "Do not automatically retry. Inspect authoritative sender state before any new submission; the original create may have committed and a new call generates a fresh ID.",
};
const suppressionAdvice = {
  outcome: "uncertain",
  retry:
    "Do not automatically retry. The sender and recipient natural key may already be active; inspect authoritative suppression state before deciding whether to submit the exact input again.",
};
const releaseAdvice = {
  outcome: "uncertain",
  retry:
    "Do not automatically retry. Inspect the authoritative suppression state and version; the expected_version CAS may already have committed.",
};
const quoteAdvice = {
  outcome: "uncertain",
  retry:
    "Only manually retry the original quote input and idempotencyKey; quote creation may already have happened.",
};

export function registerManagementTools(
  server: McpServer,
  execute: Execute,
): void {
  server.registerTool(
    "create_sender",
    {
      description:
        "MUTATING: register one canonical customer sender. Requires sender:write and explicit management opt-in. No Idempotency-Key or automatic retry; inspect authoritative sender state after an uncertain result.",
      inputSchema: createSenderInput,
      annotations: createOnce,
    },
    (input, context) =>
      execute(
        context.mcpReq.signal,
        true,
        (sdk, signal) => sdk.createSender(input, { signal }),
        senderAdvice,
      ),
  );
  server.registerTool(
    "get_sender",
    {
      description:
        "Read one customer-scoped canonical sender metadata record. Requires sender:read; never returns the raw canonical number.",
      inputSchema: getSenderInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.getSender(input.sender_id, { signal }),
      ),
  );
  server.registerTool(
    "list_sender_history",
    {
      description:
        "Read one bounded customer-scoped sender policy history page. Requires sender:read. No automatic pagination.",
      inputSchema: listSenderHistoryInput,
      annotations: readOnly,
    },
    (input, context) => {
      const { sender_id, ...query } = input;
      return execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.listSenderHistory(sender_id, query, { signal }),
      );
    },
  );
  server.registerTool(
    "create_suppression",
    {
      description:
        "MUTATING: create customer opt-out state for one canonical sender and E.164 recipient. Requires suppression:write and explicit management opt-in. Natural-key replay has no caller Idempotency-Key; never retry automatically.",
      inputSchema: createSuppressionInput,
      annotations: idempotentCreate,
    },
    (input, context) =>
      execute(
        context.mcpReq.signal,
        true,
        (sdk, signal) => sdk.createSuppression(input, { signal }),
        suppressionAdvice,
      ),
  );
  server.registerTool(
    "release_suppression",
    {
      description:
        "MUTATING: release customer-origin opt-out state with expected_version CAS. Requires suppression:write and explicit management opt-in. Provider opt-outs require operator authority and are not available here.",
      inputSchema: releaseSuppressionInput,
      annotations: releaseCAS,
    },
    (input, context) =>
      execute(
        context.mcpReq.signal,
        true,
        (sdk, signal) =>
          sdk.releaseSuppression(
            input.suppression_id,
            { expected_version: input.expected_version },
            { signal },
          ),
        releaseAdvice,
      ),
  );
  server.registerTool(
    "create_quote",
    {
      description:
        "MUTATING: create a bounded SMS/LMS price quote without debiting the wallet. Requires billing:quote, explicit management opt-in and a caller-owned idempotencyKey; no automatic retry.",
      inputSchema: createQuoteInput,
      annotations: idempotentCreate,
    },
    (input, context) =>
      execute(
        context.mcpReq.signal,
        true,
        (sdk, signal) =>
          sdk.createQuote(input.input, {
            idempotencyKey: input.idempotencyKey,
            signal,
          }),
        quoteAdvice,
      ),
  );
}
