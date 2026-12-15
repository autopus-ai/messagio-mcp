import * as z from "zod/v4";

// Input schemas for the head-109 automation tools, restating contracts/v1/automation-flow.schema.json.
// Every field is optional only where the route itself leaves it to the server's documented default.
const workflowId = z.string().regex(/^awf_[0-9a-f]{32}$/);
const runId = z.string().regex(/^arn_[0-9a-f]{32}$/);

export const automationListWorkflowsInput = z.strictObject({
  cursor: workflowId.optional(),
  limit: z.number().int().min(1).max(100).optional(),
});
export const automationWorkflowInput = z.strictObject({ workflow_id: workflowId });
export const automationRunInput = z.strictObject({ run_id: runId });
export const automationListRunsInput = z.strictObject({
  workflow_id: workflowId.optional(),
  state: z.enum(["received", "waiting", "running", "completed", "failed", "unknown", "cancelled"]).optional(),
  cursor: runId.optional(),
  limit: z.number().int().min(1).max(100).optional(),
});
// The pause is a compare-and-swap on the row version the caller read; nothing fills it in.
export const automationPauseInput = z.strictObject({
  workflow_id: workflowId,
  expected_row_version: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
});
