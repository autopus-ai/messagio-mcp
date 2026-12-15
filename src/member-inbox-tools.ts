import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-inbox-schemas.js";
import { withoutMintedURLs } from "./support-attachments.js";
import {
  memberTool,
  type MemberExecute,
} from "./member-tool-kit.js";

// registerMemberInboxTools exposes the account inbox and the member's own support inquiries.
// Deliberate exclusions: archiving an inbox notice and archiving an inquiry. Both are one-way
// in the member surface - no route un-archives either - so neither is offered to a tool caller.
// The operator claim and reply routes are an operator surface and are absent from the SDK.
export function registerMemberInboxTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  const tool = memberTool(server, execute);

  tool(
    "list_account_inbox",
    "Read one bounded page of the signed-in account's notice inbox, newest page first. The reported unread count covers this page only and is not an account-wide total. No automatic pagination.",
    schema.inboxListInput,
    false,
    (sdk, p, signal) => sdk.accountInbox.list(p, { signal }),
  );
  tool(
    "get_account_inbox_notice",
    "Read one notice of the signed-in account by its id. An operator notice reports its category and workspace; a recipient notice carries neither. Read-only: the notice is not marked read here.",
    schema.inboxNoticeInput,
    false,
    (sdk, p, signal) =>
      sdk.accountInbox.get(p.notification_id, { signal }),
  );
  tool(
    "get_account_inbox_read_cutoff",
    "Read the account's stored bulk-read cutoff anchor, or null when the account has none. This anchor is the required input of mark_account_inbox_read_all; it is never guessed.",
    schema.noInput,
    false,
    (sdk, _p, signal) => sdk.accountInbox.readAllCutoff({ signal }),
  );
  tool(
    "mark_account_inbox_notice_read",
    "MUTATING: mark one notice of the signed-in account read. Requires explicit management opt-in. The route declares no idempotency key and marking an already-read notice is a no-op, so nothing is minted and nothing is retried. The notice itself is never modified or removed.",
    schema.inboxNoticeInput,
    true,
    (sdk, p, signal) =>
      sdk.accountInbox.markRead(p.notification_id, { signal }),
  );
  tool(
    "mark_account_inbox_read_all",
    "MUTATING: mark one page of the account's notices read behind a caller-supplied cutoff anchor. Requires explicit management opt-in. Reports how many were marked and the anchor for the next page; walk it yourself, nothing is paged automatically. No notice is removed.",
    schema.inboxReadAllInput,
    true,
    (sdk, p, signal) => sdk.accountInbox.markAllRead(p, { signal }),
  );
  // Every support read carries attachments. The minted download URL is stripped from the tool
  // result: an attachment is described by id, content type, byte size and creation time, and a
  // caller that needs the bytes reads the inquiry through the member surface, which mints a
  // fresh, time-limited URL per read.
  tool(
    "list_support_inquiries",
    "Read one bounded page of the member's own live support inquiries in the configured workspace, optionally narrowed to one status. Own account only; a live inquiry carries no retention reason. No operator reply authority. Attachments are reported by id, content type and byte size; no download URL is returned, because a download URL is a short-lived credential.",
    schema.supportListInput,
    false,
    async (sdk, p, signal) =>
      withoutMintedURLs(await sdk.support.list(p, { signal })),
  );
  tool(
    "get_support_inquiry",
    "Read one of the member's own support inquiries with its replies, its attachments and its current version. Own account only. The version is what an edit must carry; it is not incremented here. Attachments are reported by id, content type and byte size; no download URL is returned, because a download URL is a short-lived credential.",
    schema.supportInquiryInput,
    false,
    async (sdk, p, signal) =>
      withoutMintedURLs(await sdk.support.get(p.support_id, { signal })),
  );
  // The upload target route is deliberately not a tool: its whole answer is an upload URL, a
  // credential the agent would hold and could persist. An agent that must attach a file asks
  // the human to obtain the target and supply the resulting object key here.
  tool(
    "create_support_inquiry",
    "MUTATING: open one support inquiry for the member's own account with the exact body given, preserved verbatim, optionally carrying up to five already-uploaded attachments. Requires explicit management opt-in. Each attachment is an object key a member-side upload target already issued together with the content type and byte size of the uploaded object; this tool never requests an upload target and never uploads bytes. The route declares no idempotency key, so nothing is minted and nothing is retried: read the inquiry list after an uncertain result rather than submitting again.",
    schema.supportCreateInput,
    true,
    async (sdk, p, signal) =>
      withoutMintedURLs(
        await sdk.support.create(
          p.attachments === undefined
            ? { body: p.body }
            : { body: p.body, attachments: p.attachments },
          { signal },
        ),
      ),
  );
  tool(
    "update_support_inquiry",
    "MUTATING: replace the body of the member's own inquiry at an expected version. Requires explicit management opt-in. The route carries no attachment input, so an attachment already on the inquiry is neither replaced nor removed here. The server accepts the edit only while the inquiry is unassigned and in STANDBY, and rejects a stale version; never retry automatically.",
    schema.supportUpdateInput,
    true,
    async (sdk, p, signal) =>
      withoutMintedURLs(
        await sdk.support.update(
          p.support_id,
          { body: p.body, expected_version: p.expected_version },
          { signal },
        ),
      ),
  );
}
