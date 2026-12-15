import { McpServer } from "@modelcontextprotocol/server";
import {
  cancelReservationInput,
  cancelReservationRepeatPlanInput,
  cancelReservationRepeatRoundInput,
  cancelReservationSplitBatchInput,
  cancelReservationSplitGroupInput,
  createReservationInput,
  createReservationRepeatPlanInput,
  createReservationSplitGroupInput,
  dispatchReservationNowInput,
  getReservationInput,
  getReservationRepeatPlanInput,
  getReservationSplitGroupInput,
  listReservationRepeatPlansInput,
  listReservationSplitGroupsInput,
  listReservationsInput,
  rescheduleReservationInput,
} from "./member-reservation-schemas.js";
import {
  type MemberExecute,
  destructiveWrite,
  idempotentWrite,
  readOnly,
} from "./member-tool-kit.js";

// registerMemberReservationTools exposes the member reservation surface: the scheduled
// reservation family, the split dispatch groups and the repeat plans. Reads are free; every
// mutation carries the caller's own idempotency key and, where the route declares one, the
// caller's expected version. Nothing is retried: an uncertain outcome is reported once.
export function registerMemberReservationTools(server: McpServer, execute: MemberExecute): void {
  server.registerTool(
    "list_reservations",
    {
      description:
        "Read one bounded page of the configured member workspace's scheduled reservations, newest first. No automatic pagination, no default page size and no default state filter: an omitted filter is the server's own listing.",
      inputSchema: listReservationsInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.reservations.list(input, { signal }),
      ),
  );
  server.registerTool(
    "get_reservation",
    {
      description:
        "Read one reservation header with one bounded page of its per-recipient items. Recipient numbers are returned masked by the server; this tool never reveals a full recipient and never pages automatically.",
      inputSchema: getReservationInput,
      annotations: readOnly,
    },
    (input, context) => {
      const { reservation_id, ...query } = input;
      return execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.reservations.get(reservation_id, query, { signal }),
      );
    },
  );
  server.registerTool(
    "create_reservation",
    {
      description:
        "MUTATING: schedule one reservation for the caller's own workspace with either an inline recipient list or an audience snapshot. Requires explicit management opt-in and a caller-owned idempotencyKey. Acceptance is not delivery; nothing is retried automatically.",
      inputSchema: createReservationInput,
      annotations: idempotentWrite,
    },
    (input, context) => {
      const { idempotencyKey, ...body } = input;
      return execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.reservations.create(body, { idempotencyKey, signal }),
      );
    },
  );
  server.registerTool(
    "cancel_reservation",
    {
      description:
        "MUTATING: cancel one scheduled reservation with the caller's expected version. Requires explicit management opt-in and a caller-owned idempotencyKey. The answer is authoritative server state: cancellation is not retried automatically, and an uncertain result must be resolved by reading the reservation with get_reservation, never by cancelling again.",
      inputSchema: cancelReservationInput,
      annotations: destructiveWrite,
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.reservations.cancel(
          input.reservation_id,
          { expected_version: input.expected_version },
          { idempotencyKey: input.idempotencyKey, signal },
        ),
      ),
  );
  server.registerTool(
    "dispatch_reservation_now",
    {
      description:
        "MUTATING: release one waiting reservation for immediate dispatch with the caller's expected version. Requires explicit management opt-in and a caller-owned idempotencyKey. The answer is authoritative server state, dispatch is accepted rather than delivered, nothing is retried automatically, and an uncertain result must be resolved by reading the reservation with get_reservation, never by dispatching again.",
      inputSchema: dispatchReservationNowInput,
      annotations: destructiveWrite,
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.reservations.dispatchNow(
          input.reservation_id,
          { expected_version: input.expected_version },
          { idempotencyKey: input.idempotencyKey, signal },
        ),
      ),
  );
  server.registerTool(
    "reschedule_reservation",
    {
      description:
        "MUTATING: move one waiting reservation to the caller's new instant with the caller's expected version. Requires explicit management opt-in and a caller-owned idempotencyKey. No schedule is invented and a stale version is rejected by the server.",
      inputSchema: rescheduleReservationInput,
      annotations: idempotentWrite,
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.reservations.reschedule(
          input.reservation_id,
          {
            expected_version: input.expected_version,
            scheduled_at: input.scheduled_at,
          },
          { idempotencyKey: input.idempotencyKey, signal },
        ),
      ),
  );
  server.registerTool(
    "list_reservation_split_groups",
    {
      description:
        "Read one bounded page of the caller's split dispatch groups. No automatic pagination and no default page size.",
      inputSchema: listReservationSplitGroupsInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.reservationSplitGroups.list(input, { signal }),
      ),
  );
  server.registerTool(
    "get_reservation_split_group",
    {
      description:
        "Read one split dispatch group with its per-batch schedule and state. Reports the server's own batch rows; it does not compute a projected schedule.",
      inputSchema: getReservationSplitGroupInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.reservationSplitGroups.get(input.group_id, { signal }),
      ),
  );
  server.registerTool(
    "create_reservation_split_group",
    {
      description:
        "MUTATING: create one split dispatch group from the caller's recipient list, batch size, interval and first instant. Requires explicit management opt-in and a caller-owned idempotencyKey. No cadence value is defaulted and nothing is retried automatically.",
      inputSchema: createReservationSplitGroupInput,
      annotations: idempotentWrite,
    },
    (input, context) => {
      const { idempotencyKey, ...body } = input;
      return execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.reservationSplitGroups.create(
          { ...body, mode: "NORMAL" },
          { idempotencyKey, signal },
        ),
      );
    },
  );
  server.registerTool(
    "cancel_reservation_split_group",
    {
      description:
        "MUTATING: cancel one whole split dispatch group with the caller's expected version. Requires explicit management opt-in and a caller-owned idempotencyKey. The answer is authoritative server state, already dispatched batches are not undone, nothing is retried automatically, and an uncertain result must be resolved by reading the group with get_reservation_split_group, never by cancelling again.",
      inputSchema: cancelReservationSplitGroupInput,
      annotations: destructiveWrite,
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.reservationSplitGroups.cancel(
          input.group_id,
          { expected_version: input.expected_version },
          { idempotencyKey: input.idempotencyKey, signal },
        ),
      ),
  );
  server.registerTool(
    "cancel_reservation_split_batch",
    {
      description:
        "MUTATING: cancel one waiting batch of a split dispatch group by its ordinal with the caller's expected version. Requires explicit management opt-in and a caller-owned idempotencyKey. The answer is authoritative server state, nothing is retried automatically, and an uncertain result must be resolved by reading the group with get_reservation_split_group, never by cancelling again.",
      inputSchema: cancelReservationSplitBatchInput,
      annotations: destructiveWrite,
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.reservationSplitGroups.cancelBatch(
          input.group_id,
          input.ordinal,
          { expected_version: input.expected_version },
          { idempotencyKey: input.idempotencyKey, signal },
        ),
      ),
  );
  server.registerTool(
    "list_reservation_repeat_plans",
    {
      description:
        "Read one bounded page of the caller's reservation repeat plans. No automatic pagination and no default page size.",
      inputSchema: listReservationRepeatPlansInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.reservationRepeatPlans.list(input, { signal }),
      ),
  );
  server.registerTool(
    "get_reservation_repeat_plan",
    {
      description:
        "Read one reservation repeat plan with its per-round schedule and state. Reports the server's own round rows; it does not compute a projected cadence.",
      inputSchema: getReservationRepeatPlanInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.reservationRepeatPlans.get(input.plan_id, { signal }),
      ),
  );
  server.registerTool(
    "create_reservation_repeat_plan",
    {
      description:
        "MUTATING: create one repeat plan from an origin reservation with the caller's unit, interval, count and first instant. Requires explicit management opt-in and a caller-owned idempotencyKey. No cadence or night-time policy is defaulted and nothing is retried automatically.",
      inputSchema: createReservationRepeatPlanInput,
      annotations: idempotentWrite,
    },
    (input, context) => {
      const { idempotencyKey, ...body } = input;
      return execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.reservationRepeatPlans.create(body, { idempotencyKey, signal }),
      );
    },
  );
  server.registerTool(
    "cancel_reservation_repeat_plan",
    {
      description:
        "MUTATING: cancel one whole reservation repeat plan with the caller's expected version. Requires explicit management opt-in and a caller-owned idempotencyKey. The answer is authoritative server state, already dispatched rounds are not undone, nothing is retried automatically, and an uncertain result must be resolved by reading the plan with get_reservation_repeat_plan, never by cancelling again.",
      inputSchema: cancelReservationRepeatPlanInput,
      annotations: destructiveWrite,
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.reservationRepeatPlans.cancel(
          input.plan_id,
          { expected_version: input.expected_version },
          { idempotencyKey: input.idempotencyKey, signal },
        ),
      ),
  );
  server.registerTool(
    "cancel_reservation_repeat_round",
    {
      description:
        "MUTATING: cancel one waiting round of a repeat plan by its ordinal with the caller's expected version. Requires explicit management opt-in and a caller-owned idempotencyKey. The answer is authoritative server state, nothing is retried automatically, and an uncertain result must be resolved by reading the plan with get_reservation_repeat_plan, never by cancelling again.",
      inputSchema: cancelReservationRepeatRoundInput,
      annotations: destructiveWrite,
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.reservationRepeatPlans.cancelRound(
          input.plan_id,
          input.ordinal,
          { expected_version: input.expected_version },
          { idempotencyKey: input.idempotencyKey, signal },
        ),
      ),
  );
}
