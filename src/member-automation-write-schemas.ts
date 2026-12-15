import * as z from "zod/v4";

// Input schemas for the head-119 local automation draft tools, the same inputs as the remote
// MCP's create_workflow_draft, update_workflow_draft and preview_workflow (contract.md §5),
// restating contracts/v1/automation-flow.schema.json (AFL02, AFL04) and crm-plus.schema.json
// (AFL13). The definition is the server's graph: the SDK checks its outline and the server
// proves it at publish, so this bound only keeps it within the 32 KiB a draft stores.
const workflowId = z.string().regex(/^awf_[0-9a-f]{32}$/);
const definition = z
  .record(z.string(), z.unknown())
  .refine((value) => Object.keys(value).length <= 5, "At most trigger, start, nodes, goal and policy")
  .refine((value) => new TextEncoder().encode(JSON.stringify(value)).length <= 32768, "At most 32768 bytes");

export const automationCreateDraftInput = z.strictObject({
  name: z.string().min(1).max(100),
  definition,
  idempotency_key: z.string().min(1).max(128).regex(/^[!-~]+$/),
});
// version is the workflow's row_version as read; nothing fills it in.
export const automationUpdateDraftInput = z.strictObject({
  workflow_id: workflowId,
  definition,
  version: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
});
export const automationPreviewInput = z.strictObject({
  workflow_id: workflowId,
  sample_profile_ids: z
    .array(z.string().regex(/^prf_[0-9a-f]{32}$/))
    .max(5)
    .optional(),
});
