import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import {
  memberTool,
  type MemberExecute,
} from "./member-tool-kit.js";

// Input schemas restating contracts/v1/crm-growth.schema.json for the three read rows.
export const crmProfileScoreInput = z.strictObject({ profile_id: z.string().regex(/^prf_[0-9a-f]{32}$/) });
export const crmFormSubmissionsInput = z.strictObject({
  form_id: z.string().regex(/^frm_[0-9a-f]{32}$/),
  cursor: z.string().regex(/^[A-Za-z0-9_-]{1,400}$/).optional(),
});
export const crmCampaignMetricsInput = z.strictObject({
  kind: z.enum(["RESERVATION", "ALIMTALK_GROUP", "BRAND_GROUP", "AUTOMATION"]).optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
  conversion_name_id: z.number().int().min(1).max(500).optional(),
  window_days: z.number().int().min(1).max(30).optional(),
  limit: z.number().int().min(1).max(50).optional(),
});

// registerMemberCrmGrowthTools exposes head 108's scoring, forms and campaign rows as reads
// only: one profile's score with its recompute, a form's submissions and the campaign funnel.
//
// NOTHING HERE WRITES. Score rules, settings and forms change what the workspace records about
// people and what consent it asks for; a person reviews those in the console. Submission values
// are personal data: a DEVELOPER's answer is masked by the server, and the tool says so.
export function registerMemberCrmGrowthTools(server: McpServer, execute: MemberExecute): void {
  const tool = memberTool(server, execute);

  tool(
    "crm_get_profile_score",
    "Read one profile's engagement score: the stored score segments and automation conditions use, when it last changed, the workspace's decay and bounds, and a read-only recompute of the newest 5,000 retained events and current attributes under the active rules, itemised per rule. The recompute writes nothing and may differ from the stored score after rules change. Read-only.",
    crmProfileScoreInput,
    false,
    (sdk, { profile_id }, signal) => sdk.crmGrowth.getProfileScore(profile_id, { signal }),
  );
  tool(
    "crm_list_form_submissions",
    "List a web form's submissions, newest first, 50 per page (pass next_cursor for the next page): state (RECEIVED, LINKED or REJECTED with a reason), the submission's own anonymous profile and any contact it created (unverified until the person confirms), an existing contact the number matched (match_state PENDING waits for an OWNER or ADMIN to link or dismiss it in the console; a form never links it by itself), another profile that already holds the submitted email address (email_match_profile_id with email_match_state PENDING waits for the same review; nothing is linked or merged by itself, and the address on the submission's own profile stays unverified, so automation does not email it, until confirmed), the exact consent text and version each person saw with whether they checked it, the double opt-in confirmation of a checked marketing box (confirmation, the phone channel: PENDING with a reason such as no_default_sender, SENT, EXPIRED or CONFIRMED; marketing consent is granted only when CONFIRMED) and of a checked email_marketing box (email_confirmation: one confirmation email from a verified sending domain of the workspace; PENDING with reason no_sending_domain when the workspace has none, suppressed when the address unsubscribed before, throttled or send_unavailable; the address is verified and its email marketing consent granted only when CONFIRMED, and an unsubscribe is never overwritten), the client address, and the values they entered. VALUES ARE PERSONAL DATA: they are masked unless the caller is an OWNER or ADMIN; quote them only where the user needs them. Read-only.",
    crmFormSubmissionsInput,
    false,
    (sdk, { form_id, cursor }, signal) =>
      sdk.crmGrowth.listFormSubmissions(form_id, cursor === undefined ? {} : { cursor }, { signal }),
  );
  tool(
    "crm_get_campaign_metrics",
    "Read the funnel of this workspace's sends created in a window (default the last 30 days, at most 92): per reservation (scheduled or immediate), Alimtalk group, brand group, and automation workflow version and send node, the recipients sent, accepted, delivered and failed, short-link clicks by people (bots excluded) and the recipients who clicked. With conversion_name_id, conversions count the distinct profiles whose event of that name came within window_days (default 7) after a delivered send that was the last one to reach them (last-touch attribution). Accepted is not delivered. Read-only.",
    crmCampaignMetricsInput,
    false,
    (sdk, query, signal) => sdk.crmGrowth.campaignMetrics(query, { signal }),
  );
}
