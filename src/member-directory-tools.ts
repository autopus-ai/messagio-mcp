import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-directory-schemas.js";
import {
  memberTool,
  type MemberExecute,
  destructiveWrite,
} from "./member-tool-kit.js";

// registerMemberDirectoryTools exposes the reservation dashboard, the Kakao profile reads, the
// Alimtalk and 네이버 톡톡 message histories and the workspace sender directory, including the retirement pair
// whose two routes are exact inverses of each other. Deliberate exclusions: the Kakao profile
// registration handshake and sender creation, because neither can be withdrawn through any
// member route, and the OAuth consent preview and decision, which mint a credential for a
// browser flow the member must drive.
export function registerMemberDirectoryTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  const tool = memberTool(server, execute);

  tool(
    "get_reservation_dashboard",
    "Read the member workspace's reservation aggregate for the server's own workspace day: per-state counts plus today's scheduled and pending totals. The repeat-round and split-batch counters are absent when those capabilities are not selected, which is not the same as zero.",
    schema.noInput,
    false,
    (sdk, _p, signal) => sdk.reservationDashboard.get({ signal }),
  );
  tool(
    "list_kakao_profiles",
    "Read one bounded page of the member workspace's registered Kakao profiles with their channel id and state. SYNTHETIC_REGISTERED is reported as given. No automatic pagination; registration is not offered by any tool.",
    schema.profileListInput,
    false,
    (sdk, p, signal) => sdk.kakaoProfiles.list(p, { signal }),
  );
  tool(
    "get_kakao_profile",
    "Read one registered Kakao profile of the member workspace by its id. Read-only: no profile is created, re-registered or bound to a channel here.",
    schema.profileInput,
    false,
    (sdk, p, signal) => sdk.kakaoProfiles.get(p.profile_id, { signal }),
  );
  tool(
    "list_alimtalk_messages",
    "Read one bounded page of the member workspace's Alimtalk message history inside the caller's own window, which is required: from is inclusive, to is exclusive and the range may not exceed 31 days. Recipients are reported only as the server's mask. No automatic pagination and no frozen export across pages.",
    schema.alimtalkListInput,
    false,
    (sdk, p, signal) => sdk.alimtalkMessages.list(p, { signal }),
  );
  tool(
    "list_navertalk_messages",
    "Read one bounded page of the member workspace's 네이버 톡톡 스마트알림 message history inside the caller's own window, which is required: from is inclusive, to is exclusive and the range may not exceed 31 days. Recipients are reported only as the server's mask; a failed message carries its normalized failure reason and any SMS/LMS fallback. No automatic pagination and no frozen export across pages. Sending is not offered by this local tool.",
    schema.navertalkListInput,
    false,
    (sdk, p, signal) => sdk.navertalkMessages.list(p, { signal }),
  );
  tool(
    "list_workspace_senders",
    "Read one bounded page of the member workspace's sender directory: masked number, registration status, review state and effective state with their versions. Display name, default flag and lifecycle appear only where the workspace has those capabilities; an absent group means the capability is off, not an empty or active value. Optionally narrowed to one lifecycle. No automatic pagination. Sender registration is not offered by any tool.",
    schema.senderListInput,
    false,
    (sdk, p, signal) => sdk.senders.list(p, { signal }),
  );
  tool(
    "get_workspace_sender",
    "Read one sender of the member workspace by its id, with the versions a later compare-and-set must carry. Never returns the full sender number, only the server's mask.",
    schema.senderInput,
    false,
    (sdk, p, signal) => sdk.senders.get(p.sender_id, { signal }),
  );
  tool(
    "list_workspace_sender_history",
    "Read one bounded page of a workspace sender's review history: the operation, its reason when the server states one, and the states each policy version left behind. Read-only audit trail.",
    schema.senderHistoryInput,
    false,
    (sdk, p, signal) => {
      const { sender_id, ...query } = p;
      return sdk.senders.history(sender_id, query, { signal });
    },
  );
  tool(
    "retire_workspace_sender",
    "MUTATING: retire one workspace sender at an expected lifecycle version. Requires explicit management opt-in. The server refuses a sender that is the workspace default or still carries active reservations, and rejects a stale version; never retry automatically. This is reversible by re_register_workspace_sender and destroys no registration evidence.",
    schema.senderLifecycleInput,
    true,
    (sdk, p, signal) =>
      sdk.senders.retire(
        p.sender_id,
        { expected_version: p.expected_version },
        { signal },
      ),
    destructiveWrite,
  );
  tool(
    "re_register_workspace_sender",
    "MUTATING: return one retired workspace sender to active at an expected lifecycle version. Requires explicit management opt-in. This is the exact inverse of retire_workspace_sender; a stale version is rejected by the server and nothing is retried.",
    schema.senderLifecycleInput,
    true,
    (sdk, p, signal) =>
      sdk.senders.reRegister(
        p.sender_id,
        { expected_version: p.expected_version },
        { signal },
      ),
  );
}
