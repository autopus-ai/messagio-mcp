import type { McpServer } from "@modelcontextprotocol/server";
import { MsgmcpError, type MsgmcpMemberClient } from "@messagio/sdk";
import * as z from "zod/v4";
import { memberTool, type MemberExecute } from "./member-tool-kit.js";

const ticketID = z.string().regex(/^[a-f0-9]{32}$/);
const preview = z.strictObject({
  ticket_id: ticketID,
  version: z.int().positive(),
  body: z.string().min(1).max(8000).refine(text =>
    text.trim().length > 0 && [...text].length <= 4000 &&
    !/[\p{Cc}\p{Cs}\p{Cf}]/u.test(text.replace(/\n/g, "")) &&
    !/[:/\\@<>]|[\p{L}\p{N}][.。]\p{L}|[A-Za-z0-9_-]{42,}/u.test(text.normalize("NFKC"))),
});

function assigned(ticket: { mine: boolean; status: string }): boolean {
  return ticket.mine === true && ticket.status === "ASSIGNED";
}

async function current(sdk: MsgmcpMemberClient, id: string, signal: AbortSignal) {
  const ticket = await sdk.customerInbox.get(id, { signal });
  if (ticket.id !== id || !assigned(ticket)) throw new MsgmcpError("validation", undefined, "ticket_unavailable");
  return ticket;
}

// The account inbox is a different resource. Never expose customer-supplied text,
// article content, draft text, guest handles or attachment references to the host.
export function registerMemberCustomerInboxTools(server: McpServer, execute: MemberExecute): void {
  const tool = memberTool(server, execute);
  tool(
    "get_customer_inbox_metrics",
    "Read workspace support aggregates for tickets opened in the last 24 hours. AI approvals are human-reviewed drafts. Null means unavailable. OWNER or ADMIN.",
    z.strictObject({}),
    false,
    async (sdk, _, signal) => sdk.customerInbox.metrics({ signal }),
  );
  tool(
    "list_customer_inbox_tickets",
    "Read my ASSIGNED customer conversations among the workspace's 100 most recent tickets. IDs, status and versions only. OWNER or ADMIN.",
    z.strictObject({}),
    false,
    async (sdk, _, signal) => {
      const { tickets } = await sdk.customerInbox.list({ signal });
      return { tickets: tickets.filter(assigned).map(({ id, version, status }) => ({ id, version, status })) };
    },
  );
  tool(
    "get_customer_inbox_ticket",
    "Read one assigned customer conversation's version, message authors, attachment presence and draft availability. Open the console to read content.",
    z.strictObject({ ticket_id: ticketID }),
    false,
    async (sdk, { ticket_id }, signal) => {
      const ticket = await current(sdk, ticket_id, signal);
      return {
        id: ticket.id,
        version: ticket.version,
        status: ticket.status,
        has_draft: ticket.draft !== "",
        messages: ticket.messages.map(({ author, attachment }) => ({ author, has_attachment: !!attachment })),
      };
    },
  );
  tool(
    "preview_customer_inbox_draft",
    "Preview supplied plain text locally for an assigned ticket at its current version with no existing draft. No links, attachments or secrets. Never saves or sends. A human must review in the console.",
    preview,
    false,
    async (sdk, { ticket_id, version, body }, signal) => {
      const ticket = await current(sdk, ticket_id, signal);
      if (ticket.version !== version || ticket.draft !== "" || ticket.draft_attachment ||
          ticket.ai_draft || ticket.messages.at(-1)?.author !== "customer") {
        throw new MsgmcpError("validation", undefined, "draft_unavailable");
      }
      return { ticket_id, version, body, saved: false, sent: false };
    },
  );
}
