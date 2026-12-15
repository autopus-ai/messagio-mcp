import { McpServer } from "@modelcontextprotocol/server";
import { MsgmcpMemberClient, type AutomationDraftDefinition } from "@messagio/sdk";
import type * as z from "zod/v4";
import * as schema from "./member-automation-write-schemas.js";
import {
  memberTool,
  type MemberExecute,
  readOnly,
  type Annotations,
} from "./member-tool-kit.js";

// A draft write replays under its key or is a compare-and-swap on the row version, and never
// changes what the live version sends.
const drafting: Annotations = { ...readOnly, readOnlyHint: false };

// registerMemberAutomationWriteTools lets an agent author head-119 workflow drafts over the member
// routes and dry-run them: create a draft, replace a draft's definition, and preview it (audience,
// cost, risk and sample paths; nothing is sent, written or held). The two draft writes are
// mutations behind the explicit management opt-in (MSGMCP_MCP_MANAGEMENT_ENABLED); the preview is
// a read.
//
// THERE IS NO ACTIVATION TOOL HERE. A member session token cannot be told apart from the person
// on the server, so publishing, resuming and approving stay in the console, or with the remote
// MCP, whose preview-bound activation, approval queue and daily agent caps run server-side.
export function registerMemberAutomationWriteTools(server: McpServer, execute: MemberExecute): void {
  const register = memberTool(server, execute);
  // The annotation set decides the management gate: anything but a read is a mutation.
  const tool = <S extends z.ZodType>(
    name: string,
    description: string,
    inputSchema: S,
    annotations: Annotations,
    run: (sdk: MsgmcpMemberClient, p: z.output<S>, signal: AbortSignal) => Promise<unknown>,
  ): void =>
    register(name, description, inputSchema, !annotations.readOnlyHint, run, annotations);
  const draft = (definition: Record<string, unknown>) => definition as AutomationDraftDefinition;

  tool(
    "automation_create_workflow_draft",
    "MUTATING: create an automation workflow in state DRAFT with the definition as its draft, under your own idempotency_key. Requires explicit management opt-in and OWNER, ADMIN or DEVELOPER. The definition is trigger (event, date_attribute, segment_entry, segment_exit, schedule or attribute_change), start and nodes (condition, wait, send, split, stop, wait_event, update_profile, webhook), with an optional goal and policy (entry, quiet_hours, frequency_cap, on_capped). A draft is stored if it decodes and is proved only at publish, so run automation_preview_workflow to see its issues. A DRAFT NEVER SENDS: only a person activates it, in the console or through the approval queue. Answers the workflow with its row_version.",
    schema.automationCreateDraftInput,
    drafting,
    (sdk, { name, definition, idempotency_key }, signal) =>
      sdk.automationFlows.createWorkflow(
        { name, draft_definition: draft(definition) },
        { idempotencyKey: idempotency_key, signal },
      ),
  );
  tool(
    "automation_update_workflow_draft",
    "MUTATING: replace a workflow's draft definition at the row_version you read (version). Requires explicit management opt-in and OWNER, ADMIN or DEVELOPER. The live version, and every run already started, keep sending what was published; the draft takes effect only when a person publishes it. A changed row is refused automation_version_conflict and an archived workflow automation_state_conflict: read it again rather than retrying.",
    schema.automationUpdateDraftInput,
    drafting,
    (sdk, { workflow_id, definition, version }, signal) =>
      sdk.automationFlows.updateWorkflow(
        workflow_id,
        { expected_row_version: version, draft_definition: draft(definition) },
        { signal },
      ),
  );
  tool(
    "automation_preview_workflow",
    "Dry-run a workflow's draft: whether it would publish (valid, with the first issue: node_id, path, reason, field), the audience estimate and its basis (segment, event_30d, date_30d or schedule) with how many are frequency-capped or have no recipient, the observed per-run cost and daily cap in KRW, risk flags (advertising, webhook, audience over the approval threshold), and the path up to five sample profiles would take with their consent, recipient, frequency and quiet-hours checks. Nothing is sent, written or held, and no preview_id is minted here (activation is not available in this adapter). Estimates are sampled and can change before activation. Read-only.",
    schema.automationPreviewInput,
    readOnly,
    (sdk, { workflow_id, sample_profile_ids }, signal) =>
      sdk.automationFlows.previewWorkflow(
        workflow_id,
        sample_profile_ids === undefined ? {} : { sample_profile_ids },
        { signal },
      ),
  );
}
