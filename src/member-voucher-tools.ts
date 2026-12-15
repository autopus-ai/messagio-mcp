import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-voucher-schemas.js";
import {
  memberTool,
  type MemberExecute,
} from "./member-tool-kit.js";

// registerMemberVoucherTools exposes the member half of the voucher surface: the granted-credit
// read, and the two redemption phases of a coupon code the member already holds, both behind
// the management opt-in.
//
// Deliberate exclusions, stated rather than implied:
//   - No operator voucher route is exposed. Minting a voucher, listing minted vouchers and
//     deactivating a voucher or a single coupon all create or destroy spendable credit, and
//     none of them is reachable from a member session in the first place.
//   - No promotion route is exposed at all. Promotion events, rewards, entries and payouts are
//     an operator console surface; a member session cannot reach one, and no tool invents one.
//   - Registration and use are two tools, not one tool with a phase argument. Use is the phase
//     that grants money, so it cannot be reached by a model that meant to register.
//   - The route declares no idempotency key, so none is sent or minted. An uncertain outcome is
//     reported and the caller reads the bucket back; it is never sent again.
export function registerMemberVoucherTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  const tool = memberTool(server, execute);

  tool(
    "get_granted_credit",
    "Read the member workspace's granted-credit bucket: the whole-KRW balance, and each lot with its reason (VOUCHER_CREDIT or PROMOTION_REWARD), its original and remaining whole-KRW amount, and its own expiry date. Granted credit is NOT purchased balance: it is never refundable, and it is spent before purchased balance, so it cannot outlive its own expiry at the customer's expense. Each lot expires on its own date, so the bucket can shrink without anything being spent. Read-only; no amount is rescaled.",
    schema.noInput,
    false,
    (sdk, _input, signal) => sdk.vouchers.grantedCredit({ signal }),
  );
  tool(
    "register_voucher_coupon",
    "MUTATING: register a coupon code the member already holds, claiming it for this workspace. Requires explicit management opt-in. This is the first of two phases and it grants no credit; it only claims the code, and the answer is the claimed coupon with its state. The code is accepted in any case and with spaces or hyphens, and is normalised to twelve uppercase alphanumerics before the request; a code that cannot be one is refused here under its own error code. A code that is already registered, already used or withdrawn is refused by the server as a redemption conflict. No idempotency key exists for this route: if the outcome is uncertain, read the coupon state back by attempting registration again rather than assuming it failed.",
    schema.voucherCodeInput,
    true,
    (sdk, input, signal) => sdk.vouchers.register(input.code, { signal }),
  );
  tool(
    "use_voucher_coupon",
    "MUTATING: spend a coupon this workspace has already registered. Requires explicit management opt-in. This is the phase that grants money: it creates a granted-credit lot with its own expiry and returns the whole granted-credit bucket. That credit is not refundable and is spent before purchased balance. The code is normalised exactly as for registration. A coupon that is not registered to this workspace, is already used, or whose voucher expired is refused by the server as a redemption conflict. The route declares no idempotency key, so none is sent; if the outcome is uncertain, read the bucket with get_granted_credit rather than calling this again.",
    schema.voucherCodeInput,
    true,
    (sdk, input, signal) => sdk.vouchers.use(input.code, { signal }),
  );
}
