import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import {
  type MemberExecute,
  readOnly,
} from "./member-tool-kit.js";

// Both reads declare no parameters: a member may only ask about the workspace its session is
// scoped to, so there is nothing to narrow and nothing to default.
const noInput = z.strictObject({});

// registerMemberSettlementTools exposes the member half of the settlement family: the monthly
// statements of the caller's own workspace and the expiry schedule of its purchased balance.
//
// Deliberate exclusions, stated rather than implied:
//   - No operator settlement row is exposed. The per-period operator read, the close and the
//     reopen are operator routes a member session cannot reach, and none is invented here.
//     A member therefore sees an unlock as the REOPENED state and the reopen count on its own
//     statement, never as the operator's reason or the balance the unlock discarded.
//   - Neither tool moves money and neither retires an expired lot; the scheduled sweep does
//     that, so a safe read stays a safe read.
//   - Neither answer is stored by this adapter.
export function registerMemberSettlementTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  server.registerTool(
    "list_settlement_periods",
    {
      description:
        "Read this member workspace's monthly settlement statements: for each period the opening purchased and granted balances, the payments, grants, usage, refund net, retained refund fee and expiry of both buckets, the closing balances, the state (OPEN, CLOSED or REOPENED), the reopen count and the row version. Every amount is an integer count of whole KRW and none is rounded, scaled or summed by the client; the closing balance is checked to equal the opening balance plus the period's own movements, and a statement that does not balance is refused rather than reported. The operator's reopening reasons are not here. Read-only; the answer is not stored.",
      inputSchema: noInput,
      annotations: readOnly,
    },
    (_input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.settlement.periods({ signal }),
      ),
  );
  server.registerTool(
    "get_purchased_balance_expiry",
    {
      description:
        "Read when this member workspace's purchased balance dies: the spendable purchased balance, the five-year expiry term, the thirty-day notice lead, the soonest expiry instant, and every remaining lot with its charge reference, charged amount, remaining amount, charge instant, expiry instant and whether its one pre-expiry notice has been sent. Lots are listed soonest death first, which is the order the balance is spent in. The spendable balance counts unexpired lots only, so it is deliberately not the sum of the listed lots. Read-only: nothing here retires a lot, which the scheduled sweep does; the answer is not stored.",
      inputSchema: noInput,
      annotations: readOnly,
    },
    (_input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.settlement.purchasedBalanceExpiry({ signal }),
      ),
  );
}
