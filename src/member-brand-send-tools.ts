import { McpServer } from "@modelcontextprotocol/server";
import { type BrandMessageGroupInput } from "@messagio/sdk";
import * as schema from "./member-brand-send-schemas.js";
import {
  memberTool,
  type MemberExecute,
  readOnly,
} from "./member-tool-kit.js";

// A charged send has no inverse, so it is declared destructive; the caller's key makes a
// repeat of the same request a replay, which is what idempotent states.
const spending = { ...readOnly, readOnlyHint: false, destructiveHint: true };

const rules =
  "Every brand message is advertising and is refused between 20:50 and 08:01 KST. Targeting I reaches channel friends only; M and N reach marketing-consented users (N excludes channel friends) and require an approved non-friend advertising channel application, the workspace 080 unsubscribe number and a consent_reference. Only APPROVED TEXT brand templates are sendable. " +
  "An explicit caller-owned idempotencyKey is required: repeating the same key and body returns the stored acceptance with replayed true and holds nothing twice; the same key with a different body is refused. Each accepted message holds one unit, captured only when the message is confirmed delivered and released on a confirmed failure. Accepted is not delivered, and acceptance_unknown means the send must never be resubmitted under a new key - read the message instead. No automatic retry.";

// registerMemberBrandSendTools exposes the head-105 Kakao brand message send: the two charged
// writes behind the management opt-in, and the reads that settle what they did.
//
// The two writes are the second deliberate exception to "every exposed mutation has an inverse
// the member owns", on the same terms as the RCS send: a closed request, the management opt-in,
// the caller's own idempotency key, and a description that states first that it spends money.
// Nothing here retries, cancels a message or a group, or chooses a template, a sender, an
// audience or a consent reference for the caller.
export function registerMemberBrandSendTools(server: McpServer, execute: MemberExecute): void {
  const tool = memberTool(server, execute, spending);

  tool(
    "send_kakao_brand_message",
    "MUTATING: accept one Kakao brand message for one recipient. THIS SPENDS MONEY. " + rules,
    schema.brandSendInput,
    true,
    (sdk, { idempotencyKey, ...send }, signal) =>
      sdk.kakaoBrandMessages.send(send, { idempotencyKey, signal }),
  );
  tool(
    "create_kakao_brand_message_group",
    "MUTATING: accept one Kakao brand message group of up to 1000 messages, naming exactly one of recipients (unique) or a confirmed audience_snapshot_id (whose template must declare no #{variables}). THIS SPENDS MONEY for every message. " + rules,
    schema.brandGroupInput,
    true,
    (sdk, { idempotencyKey, ...group }, signal) =>
      // The schema's refinement already proved exactly one audience is named, which the
      // SDK's input type states as a union the inferred object type cannot express.
      sdk.kakaoBrandMessages.createGroup(group as BrandMessageGroupInput, { idempotencyKey, signal }),
  );
  tool(
    "list_kakao_brand_messages",
    "Read one bounded page of the member workspace's Kakao brand messages with their status, charge state and fallback state. Recipients are reported only as the server's mask. No automatic pagination. Read-only.",
    schema.brandListInput,
    false,
    (sdk, query, signal) => sdk.kakaoBrandMessages.list(query, { signal }),
  );
  tool(
    "get_kakao_brand_message",
    "Read one Kakao brand message: its status, the hold's state (held, captured on confirmed delivery, released on confirmed failure, or expired with nothing charged), the fallback state and the 080 unsubscribe number for M and N. Local runs go through a simulator and prove no real delivery. Read-only.",
    schema.brandMessageInput,
    false,
    (sdk, { message_id }, signal) => sdk.kakaoBrandMessages.get(message_id, { signal }),
  );
  tool(
    "list_kakao_brand_message_groups",
    "Read one bounded page of the member workspace's Kakao brand message groups with their per-status counts. No automatic pagination. Read-only.",
    schema.brandListInput,
    false,
    (sdk, query, signal) => sdk.kakaoBrandMessages.listGroups(query, { signal }),
  );
  tool(
    "get_kakao_brand_message_group",
    "Read one Kakao brand message group with its per-status counts and its messages, each reported by mask only. Read-only.",
    schema.brandGroupReadInput,
    false,
    (sdk, { group_id }, signal) => sdk.kakaoBrandMessages.getGroup(group_id, { signal }),
  );
}
