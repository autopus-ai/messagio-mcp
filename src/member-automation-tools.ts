import { McpServer } from "@modelcontextprotocol/server";
import { MsgmcpMemberClient } from "@messagio/sdk";
import type * as z from "zod/v4";
import * as schema from "./member-automation-schemas.js";
import {
  memberTool,
  type MemberExecute,
  readOnly,
  type Annotations,
} from "./member-tool-kit.js";

// A pause is undone by the resume the member owns; a repeat at the same row version is refused
// as a conflict rather than applied twice.
const pausing: Annotations = { ...readOnly, readOnlyHint: false };
// A cancelled run cannot be resumed, so the cancel is declared destructive.
const cancelling: Annotations = { ...pausing, destructiveHint: true };

// registerMemberAutomationTools exposes head 109's automation flows to an agent as four reads
// and two brakes. The reads are the workflow list, one workflow with its draft, and the run
// history with each run's steps. The brakes only ever stop sending: pausing a workflow starts no
// new runs, and cancelling a run sends nothing further for it.
//
// Deliberate exclusions: no tool here creates, edits, publishes, resumes or archives a workflow
// (head 119's draft tools live in member-automation-write-tools.ts, and still never publish).
// Publishing proves every send node under the publisher's own authority and then sends to real
// customers on every matching event, with money held for each send, which is a decision a person
// makes in the console. Resuming restarts that sending, so it stays with the person too; and an
// archive has no inverse.
export function registerMemberAutomationTools(server: McpServer, execute: MemberExecute): void {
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

  tool(
    "automation_list_workflows",
    "List this workspace's automation workflows, newest first, archived included, at most 100 per page (server default 50); pass next_cursor back as cursor. Each has its name, state (DRAFT, ACTIVE, PAUSED, ARCHIVED), live published version, daily cost cap (KRW minor units: 100 = 1 KRW) and send cap, per-profile run limit, row version and draft definition. Read-only.",
    schema.automationListWorkflowsInput,
    readOnly,
    (sdk, query, signal) => sdk.automationFlows.listWorkflows(query, { signal }),
  );
  tool(
    "automation_get_workflow",
    "Read one automation workflow with its draft definition (trigger kind: event, date_attribute, segment_entry, schedule or attribute_change; nodes, condition and split branches) and its row version, plus today's Korean-day stats: sends, spent cost in KRW minor units (100 = 1 KRW), refused runs, runs per split branch, and a scheduled trigger's next due time and last evaluation error. The draft is what the next publish would freeze; runs follow the live version. Read-only.",
    schema.automationWorkflowInput,
    readOnly,
    (sdk, { workflow_id }, signal) => sdk.automationFlows.getWorkflow(workflow_id, { signal }),
  );
  tool(
    "automation_list_runs",
    "Read the automation run history, newest first, optionally of one workflow or state, at most 100 per page (server default 50); pass next_cursor back as cursor for the next page. Each run names its trigger_source (server, commerce, browser, ios, android, date_attribute, segment_entry, schedule or attribute_change). A run's state is received, waiting, running, completed, failed, unknown or cancelled; reason_code says why it ended. A send step that is accepted was accepted for delivery, NEVER delivered. Read-only.",
    schema.automationListRunsInput,
    readOnly,
    (sdk, query, signal) => sdk.automationFlows.listRuns(query, { signal }),
  );
  tool(
    "automation_get_run",
    "Read one automation run with its steps: each node it executed, the outcome of a condition (then or else) or a split (branch_0 to branch_3), a send's channel, quoted cost (KRW minor units), attempts and next attempt, and an RCS send's delivery (pending, sent, refused, unknown or expired: the provider attempt made after acceptance). A send step in state accepted was accepted for delivery, never delivered; unknown means five attempts went unanswered and it is never re-sent. Read-only.",
    schema.automationRunInput,
    readOnly,
    (sdk, { run_id }, signal) => sdk.automationFlows.getRun(run_id, { signal }),
  );
  tool(
    "automation_pause_workflow",
    "MUTATING: pause an ACTIVE workflow at the row version you read, so no new run starts. Requires explicit management opt-in and OWNER or ADMIN. Runs already started keep their published version. Only a person resumes it, in the console. A changed row is refused automation_version_conflict and a workflow that is not ACTIVE automation_state_conflict: read it again rather than retrying.",
    schema.automationPauseInput,
    pausing,
    (sdk, { workflow_id, expected_row_version }, signal) =>
      sdk.automationFlows.pauseWorkflow(workflow_id, { expected_row_version }, { signal }),
  );
  tool(
    "automation_cancel_run",
    "MUTATING: cancel one automation run so it sends nothing further; this is final. Requires explicit management opt-in and OWNER or ADMIN. A cancelled run cannot be resumed. If a send step was already accepted the answer is already_accepted: that message stands and the rest of the run is cancelled. If the result is uncertain, read the run back rather than sending this again.",
    schema.automationRunInput,
    cancelling,
    (sdk, { run_id }, signal) => sdk.automationFlows.cancelRun(run_id, { signal }),
  );
}
