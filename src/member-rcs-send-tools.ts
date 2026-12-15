import { McpServer, type CallToolResult } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import {
  rcsGroupInput,
  rcsSendInput,
} from "./member-rcs-send-schemas.js";
import {
  type MemberExecute,
  type Annotations,
  type ToolContext,
} from "./member-tool-kit.js";

export { rcsGroupInput, rcsSendInput } from "./member-rcs-send-schemas.js";

const spending: Annotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: true,
};

const unknownRule =
  "Accepted is not delivered, and an unknown outcome must never be resubmitted under a new key: the message may already be on its way - read the message status instead. No automatic retry.";
const fallbackRule =
  " An optional fallback {type SMS|LMS, sender_id?, title? (LMS only), body} is an SMS/LMS substitute that may use the send's #{variables}: it is sent as its own separately charged message only once the RCS message is confirmed not delivered (a FAILED provider report with a permanent rejection code, a provider refusal, or an attempt proven never made), never on an unknown outcome or another failure code, at most once; an advertising send's fallback is advertising too. 400 rcs_fallback_unavailable where the deployment keeps no fallbacks, 400 fallback_invalid when the rendered text breaks the SMS/LMS rules; nothing is accepted then.";

// registerMemberRcsSendTools exposes the RCS acceptance rows, the sends behind the management
// opt-in like every other member mutation. The unit rate (RCS03) is an owner's or admin's at the
// console (the member money rule), so no key-held tool reads it. The sends are the only tools in the member surface that spend money, which is why their
// descriptions say so first.
//
// Deliberate exclusions, stated rather than implied:
//   - Nothing here retries. An unknown provider outcome is reported as its own flag.
//   - No brand, chatbot, template or certificate act is exposed here; those are the RCS
//     administration tools, and none of them sends.
//   - No operator reservation execute or cancel is reachable from a member tool.
export function registerMemberRcsSendTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  // The server's typed overload wants a raw shape; these inputs are refined objects, so the
  // registration is narrowed once here rather than loosened at the handler.
  const register = server.registerTool.bind(server) as unknown as <T>(
    name: string,
    config: { description: string; inputSchema: z.ZodType<T>; annotations: Annotations },
    handler: (input: T, context: ToolContext) => Promise<CallToolResult>,
  ) => void;
  register(
    "send_rcs_message",
    {
      description:
        "MUTATING: accept one RCS message for a registered and approved brand. THIS SPENDS MONEY: an accepted send is charged, and nothing here can put it back. An explicit caller-owned idempotencyKey is required and is the only thing that makes the send exactly once: the route makes at most one provider attempt per key, and repeating the same key returns the already accepted message with replayed true and makes no second attempt. A template send names both messagebase_id and the product_code its brand is approved for, carries variables for the template's string parameters and no body (the server renders it from the approved template); a free-text send carries body and names neither. provider_accepted is true only for a confirmed provider receipt; provider_outcome_unknown true means the outcome is unknown and the send must never be resubmitted under a new key - read the message status instead. No automatic retry. A fallback is refused together with scheduled_at." +
        fallbackRule,
      inputSchema: rcsSendInput,
      annotations: spending,
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, (sdk, signal) => {
        const { idempotencyKey, ...send } = input;
        return sdk.rcsMessages.send(send, { idempotencyKey, signal });
      }),
  );
  register(
    "send_rcs_message_group",
    {
      description:
        "MUTATING: accept one RCS message per recipient (1 to 100 unique recipients, or audience_snapshot_id: a confirmed address-book or segment snapshot of at most 100 numbers, expanded by the server, with no variables in the template or the fallback) under one caller-owned idempotencyKey. THIS SPENDS MONEY: every accepted recipient is charged. Each recipient's message is derived from the key and the recipient, so repeating the same key and the same body is a safe recheck: recipients already accepted come back replayed with no second attempt, and recipients the server did not reach (failure not_attempted) are accepted on that recheck. Per-recipient status: accepted (provider took it), rejected (refused before sending, not charged), unknown, replayed, not_accepted (with failure insufficient_funds, not_attempted or unavailable). " +
        unknownRule +
        fallbackRule,
      inputSchema: rcsGroupInput,
      annotations: spending,
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, (sdk, signal) => {
        const { idempotencyKey, ...group } = input;
        return sdk.rcsMessages.sendGroup(group, { idempotencyKey, signal });
      }),
  );
}
