import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-recharge-schemas.js";
import {
  memberTool,
  type MemberExecute,
} from "./member-tool-kit.js";

// registerMemberRechargeTools exposes the member auto-recharge setting and its attempt
// history. The two reads are open; the single write is a preference change gated by the
// management opt-in and by the caller's own idempotency key.
//
// Deliberate exclusions: nothing here can charge a stored instrument. The member surface has
// no route that runs, retries or settles an auto-recharge attempt, and none is invented; a
// debit only ever happens on the server's own schedule. Turning the setting ON arms that
// schedule rather than charging, and the description says so. A credit-failed attempt is
// terminal and awaits manual reconciliation, so no tool offers to repeat it.
export function registerMemberRechargeTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  const tool = memberTool(server, execute);

  tool(
    "get_auto_recharge_settings",
    "Read the member workspace's auto-recharge setting: whether it is ON, OFF or SUSPENDED, the suspension reason when it is suspended, the whole-KRW minimum balance and charge amount, whether a charge is in flight, and the stored version. Read-only; it charges nothing.",
    schema.noInput,
    false,
    (sdk, _input, signal) => sdk.autoRecharge.get({ signal }),
  );
  tool(
    "list_auto_recharge_attempts",
    "Read the auto-recharge attempt history: each attempt's retry group, attempt count, funding order, payment method, whole-KRW amount, state and provider result, plus the next scheduled attempt when one exists. A CREDIT_FAILED attempt took the money without crediting the balance: it is terminal, awaits manual reconciliation and must never be treated as retryable. Read-only.",
    schema.noInput,
    false,
    (sdk, _input, signal) => sdk.autoRecharge.listAttempts({ signal }),
  );
  tool(
    "replace_auto_recharge_settings",
    "MUTATING: replace the auto-recharge setting at an expected version. Requires explicit management opt-in and a caller-owned idempotencyKey. Turning it ON arms the server's own schedule against an already stored payment method; it starts no charge here and no amount is rescaled. A SUSPENDED state cannot be written: only the runtime suspends. If the result is uncertain, read the setting back rather than sending this again.",
    schema.autoRechargeReplaceInput,
    true,
    (sdk, input, signal) =>
      sdk.autoRecharge.replace(
        {
          status: input.status,
          minimum_balance_krw: input.minimum_balance_krw,
          charge_amount_krw: input.charge_amount_krw,
          expected_version: input.expected_version,
        },
        { idempotencyKey: input.idempotencyKey, signal },
      ),
  );
}
