import { McpServer } from "@modelcontextprotocol/server";
import {
  createMessageGroupInput,
  createSavedTextInput,
  deleteSavedTextInput,
  getMessageGroupContextInput,
  getMessageGroupInput,
  getMessageGroupResendSourceInput,
  getSavedTextInput,
  listMessageGroupFailedRecipientsInput,
  listMessageGroupsInput,
  listSavedTextsInput,
  resendMessageGroupInput,
  updateSavedTextInput,
} from "./member-messaging-schemas.js";
import {
  type MemberExecute,
  destructiveWrite,
  idempotentWrite,
  readOnly,
} from "./member-tool-kit.js";

// registerMemberMessagingTools exposes the immediate message-group family and the workspace
// saved texts. Reads are free; every mutation carries the caller's own idempotency key and,
// where the route declares one, the caller's expected version. Nothing is retried here.
export function registerMemberMessagingTools(server: McpServer, execute: MemberExecute): void {
  server.registerTool(
    "list_message_groups",
    {
      description:
        "Read one bounded page of the configured member workspace's immediate message groups. No automatic pagination, no default page size and no default state or time window: the window is a declared pair supplied by the caller or left out entirely.",
      inputSchema: listMessageGroupsInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.messageGroups.list(input, { signal }),
      ),
  );
  server.registerTool(
    "get_message_group",
    {
      description:
        "Read one message group header with one bounded page of its per-recipient items. Recipient numbers are returned masked by the server; this tool never reveals a full recipient and never pages automatically.",
      inputSchema: getMessageGroupInput,
      annotations: readOnly,
    },
    (input, context) => {
      const { reservation_id, ...query } = input;
      return execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.messageGroups.get(reservation_id, query, { signal }),
      );
    },
  );
  server.registerTool(
    "get_message_group_resend_source",
    {
      description:
        "Read the resendable composition of one message group: its sender, type, classification, body and the variable names it used, with the version a resend must state. Returns no recipient number and performs no resend.",
      inputSchema: getMessageGroupResendSourceInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.messageGroups.resendSource(input.source_group_id, { signal }),
      ),
  );
  server.registerTool(
    "list_message_group_failed_recipients",
    {
      description:
        "Read one bounded page of the failed recipients of one message group, with the server's own failure code per ordinal. Recipient numbers stay masked; this tool diagnoses a failure and never resends it.",
      inputSchema: listMessageGroupFailedRecipientsInput,
      annotations: readOnly,
    },
    (input, context) => {
      const { reservation_id, ...query } = input;
      return execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.messageGroups.listFailedRecipients(reservation_id, query, {
          signal,
        }),
      );
    },
  );
  server.registerTool(
    "get_message_group_context",
    {
      description:
        "Locate one message inside its group: the owning group, the ordinal and the item's state. Returns the masked recipient only, and does not expose the message body.",
      inputSchema: getMessageGroupContextInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.messageGroups.groupContext(input.message_id, { signal }),
      ),
  );
  server.registerTool(
    "create_message_group",
    {
      description:
        "MUTATING: send one immediate message group to the caller's own recipient list. Requires explicit management opt-in and a caller-owned idempotencyKey. Acceptance is not delivery, nothing is retried automatically, and an uncertain result must be resolved by reading the group with list_message_groups or get_message_group, never by sending again.",
      inputSchema: createMessageGroupInput,
      annotations: idempotentWrite,
    },
    (input, context) => {
      const { idempotencyKey, ...body } = input;
      return execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.messageGroups.create(
          { ...body, mode: "NORMAL" },
          { idempotencyKey, signal },
        ),
      );
    },
  );
  server.registerTool(
    "resend_message_group",
    {
      description:
        "MUTATING: resend one earlier message group to every recipient, only its failures, or an explicit ordinal set, with the caller's source version. Requires explicit management opt-in and a caller-owned idempotencyKey. The resend is a new group: acceptance is not delivery, nothing is retried automatically, and an uncertain result must be resolved by reading the group, never by resending again.",
      inputSchema: resendMessageGroupInput,
      annotations: idempotentWrite,
    },
    (input, context) => {
      const { source_group_id, idempotencyKey, ...body } = input;
      return execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.messageGroups.resend(
          source_group_id,
          { ...body, mode: "NORMAL" },
          { idempotencyKey, signal },
        ),
      );
    },
  );
  server.registerTool(
    "list_saved_texts",
    {
      description:
        "Read one bounded page of the workspace's saved message texts. No automatic pagination and no default page size.",
      inputSchema: listSavedTextsInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.savedTexts.list(input, { signal }),
      ),
  );
  server.registerTool(
    "get_saved_text",
    {
      description:
        "Read one saved message text with its current version and attached media identifiers. An absent attachment is reported as the server reports it, not flattened into an empty list.",
      inputSchema: getSavedTextInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.savedTexts.get(input.saved_text_id, { signal }),
      ),
  );
  server.registerTool(
    "create_saved_text",
    {
      description:
        "MUTATING: store one reusable message text in the workspace. Requires explicit management opt-in and a caller-owned idempotencyKey. This stores a template only; it sends nothing and nothing is retried automatically.",
      inputSchema: createSavedTextInput,
      annotations: idempotentWrite,
    },
    (input, context) => {
      const { idempotencyKey, ...body } = input;
      return execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.savedTexts.create(body, { idempotencyKey, signal }),
      );
    },
  );
  server.registerTool(
    "update_saved_text",
    {
      description:
        "MUTATING: change the named fields of one saved message text with the caller's expected version. Requires explicit management opt-in and a caller-owned idempotencyKey. A patch that changes nothing and a stale version are both rejected by the server; never retry automatically.",
      inputSchema: updateSavedTextInput,
      annotations: idempotentWrite,
    },
    (input, context) => {
      const { saved_text_id, idempotencyKey, ...patch } = input;
      return execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.savedTexts.update(saved_text_id, patch, { idempotencyKey, signal }),
      );
    },
  );
  server.registerTool(
    "delete_saved_text",
    {
      description:
        "MUTATING: delete one saved message text with the caller's expected version. Requires explicit management opt-in and a caller-owned idempotencyKey. A successful call answers null: the server returns no body to read back, and the stored text is gone rather than archived. Nothing is retried automatically, and an uncertain result must be resolved by reading the saved text with get_saved_text (a deleted text is not found), never by deleting again.",
      inputSchema: deleteSavedTextInput,
      annotations: destructiveWrite,
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.savedTexts.remove(
          input.saved_text_id,
          { expected_version: input.expected_version },
          { idempotencyKey: input.idempotencyKey, signal },
        ),
      ),
  );
}
