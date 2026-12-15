import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-crm-schemas.js";
import {
  memberTool,
  type MemberExecute,
} from "./member-tool-kit.js";

// registerMemberCrmTools exposes head 108's customer data as reads only: the tag and segment
// lists, the live segment count, the event explorer, one profile, the attribute registry and this
// month's usage against the workspace's limits.
//
// NOTHING HERE WRITES. Tagging, saving a segment and editing the registries are member acts a
// person reviews in the console. Ingest keys and identity secrets are credentials: creating or
// rotating one answers a secret exactly once, and a transcript is the wrong place for it, so no
// key or secret tool exists at all. Profile export and erasure are OWNER/ADMIN acts over
// personal data and stay out of the agent surface too.
export function registerMemberCrmTools(server: McpServer, execute: MemberExecute): void {
  const tool = memberTool(server, execute);

  tool(
    "crm_list_tags",
    "List this workspace's CRM tags with their colour, state and version. A tag name is member-written and may contain personal data; quote it only where the user needs it. Read-only.",
    schema.crmEmptyInput,
    false,
    (sdk, _input, signal) => sdk.crm.listTags({ signal }),
  );
  tool(
    "crm_list_segments",
    "List this workspace's saved CRM segments with their condition tree (tag, group, date, last-sent, event, attribute, last-seen and consent leaves; ids, enums and dates only), state and version. Read-only.",
    schema.crmEmptyInput,
    false,
    (sdk, _input, signal) => sdk.crm.listSegments({ signal }),
  );
  tool(
    "crm_count_segment",
    "Count the active contacts a segment condition matches right now, without saving anything. THE COUNT STOPS AT 5000: capped true means at least 5000, never an exact figure. A send accepts at most 1000 recipients from a segment, and the count can change before a send snapshots it. An invalid tree is refused as crm_segment_invalid. Read-only.",
    schema.crmCountSegmentInput,
    false,
    (sdk, input, signal) => sdk.crm.countSegment(input, { signal }),
  );
  tool(
    "crm_list_events",
    "Read the newest tracked events of the last 30 days (at most 200, server default 50), optionally of one event name id, source or profile. Properties are what the customer's own SDK sent. No automatic pagination. Read-only.",
    schema.crmListEventsInput,
    false,
    (sdk, query, signal) => sdk.crmData.listEvents(query, { signal }),
  );
  tool(
    "crm_get_profile",
    "Read one CRM profile: its linked contact id, consent states (analytics and marketing, with when and how marketing consent was recorded), first and last seen times, attributes and merged aliases. A PERSONAL attribute is answered as \"masked\" and is never revealed here. Read-only.",
    schema.crmProfileInput,
    false,
    (sdk, { profile_id }, signal) => sdk.crmData.getProfile(profile_id, { signal }),
  );
  tool(
    "crm_list_attributes",
    "List the workspace's registered profile attribute keys with their type, PII class, state and whether they were registered in the console or automatically. Read-only.",
    schema.crmEmptyInput,
    false,
    (sdk, _input, signal) => sdk.crmData.listAttributes({ signal }),
  );
  tool(
    "crm_get_usage",
    "Read this month's CRM usage against the workspace's limits: events and new profiles this month, total profiles, retained events and the estimated storage in bytes (retained events x 600 + profiles x 1024), with the monthly event and new-profile quotas, the profile cap, the storage cap and the event retention (months, and the operator maximum). A REACHED LIMIT STOPS COLLECTION, IT IS NEVER CHARGED: ingest refuses further events or new profiles until the month turns or an operator raises the limit. Members cannot change the limits. Read-only.",
    schema.crmEmptyInput,
    false,
    (sdk, _input, signal) => sdk.crmData.getUsage({ signal }),
  );
}
