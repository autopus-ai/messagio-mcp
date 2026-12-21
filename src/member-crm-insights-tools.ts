import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { memberTool, type MemberExecute } from "./member-tool-kit.js";

export function registerMemberCrmInsightsTools(server: McpServer, execute: MemberExecute): void {
  const tool = memberTool(server, execute);

  // The SDK validates closed aggregate projections (including nested path points)
  // and rejects unknown fields and invalid funnel combinations before returning.
  const event = z.int().min(1).max(500);
  tool(
    "crm_get_growth_summary",
    "Read workspace growth and aggregate order revenue in KRW through the last completed KST day. Check revenue.tracked before interpreting zeroes.",
    z.strictObject({}),
    false,
    (sdk, _, signal) => sdk.crmPlus.getGrowthSummary({ signal }),
  );
  tool(
    "crm_get_event_paths",
    "Read aggregate profile counts for up to five events before and after an event ID. No individual paths.",
    z.strictObject({ event_id: event }),
    false,
    (sdk, { event_id }, signal) => sdk.crmPlus.getEventPaths(event_id, { signal }),
  );
  tool(
    "crm_get_behavior_report",
    "Read aggregate activity, conversion and retention through completed KST days. Use distinct event IDs and a 24 or 168 hour window. Set step_id to 0 to omit the intermediate step or both step_id and goal_id to 0 to omit the funnel.",
    z.strictObject({
      event_id: event,
      step_id: event.or(z.literal(0)),
      goal_id: event.or(z.literal(0)),
      hours: z.literal([24, 168]),
    }),
    false,
    (sdk, input, signal) => sdk.crmPlus.getBehaviorReport(input, { signal }),
  );
  tool(
    "crm_get_repurchase_cohort",
    "Read aggregate repeat purchases grouped by first order.paid month in KST. Default six months. Check tracked before interpreting zeroes.",
    z.strictObject({ months: z.int().min(1).max(12).optional() }),
    false,
    (sdk, input, signal) => sdk.crmPlus.getRepurchaseCohort(input, { signal }),
  );
  tool(
    "crm_get_segment_size_history",
    "Read daily aggregate segment sizes, oldest first. Default 30 days. Missing days were not counted.",
    z.strictObject({
      segment_id: z.string().regex(/^seg_[0-9a-f]{32}$/),
      days: z.int().min(1).max(90).optional(),
    }),
    false,
    (sdk, { segment_id, ...query }, signal) => sdk.crmPlus.getSegmentSizeHistory(segment_id, query, { signal }),
  );
  tool(
    "crm_list_segment_size_changes",
    "Read active segments' aggregate size changes over seven days. Missing or capped counts can prevent comparison.",
    z.strictObject({}),
    false,
    (sdk, _, signal) => sdk.crmPlus.listSegmentSizeChanges({ signal }),
  );
}
