import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-heads-84-88-schemas.js";
import {
  type MemberExecute,
  readOnly,
} from "./member-tool-kit.js";

// registerMemberExperimentTools exposes head 88 as the part that belongs in an agent surface:
// reading a workspace's messaging experiments and one experiment's descriptive analysis.
//
// AUTHORING AND ARCHIVING ARE DELIBERATELY ABSENT. A variant set and a window are immutable
// after authoring - a set that could change after numbers had been read from it would let a
// reported figure be attributed to a group substituted afterwards - and there is no delete, so
// an experiment an agent authored over the wrong message group is permanent. Archiving is the
// same in the other direction: the lifecycle has no un-archive, and an archived experiment
// refuses further writes. Neither act is worth an agent's guess about which group is which.
//
// THE ANALYSIS IS DESCRIPTIVE AND MUST BE REPORTED AS SUCH. There is no winner, no
// significance verdict, no confidence interval and no p-value anywhere in the answer, because
// each needs a decided success metric, exposure definition, statistical test and stopping
// rule, and none is decided. Do not compute one from the counts and do not call a variant
// better: the answer states what happened per variant, not which arm won.
//
// THE VARIANT ASSIGNMENT IS DELIBERATELY ABSENT, and not because it mutates anything - it
// records nothing at all and the answer is a deterministic HMAC of the experiment, its own salt
// and the recipient. It is absent because calling it means naming a real recipient's phone
// number in a tool call, and the answer is that named person's arm: per-person data written into
// a transcript in exchange for a fact an agent cannot act on without also deciding a send. The
// member's own client reaches the row; an agent reads the per-variant analysis instead.
export function registerMemberExperimentTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  server.registerTool(
    "list_messaging_experiments",
    {
      description:
        "List this workspace's messaging experiments, newest first: the experiment id, name, state (ACTIVE or ARCHIVED), the window, who created it and when, when it was archived, and each variant's id, label and bound message group. There are no numbers on this listing by contract - aggregating every variant of every experiment would be an unbounded ledger read behind a cheap-looking answer - so read one experiment to get counts. Authoring and archiving are not exposed: a variant set and a window are immutable once authored and there is no delete or un-archive. Read-only.",
      inputSchema: schema.experimentListInput,
      annotations: readOnly,
    },
    (_input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.messagingExperiments.list({ signal }),
      ),
  );
  server.registerTool(
    "get_messaging_experiment",
    {
      description:
        "Read one messaging experiment's DESCRIPTIVE analysis: per variant, the total and the closed seven-state delivery breakdown (accepted, dispatching, provider_accepted, sent, delivered, failed, delivery_unknown) overall and per channel, read out of the message ledger over the experiment's own window. THERE IS NO WINNER, no significance verdict, no confidence interval and no p-value in this answer, and none may be inferred from it or presented as one: the success metric, the exposure definition, the statistical test and the stopping rule are all undecided, so calling an arm better would be a claim the product does not make. Every variant carries `coverage` - COMPLETE or PARTIAL - and `unreported_accepted`, the accepted sends of its bound group the unified read cannot see, because that read begins at a migration head and is not the whole past. A PARTIAL variant makes the whole experiment PARTIAL: report the marker and the unreported count with the figures rather than presenting an incomplete comparison as complete. Read-only.",
      inputSchema: schema.experimentInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.messagingExperiments.get(input.experiment_id, { signal }),
      ),
  );
}
