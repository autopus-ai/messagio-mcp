import { McpServer, type CallToolResult } from "@modelcontextprotocol/server";
import { MsgmcpMemberClient } from "@messagio/sdk";
import { z } from "zod";
import {
  assignKakaoGroupInput,
  deletePaymentMethodInput,
  listKakaoGroupAssignmentsInput,
  promotePaymentMethodInput,
  releaseKakaoGroupInput,
  supportHistoryInput,
} from "./member-schemas.js";
import { withoutMintedURLs } from "./support-attachments.js";

type Execute = (
  signal: AbortSignal,
  mutation: boolean,
  run: (sdk: MsgmcpMemberClient, signal: AbortSignal) => Promise<unknown>,
) => Promise<CallToolResult>;
const readOnly = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};
const idempotentWrite = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};
const destructiveWrite = { ...idempotentWrite, destructiveHint: true };
// registerMemberTools exposes the member-session surface this port has landed. Payment
// registration stays out in both kinds: a card and a bank account are both registered by a
// browser redirect handshake whose request and answer carry verbatim provider objects, so an
// agent could not complete one and must not start one.
//
// The reads, the promotion and the removal are exposed behind the management opt-in. All three
// are one family over both kinds: the same cap of five, the same single primary, the same
// compare-and-set version. Removal is the one exposed mutation with no inverse an agent can
// reach - re-registering is the handshake above - so it is declared destructive, it is refused
// without the opt-in, and it carries both the caller's idempotency key and the expected
// version, so a stale or blind delete is refused by the server rather than guessed at here.

// memberClient builds the member-session client from configuration only. Absent or invalid
// configuration yields no client, so the member tools refuse instead of guessing a workspace.
export function memberClient(
  env: Record<string, string | undefined>,
): MsgmcpMemberClient | undefined {
  try {
    return new MsgmcpMemberClient({
      memberBaseURL: env.MSGMCP_MCP_MEMBER_BASE_URL ?? "",
      sessionToken: env.MSGMCP_MCP_MEMBER_SESSION_TOKEN ?? "",
      workspaceID: env.MSGMCP_MCP_MEMBER_WORKSPACE_ID ?? "",
    });
  } catch {
    /* Configuration errors must not print environment values. */
    return undefined;
  }
}

export function registerMemberTools(server: McpServer, execute: Execute): void {
  server.registerTool(
    "list_kakao_profile_group_assignments",
    {
      description:
        "Read one bounded page of a Kakao profile's group assignments in the configured member workspace. Requires OWNER/ADMIN/DEVELOPER/VIEWER. No automatic pagination; an assignment is not provider readiness.",
      inputSchema: listKakaoGroupAssignmentsInput,
      annotations: readOnly,
    },
    (input, context) => {
      const { profile_id, ...query } = input;
      return execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.kakaoProfiles.listGroupAssignments(profile_id, query, {
          signal,
        }),
      );
    },
  );
  server.registerTool(
    "assign_kakao_profile_group",
    {
      description:
        "MUTATING: assign one Kakao profile to one group in the configured member workspace. Requires OWNER/ADMIN/DEVELOPER, explicit management opt-in and a caller-owned idempotencyKey. No automatic retry; read the assignment page after an uncertain result.",
      inputSchema: assignKakaoGroupInput,
      annotations: idempotentWrite,
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.kakaoProfiles.assignGroup(
          input.profile_id,
          { group_id: input.group_id },
          { idempotencyKey: input.idempotencyKey, signal },
        ),
      ),
  );
  server.registerTool(
    "release_kakao_profile_group",
    {
      description:
        "MUTATING: release one Kakao profile group assignment with an expected version. Requires OWNER/ADMIN/DEVELOPER, explicit management opt-in and a caller-owned idempotencyKey. A stale version is rejected by the server; never retry automatically.",
      inputSchema: releaseKakaoGroupInput,
      annotations: destructiveWrite,
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.kakaoProfiles.releaseGroup(
          input.profile_id,
          input.group_id,
          { version: input.version },
          { idempotencyKey: input.idempotencyKey, signal },
        ),
      ),
  );
  server.registerTool(
    "list_payment_methods",
    {
      description:
        "Read the stored payment instruments of the configured member workspace. One family, two kinds: a CARD row carries its card company, an ACCOUNT row carries its three-digit bank code, and every row carries its role, masked number and version. Never a billing key, provider payload or charge authority. A card may report verification_warning when its verification debit could not be reversed; an account never can, because its registration is the authentication. Requires OWNER/ADMIN. Read-only.",
      inputSchema: z.strictObject({}),
      annotations: readOnly,
    },
    (_input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.listPaymentMethods({ signal }),
      ),
  );
  server.registerTool(
    "promote_payment_method",
    {
      description:
        "MUTATING: promote one stored instrument to primary with an expected version. Requires OWNER/ADMIN, explicit management opt-in and a caller-owned idempotencyKey. This changes which instrument a later charge uses; it does not charge, refund or register an instrument.",
      inputSchema: promotePaymentMethodInput,
      annotations: idempotentWrite,
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, (sdk, signal) =>
        sdk.promotePaymentMethod(
          input.payment_method_id,
          { expected_version: input.expected_version },
          { idempotencyKey: input.idempotencyKey, signal },
        ),
      ),
  );
  server.registerTool(
    "delete_payment_method",
    {
      description:
        "MUTATING: destructive. Remove one stored instrument - a card or a bank account, since both are kinds of one family - at an expected version. Requires OWNER/ADMIN, explicit management opt-in and a caller-owned idempotencyKey. There is no inverse reachable from here: registering an instrument again is a browser redirect handshake this adapter does not expose. Removing the primary instrument leaves a later auto-recharge with nothing to charge. This moves no money and refunds nothing. If the result is uncertain, list the instruments rather than sending this again.",
      inputSchema: deletePaymentMethodInput,
      annotations: destructiveWrite,
    },
    (input, context) =>
      execute(context.mcpReq.signal, true, async (sdk, signal) => {
        await sdk.deletePaymentMethod(
          input.payment_method_id,
          { expected_version: input.expected_version },
          { idempotencyKey: input.idempotencyKey, signal },
        );
        // The route answers an empty 204. This restates that observed removal rather than
        // reading the instrument set back, which would be a second, unrequested call.
        return { deleted: true, payment_method_id: input.payment_method_id };
      }),
  );
  server.registerTool(
    "get_send_restriction",
    {
      description:
        "Read whether the configured member workspace is currently stopped from sending, and why. Answers what is stopped (nothing, advertising only, or every send), the refusal code a stopped send carries, the report type the ladder counts, the workspace's own accumulated report count since its last release, the rung that count crossed, how many distinct operators a release takes, and whether a release is already pending. Nothing about the complainant is disclosed - no delivering source, document reference, reported number or reported time - and neither is the operator deliberation behind a release. Read-only.",
      inputSchema: z.strictObject({}),
      annotations: readOnly,
    },
    (_input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.sendRestriction.get({ signal }),
      ),
  );
  server.registerTool(
    "list_support_history",
    {
      description:
        "Read one bounded page of the member's own retained support inquiries, newest first, with the server's retention reason. Own account only; no status narrowing and no operator reply authority. Attachments are reported by id, content type and byte size; no download URL is returned, because a download URL is a short-lived credential.",
      inputSchema: supportHistoryInput,
      annotations: readOnly,
    },
    (input, context) =>
      execute(context.mcpReq.signal, false, async (sdk, signal) =>
        withoutMintedURLs(await sdk.support.history(input, { signal })),
      ),
  );
}
