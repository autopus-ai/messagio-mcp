import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-heads-84-88-schemas.js";
import {
  type MemberExecute,
  readOnly,
} from "./member-tool-kit.js";

// registerMemberAdChannelTools exposes the part of heads 84 and 87 that belongs in an agent
// surface: the three reads that answer whether a non-friend advertising audience may be
// addressed and which unsubscribe number such a send is required to carry.
//
// THE APPLICATION SUBMISSION IS DELIBERATELY ABSENT, and the reason is not squeamishness. It
// is a self-declaration to a vendor: the member states a friend count this product does not
// measure and a last-send instant, and names evidence documents an agent never saw. The
// application is recorded PENDING before the vendor edge is touched, and there is no
// withdrawal route at all - only an operator decision ends it - so a call an agent made on a
// guessed count could not be taken back by the member or by the agent. Reading the state, the
// named policy gaps and the eligibility is what an agent needs; applying is the member's
// own act.
//
// NO POLICY VALUE IS EVER SUPPLIED HERE. When the deployment has stated no friend-count floor,
// recency window, document set, retention period or approval intake, the application read
// names exactly those gaps and the submission route refuses with its own code. This adapter
// reports the gaps; it never fills one in with a plausible number.
export function registerMemberAdChannelTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  server.registerTool(
    "get_kakao_ad_channel_application",
    {
      description:
        "Read the Kakao non-friend advertising channel application of one Kakao send profile: its state (UNAVAILABLE, NOT_REQUESTED, PENDING, APPROVED or REJECTED), the advertising flag derived from APPROVED and from nothing else, the version, the attached evidence documents, the decision facts when one has been made, and `policy_gaps` - the user decisions this deployment has not stated yet. A non-empty `policy_gaps` means applying would be refused rather than defaulted: report those names, and never propose a friend-count floor, a recency window, a required document set, a retention period or an approval intake in their place. Applying is not exposed, because it is a self-declaration to the vendor with no withdrawal route; the member submits it. Read-only.",
      inputSchema: schema.adChannelInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.kakaoAdChannel.application(input.profile_id, { signal }),
      ),
  );
  server.registerTool(
    "get_kakao_ad_channel_eligibility",
    {
      description:
        "Ask whether one Kakao send profile may address a stated audience: FRIEND, NON_FRIEND, FRIEND_THEN_NON_FRIEND or FRIEND_GROUP_BROADCAST. State the audience you mean - nothing is defaulted, because the answer differs per audience. An eligible answer always carries the unsubscribe number that justified it, which a non-friend send is required to carry; an ineligible answer always names its reason (application_not_approved, unsubscribe_number_unresolved or audience_not_governed_here) and carries no number. If the unsubscribe number cannot be resolved the route refuses with its own code rather than answering 'not eligible' - that is a missing issuance, not a denied permission. This answer gates nothing by itself: no send path in this product is authored from it. Read-only.",
      inputSchema: schema.adChannelEligibilityInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.kakaoAdChannel.eligibility(input.profile_id, input.audience, {
          signal,
        }),
      ),
  );
  server.registerTool(
    "get_block_call_number",
    {
      description:
        "Read the 080 unsubscribe number this workspace holds, with its state (ASSIGNED or RELEASED) and its source. CHECK THE SOURCE BEFORE PUBLISHING IT: SYNTHETIC is a fixture number no carrier allocated and no IVR would answer, so it must never be printed in an advertisement as an opt-out line; only PROVIDER is a real number. No PIN is part of this answer and no route reads one - a stored PIN is a value the product holds, not a secret any caller verifies, and only the provider's IVR can accept or reject what a caller keys in. A workspace that holds no number is refused with block_call_no_assigned_number rather than answered with an empty number; claiming, releasing and rotating are operator acts, because each allocates or disposes of a carrier resource somebody pays for per number and per minute. Read-only.",
      inputSchema: schema.blockCallInput,
      annotations: readOnly,
    },
    (_input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.blockCall.heldNumber({ signal }),
      ),
  );
}
