import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-rcs-heads-schemas.js";
import {
  type MemberExecute,
  idempotentWrite,
  readOnly,
} from "./member-tool-kit.js";

// registerMemberRecipientFileTools exposes head 82 as the part that belongs in an agent
// surface: reading the evidence a member uploaded and the parse derived from it, composing the
// input a resend would name, restoring one, and reading a restoration back.
//
// NOTHING HERE SENDS. A restored input is an input: it spends nothing, reaches no provider and
// carries no schedule. Sending is a separate, explicit act on the channel's own acceptance
// row, which is exposed as its own tool with its own idempotency key.
//
// Two rows are deliberately absent:
//   - No upload. The intake carries the file itself inline as base64, up to a megabyte of
//     personal recipient data, so a tool call would put every recipient's number into the
//     transcript and the stored evidence would be attributed to the member who never saw it.
//     Uploading is the member's own act; this adapter reads the parse that results from it.
//   - No download. It answers the whole stored file inline, which is the same recipient list
//     in the same transcript. Read the file metadata instead: it states the row count and the
//     variable columns the parse found, which is what a caller needs to reason about it.
export function registerMemberRecipientFileTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  server.registerTool(
    "get_recipient_file",
    {
      description:
        "Read one uploaded recipient file and the parse derived from it: the file id, the parse id, the channel (KAKAO or RCS), the byte size, the content digest, the original file name, the content type, who uploaded it and when, when it expires, the row count and the variable column names the parse found. No recipient is part of this answer - only the count and the column names - so it is the safe way to reason about a file. The upload itself is not exposed: the caller is responsible for uploading the file, because the intake carries the file inline and the evidence is recorded against the uploader. A file is content-addressed, so re-uploading identical bytes answers this same file id with a new parse id. Read-only.",
      inputSchema: schema.recipientFileInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.recipientFiles.file(input.file_id, { signal }),
      ),
  );
  server.registerTool(
    "get_recipient_file_restore",
    {
      description:
        "Read one restoration back by id, unchanged: the restore id, who restored it and when, the row count, the input it rebuilt, its recipient rows with their variables, every resource the original send named that is no longer available, and `sendable`. Restoring again would mint a new restoration, so read this instead of restoring twice. `sendable` is false whenever any named resource is gone, and the missing ones are listed rather than dropped or substituted - never send around a missing resource by choosing a replacement. This answer carries recipient numbers: do not repeat them beyond what the caller asked for. Read-only.",
      inputSchema: schema.recipientRestoreReadInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.recipientFiles.restore(input.restore_id, { signal }),
      ),
  );
  server.registerTool(
    "create_recipient_file_input",
    {
      description:
        "MUTATING: record the input a send would name against one parse of one uploaded recipient file. Requires explicit management opt-in. It sends nothing, charges nothing and reaches no provider: it records which group, template, fallback, brand, chatbot, message base or product code the send would use, and every identifier beyond the parse and the channel is recorded exactly as stated rather than resolved. Kakao names its original send group; RCS names its connection and brand. The caller is responsible for those identifiers being the right ones - a wrong identifier is recorded, not refused. The route declares no idempotency key, so none is sent; on an uncertain outcome nothing is spent, but a second call records a second input.",
      inputSchema: schema.recipientInputComposeInput,
      annotations: idempotentWrite,
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.recipientFiles.composeInput(input, { signal }),
      ),
  );
  server.registerTool(
    "restore_recipient_file_input",
    {
      description:
        "MUTATING: rebuild the input of one recorded resend and record the restoration. Requires explicit management opt-in. IT DOES NOT SEND: it spends nothing, reaches no provider and carries no schedule, and the value it answers has no send capability of any kind - composing an actual send is a separate, explicit act on the channel's own acceptance row, with its own idempotency key. The answer names every resource the original send no longer has, and `sendable` is false whenever any of them is gone; that is a report, not an obstacle to work around by substituting another resource. It carries the recipient rows, so treat the answer as personal data. The caller is responsible for deciding whether a restoration with a missing resource is worth composing a send from at all. Restoring again mints a new restoration rather than replaying this one, so on an uncertain outcome read it back with get_recipient_file_restore.",
      inputSchema: schema.recipientRestoreInput,
      annotations: idempotentWrite,
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.recipientFiles.restoreInput(input.input_id, { signal }),
      ),
  );
}
