import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-rcs-heads-schemas.js";
import {
  memberTool,
  type MemberExecute,
} from "./member-tool-kit.js";

// registerMemberRcsContentTools exposes head 81's content the way a member owns it: the
// auto-reply reads and the brand news reads, plus the four writes each of which a later write
// through a route the member owns puts back.
//
// Deliberate exclusions, each its own decision:
//   - No auto-reply deletion. It is terminal: the row stays readable as DELETED and there is
//     no restore route, so nothing the member owns puts it back.
//   - No publication and no retirement. Publishing exposes an entry to the brand's subscribers
//     and its only onward transition is retirement, which is itself terminal; neither is an
//     edit a later write reverses.
//   - No attachment intake. The request body is the image itself under image/jpeg or
//     image/png, which is not something this adapter can carry or a model can hold.
//   - No attachment byte read. The answer is the image itself, not a JSON document.
//   - No slot binding. A bound attachment is immutable: re-binding does not edit the pin, it
//     mints a new one and releases the old, and the released pin stays the only path to the
//     old bytes. That is a storage decision, not a content edit, so the caller is responsible
//     for making it in the console where it can see what it is releasing.
//   - No release of a pin, for the same reason: the released pin is the only remaining path to
//     the bytes, and re-binding is not an undo.
export function registerMemberRcsContentTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  const tool = memberTool(server, execute);

  tool(
    "list_rcs_auto_replies",
    "Read one page of the active auto-replies of one agency under one RCS connection. The limit is required: the route refuses a listing that states none and no page size is invented here. Each row carries its keyword, its reply text, its status, its row version and its live attachments with the slot, the asset reference and the sha256 digest of the bytes each names. `total` counts the agency's active auto-replies, not the rows on this page. Deleted auto-replies are not listed; read one by id to see its terminal status. Read-only.",
    schema.autoReplyListInput,
    false,
    (sdk, input, signal) =>
      sdk.rcsContent.listAutoReplies(
        input.connection_id,
        input.agency_id,
        { limit: input.limit, offset: input.offset },
        { signal },
      ),
  );
  tool(
    "get_rcs_auto_reply",
    "Read one auto-reply of one agency by id, including a deleted one: a deletion is terminal and the row stays readable with status DELETED, which is a different fact from a missing row. The answer carries the keyword the auto-reply answers, its reply text, its version and its live attachment pins. Read-only.",
    schema.autoReplyInput,
    false,
    (sdk, input, signal) =>
      sdk.rcsContent.autoReply(input.connection_id, input.agency_id, input.autoreply_id, {
        signal,
      }),
  );
  tool(
    "list_rcs_brand_news",
    "Read one page of one brand's news feed entries. The limit is required and no page size is invented here; `live` narrows the page to the entries that are not retired. Each row carries its title, body, exposure (DRAFT, PUBLISHED or RETIRED), version and live attachment pins. Exposure is the fact to report: a DRAFT is visible to nobody, and a RETIRED entry is terminal and never returns to live. Read-only.",
    schema.feedListInput,
    false,
    (sdk, input, signal) =>
      sdk.rcsContent.listNews(
        input.connection_id,
        input.brand_id,
        { limit: input.limit, offset: input.offset, live: input.live },
        { signal },
      ),
  );
  tool(
    "get_rcs_brand_news_entry",
    "Read one brand news entry by id, including a retired one: retirement is terminal and the row stays readable with exposure RETIRED. Never infer that an entry is visible from the fact that it exists - read its exposure. Read-only.",
    schema.feedEntryInput,
    false,
    (sdk, input, signal) =>
      sdk.rcsContent.newsEntry(input.connection_id, input.brand_id, input.feed_id, {
        signal,
      }),
  );
  tool(
    "create_rcs_auto_reply",
    "MUTATING: store one new auto-reply for one agency. Requires explicit management opt-in. It sends no message, submits nothing to the provider and reaches no subscriber: it stores the text that will answer one inbound keyword. The keyword must be unique among the agency's active auto-replies, and a clash is refused as a conflict rather than overwriting the existing one. The caller is responsible for the keyword and the reply text; both are stored as given. The route declares no idempotency key, so none is sent - on an uncertain outcome list the auto-replies rather than creating again, because a second create would be a second live auto-reply. A later update through the same route rewrites the text; the deletion is not exposed, because it is terminal.",
    schema.autoReplyFormInput,
    true,
    (sdk, input, signal) =>
      sdk.rcsContent.createAutoReply(
        input.connection_id,
        input.agency_id,
        {
          name: input.name,
          keyword: input.keyword,
          reply_text: input.reply_text,
        },
        { signal },
      ),
  );
  tool(
    "update_rcs_auto_reply",
    "MUTATING: replace one auto-reply whole, by id. Requires explicit management opt-in. The name, keyword and reply text are all replaced, so state every value you intend to keep - read the auto-reply first. It sends nothing and it is put back by a later write through this same route. A deleted auto-reply cannot be edited and is refused as a conflict. No idempotency key exists for this route; on an uncertain outcome read the auto-reply back instead of writing again.",
    schema.autoReplyUpdateInput,
    true,
    (sdk, input, signal) =>
      sdk.rcsContent.updateAutoReply(
        input.connection_id,
        input.agency_id,
        input.autoreply_id,
        {
          name: input.name,
          keyword: input.keyword,
          reply_text: input.reply_text,
        },
        { signal },
      ),
  );
  tool(
    "create_rcs_brand_news_entry",
    "MUTATING: store one new brand news entry. Requires explicit management opt-in. The entry is created as a DRAFT and is exposed to nobody: publishing it is a separate act that is deliberately not exposed here, because its only onward transition is a terminal retirement. It sends no message and reaches no subscriber. The caller is responsible for the title and the body; both are stored exactly as given. The route declares no idempotency key, so none is sent; on an uncertain outcome list the feed rather than creating again.",
    schema.feedFormInput,
    true,
    (sdk, input, signal) =>
      sdk.rcsContent.createNewsEntry(
        input.connection_id,
        input.brand_id,
        { title: input.title, body: input.body },
        { signal },
      ),
  );
  tool(
    "update_rcs_brand_news_entry",
    "MUTATING: replace one brand news entry's title and body whole, by id. Requires explicit management opt-in. Both values are replaced, so state what you intend to keep - read the entry first. A retired entry cannot be edited and is refused as a conflict; a published one can, and the edit is visible to the brand's subscribers, so treat it as published copy rather than a draft. No idempotency key exists for this route; on an uncertain outcome read the entry back instead of writing again.",
    schema.feedUpdateInput,
    true,
    (sdk, input, signal) =>
      sdk.rcsContent.updateNewsEntry(
        input.connection_id,
        input.brand_id,
        input.feed_id,
        { title: input.title, body: input.body },
        { signal },
      ),
  );
}
