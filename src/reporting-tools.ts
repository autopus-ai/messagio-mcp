import { McpServer, type CallToolResult } from "@modelcontextprotocol/server";
import type { MsgmcpClient } from "@messagio/sdk";
import {
  messageAggregateInput,
  messageListInput,
  messageMetricsInput,
  messageSearchInput,
  messageSummaryInput,
} from "./reporting-schemas.js";
import { getInput } from "./schemas.js";

type Read = (
  signal: AbortSignal,
  run: (sdk: MsgmcpClient, signal: AbortSignal) => Promise<unknown>,
) => Promise<CallToolResult>;
const readOnly = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

// registerReportingTools exposes the customer-scoped message reads: the page, the search, the
// current-state summary, the bounded aggregate, the monthly metrics and the single-message
// detail. Every one of them is read-only and none of them reports message content.
export function registerReportingTools(server: McpServer, read: Read): void {
  server.registerTool(
    "list_messages",
    {
      description:
        "Read one bounded customer-scoped message page with masked recipients. No automatic pagination; acceptance is not delivery.",
      inputSchema: messageListInput,
      annotations: readOnly,
    },
    (input, context) =>
      read(context.mcpReq.signal, (sdk, signal) =>
        sdk.listMessages(input, { signal }),
      ),
  );
  server.registerTool(
    "search_messages",
    {
      description:
        "Read one safe SMS/LMS page in a canonical UTC creation-time interval [from,to), at most 31 days. body_contains narrows the page by message content and is available only to a workspace that has opted in to message body search: any other workspace is refused with body_search_not_enabled rather than served an empty page. The searchable copy is not retroactive, so a message accepted before the opt-in is never matched, and it is retained ninety days. No body is ever returned: the axis only narrows which rows the page holds. No automatic pagination.",
      inputSchema: messageSearchInput,
      annotations: readOnly,
    },
    (input, context) =>
      read(context.mcpReq.signal, (sdk, signal) =>
        sdk.searchMessages(input, { signal }),
      ),
  );
  server.registerTool(
    "summarize_messages",
    {
      description:
        "Read current-state SMS/LMS counts for [from,to), at most 31 days. Not billing amounts or a snapshot shared with another request. There is no content axis here: the summary does not consult the body copy and refuses body_contains.",
      inputSchema: messageSummaryInput,
      annotations: readOnly,
    },
    (input, context) =>
      read(context.mcpReq.signal, (sdk, signal) =>
        sdk.summarizeMessages(input, { signal }),
      ),
  );
  server.registerTool(
    "aggregate_messages",
    {
      description:
        "Read one bounded message aggregate for [from,to), at most 31 days, grouped by Korean calendar day, by sender or by template version. Day buckets cover the whole window, a quiet day reads as zero, and a sender axis wider than the server's ceiling is refused rather than truncated. The template axis keeps the 100 template versions with the most messages and states the rest as truncated and omitted_total; each bucket names the template's current catalog name or null (show the id and version then), and short-link clicks per template only for messages that carried a link (links is null where the deployment keeps no short links). There is no read or open metric. Template lineage is recorded only for sends made after template versioning began, so older sends are in no template bucket. Not billing amounts, delivery proof, or a snapshot shared with another request.",
      inputSchema: messageAggregateInput,
      annotations: readOnly,
    },
    (input, context) =>
      read(context.mcpReq.signal, (sdk, signal) =>
        sdk.aggregateMessages(input, { signal }),
      ),
  );
  server.registerTool(
    "get_message_metrics",
    {
      description:
        "Read stored-state SMS/LMS counts for up to 12 whole UTC months ending at an instant. Ascending months only; not billing amounts, delivery proof, or a snapshot shared with another request.",
      inputSchema: messageMetricsInput,
      annotations: readOnly,
    },
    (input, context) =>
      read(context.mcpReq.signal, (sdk, signal) =>
        sdk.messageMetrics(input, { signal }),
      ),
  );
  server.registerTool(
    "get_message_detail",
    {
      description:
        "Read one customer-scoped message with its stored channel, its delivery classification, the send group it belongs to when it has one and, for a Kakao Alimtalk row, the contract version. Kakao and RCS rows stored before per-channel message storage began are answered as not found, so this is not complete history. The body is reported as a byte count only, never as content, and acceptance is not delivery.",
      inputSchema: getInput,
      annotations: readOnly,
    },
    (input, context) =>
      read(context.mcpReq.signal, (sdk, signal) =>
        sdk.getMessageDetail(input.message_id, { signal }),
      ),
  );
}
