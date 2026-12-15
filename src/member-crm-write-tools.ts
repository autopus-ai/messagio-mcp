import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-crm-write-schemas.js";
import {
  memberTool,
  type MemberExecute,
} from "./member-tool-kit.js";

// Every write here is repeatable without a second effect: a create replays under its key, an
// update is a compare-and-swap on the version read, and a tag write is idempotent by state.

// registerMemberCrmWriteTools gives an agent head 119's four CRM writes over the member routes:
// save and edit a segment, create a tag and add or remove one tag on up to 1000 profiles. Each is
// a mutation behind the explicit management opt-in (MSGMCP_MCP_MANAGEMENT_ENABLED), under the
// member's own authority.
//
// Deliberately absent: deleting a segment or tag, consent writes, imports and the frequency
// policy stay console acts a person makes. A segment is only a saved condition: nothing is sent
// to it until a person starts a send or activates a workflow that names it.
export function registerMemberCrmWriteTools(server: McpServer, execute: MemberExecute): void {
  const tool = memberTool(server, execute);

  tool(
    "crm_create_segment",
    "MUTATING: save a CRM segment (a named condition tree over tags, groups, dates, events, attributes, last-seen and consent; ids, enums and dates only) under your own idempotency_key. Requires explicit management opt-in and OWNER, ADMIN or DEVELOPER. Saving sends nothing. Count the condition first with crm_count_segment. An invalid tree is refused crm_segment_invalid; a name in use crm_duplicate. After an uncertain result, read crm_list_segments before retrying with the same key.",
    schema.crmCreateSegmentInput,
    true,
    (sdk, { idempotency_key, ...input }, signal) =>
      sdk.crm.createSegment(input, { idempotencyKey: idempotency_key, signal }),
  );
  tool(
    "crm_update_segment",
    "MUTATING: change a saved segment's name or condition at the version you read. Requires explicit management opt-in and OWNER, ADMIN or DEVELOPER. A workflow or scheduled send that names the segment reads the new condition at its next evaluation. A changed row is refused crm_version_conflict: read it again rather than retrying.",
    schema.crmUpdateSegmentInput,
    true,
    (sdk, { segment_id, version, ...change }, signal) =>
      sdk.crm.updateSegment(segment_id, { expected_version: version, ...change }, { signal }),
  );
  tool(
    "crm_create_tag",
    "MUTATING: create a CRM tag with its colour under your own idempotency_key. Requires explicit management opt-in and OWNER, ADMIN or DEVELOPER. A tag name is stored sealed because it may carry personal data; avoid putting personal data in it. A name in use is refused crm_duplicate and the workspace cap crm_limit_reached.",
    schema.crmCreateTagInput,
    true,
    (sdk, { idempotency_key, ...input }, signal) => sdk.crm.createTag(input, { idempotencyKey: idempotency_key, signal }),
  );
  tool(
    "crm_tag_profiles",
    "MUTATING: add (action add) or remove (action remove) one ACTIVE tag on up to 1000 CRM profiles at once. Requires explicit management opt-in and OWNER, ADMIN or DEVELOPER. Idempotent by state: applied counts profiles that changed, unchanged those already in that state (or a second id of the same merged profile), not_found the ids that are absent or being erased. An alias writes its canonical profile. Tags can start or stop automations that watch segments built on them. An unknown or deleted tag is refused tag_not_found.",
    schema.crmTagProfilesInput,
    true,
    (sdk, { tag_id, ...input }, signal) => sdk.crmPlus.tagProfiles(tag_id, input, { signal }),
  );
}
