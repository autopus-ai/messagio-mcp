import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-catalog-schemas.js";
import {
  memberTool,
  type MemberExecute,
  destructiveWrite,
} from "./member-tool-kit.js";

// registerMemberCatalogTools exposes the Kakao template trash, the RCS template
// catalog and command routes, and the automation routines and exclusions.
// Deliberate exclusions: the RCS image upload and the create/update command arms,
// whose requests are provider-opaque bytes or payloads no closed tool input can
// describe.
export function registerMemberCatalogTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  const tool = memberTool(server, execute);

  tool(
    "list_kakao_template_trash",
    "Read one bounded page of a Kakao profile's DELETED templates in the configured member workspace. No automatic pagination; a trashed row is local state, not a provider deletion record.",
    schema.kakaoTrashInput,
    false,
    (sdk, p, signal) => {
      const { profile_id, ...query } = p;
      return sdk.kakaoTemplates.listTrash(profile_id, query, { signal });
    },
  );
  tool(
    "restore_kakao_template",
    "MUTATING: restore one DELETED Kakao template at an expected version. Requires explicit management opt-in and a caller-owned idempotencyKey. This is a local state transition only: no provider un-delete is attempted or claimed, and nothing is retried.",
    schema.kakaoRestoreInput,
    true,
    (sdk, p, signal) =>
      sdk.kakaoTemplates.restore(
        p.profile_id,
        p.template_id,
        { expected_version: p.expected_version },
        { idempotencyKey: p.idempotencyKey, signal },
      ),
  );
  tool(
    "list_rcs_templates",
    "Read one bounded window of the RCS templates of one connection and brand. No automatic pagination, and an approval state is reported exactly as stored, including UNKNOWN.",
    schema.rcsTemplateListInput,
    false,
    (sdk, p, signal) => {
      const { connection_id, brand, ...query } = p;
      return sdk.rcsTemplates.listTemplates(connection_id, brand, query, {
        signal,
      });
    },
  );
  tool(
    "get_rcs_template",
    "Read one RCS template of a connection and brand by its messagebase id, with its stored status and approval state. UNKNOWN is reported as unknown, never as approved.",
    schema.rcsTemplateInput,
    false,
    (sdk, p, signal) =>
      sdk.rcsTemplates.getTemplate(p.connection_id, p.brand, p.messagebase_id, {
        signal,
      }),
  );
  tool(
    "list_rcs_template_common_formats",
    "Read one bounded window of the brand's common RCS formats, optionally narrowed to a declared product code or card type. No automatic pagination and no invented filter.",
    schema.rcsCommonListInput,
    false,
    (sdk, p, signal) => {
      const { connection_id, brand, ...query } = p;
      return sdk.rcsTemplates.listCommonFormats(connection_id, brand, query, {
        signal,
      });
    },
  );
  tool(
    "get_rcs_template_common_format",
    "Read one common RCS format of a connection and brand by its provider messagebase id. Read-only catalog detail; it submits nothing.",
    schema.rcsCommonInput,
    false,
    (sdk, p, signal) =>
      sdk.rcsTemplates.getCommonFormat(p.connection_id, p.brand, p.messagebase_id, {
        signal,
      }),
  );
  tool(
    "list_rcs_template_forms",
    "Read one bounded window of the brand's RCS template forms, optionally narrowed by card type, business condition, category or a declared business service. No automatic pagination.",
    schema.rcsFormListInput,
    false,
    (sdk, p, signal) => {
      const { connection_id, brand, ...query } = p;
      return sdk.rcsTemplates.listForms(connection_id, brand, query, {
        signal,
      });
    },
  );
  tool(
    "get_rcs_template_form",
    "Read one RCS template form with its declared parameters, policy and guide. Read-only: this does not author or submit a template.",
    schema.rcsFormInput,
    false,
    (sdk, p, signal) =>
      sdk.rcsTemplates.getForm(p.connection_id, p.brand, p.form_id, {
        signal,
      }),
  );
  tool(
    "list_rcs_template_form_logos",
    "Read the closed logo metadata a form offers: id, type and declared dimensions. Never returns a provider URL or the logo bytes.",
    schema.rcsFormInput,
    false,
    (sdk, p, signal) =>
      sdk.rcsTemplates.listFormLogos(p.connection_id, p.brand, p.form_id, {
        signal,
      }),
  );
  tool(
    "submit_rcs_template_operation",
    "MUTATING: submit one RCS template lifecycle command, either cancel or delete, for an exact messagebase id. Requires explicit management opt-in and a caller-owned idempotencyKey. An UNKNOWN outcome is reported as unknown: this tool never polls or retries it, and template authoring commands are not exposed here.",
    schema.rcsOperationSubmitInput,
    true,
    (sdk, p, signal) => {
      const target = { messagebase_id: p.messagebase_id };
      const command =
        p.operation === "cancel"
          ? ({ operation: "cancel", cancel: target } as const)
          : ({ operation: "delete", delete: target } as const);
      return sdk.rcsTemplates.submitOperation(
        p.connection_id,
        p.brand,
        command,
        { idempotencyKey: p.idempotencyKey, signal },
      );
    },
  );
  tool(
    "lookup_rcs_template_operation",
    "Resolve an uncertain RCS template submission by reading the attempt stored under a caller-owned idempotencyKey. This is a read: it changes nothing, never repeats the submission, and reports an UNKNOWN outcome as unknown.",
    schema.rcsOperationLookupInput,
    false,
    (sdk, p, signal) =>
      sdk.rcsTemplates.lookupOperation(p.connection_id, p.brand, {
        idempotencyKey: p.idempotencyKey,
        signal,
      }),
  );
  tool(
    "get_rcs_template_operation",
    "Read one recorded RCS template operation attempt by its id, with its durable outcome and any replay evidence. An UNKNOWN outcome stays unknown; nothing is polled or retried.",
    schema.rcsOperationInput,
    false,
    (sdk, p, signal) =>
      sdk.rcsTemplates.getOperation(p.connection_id, p.brand, p.attempt_id, {
        signal,
      }),
  );
  tool(
    "get_rcs_template_file",
    "Read one RCS template file binding of a connection and brand: its declared digest, size and retirement state. Never returns the stored bytes.",
    schema.rcsFileInput,
    false,
    (sdk, p, signal) =>
      sdk.rcsTemplates.getFile(p.connection_id, p.brand, p.file_id, {
        signal,
      }),
  );
  tool(
    "retire_rcs_template_file",
    "MUTATING: retire one RCS template file binding locally so later commands cannot cite it. Requires explicit management opt-in. This route declares no Idempotency-Key, so none is accepted or sent, and no provider-side deletion is attempted or claimed.",
    schema.rcsFileInput,
    true,
    (sdk, p, signal) =>
      sdk.rcsTemplates.retireFile(p.connection_id, p.brand, p.file_id, {
        signal,
      }),
    destructiveWrite,
  );
  tool(
    "list_automation_routines",
    "Read the member workspace's automation routines: each declared feature key with its enabled flag, weekday mask, send hour, version and the member's own copy and sender when set.",
    schema.noInput,
    false,
    (sdk, _parsed, signal) => sdk.automation.listRoutines({ signal }),
  );
  tool(
    "set_automation_routine",
    "MUTATING: set one automation routine for a declared feature key at an expected version, with the weekday mask, the send hour and, together, the sender and the body the member authored. Requires explicit management opt-in and a caller-owned idempotencyKey. Configuration only: nothing is sent by this call.",
    schema.automationRoutineSetInput,
    true,
    (sdk, p, signal) => {
      const { feature_key, idempotencyKey, ...setting } = p;
      return sdk.automation.setRoutine(feature_key, setting, {
        idempotencyKey,
        signal,
      });
    },
  );
  tool(
    "preview_automation_pending",
    "Read what one automation routine's next run would consider: the pending count and up to ten masked targets with their decisions. A preview only; nothing has been sent and nothing is scheduled by reading it.",
    schema.automationPreviewInput,
    false,
    (sdk, p, signal) =>
      sdk.automation.pendingPreview(p.feature_key, { signal }),
  );
  tool(
    "list_automation_exclusions",
    "Read one bounded page of the member workspace's active automation exclusions with masked recipients and their sources. No automatic pagination.",
    schema.automationExclusionListInput,
    false,
    (sdk, p, signal) => sdk.automation.listExclusions(p, { signal }),
  );
  tool(
    "create_automation_exclusion",
    "MUTATING: exclude one E.164 recipient from the member workspace's automation runs. Requires explicit management opt-in and a caller-owned idempotencyKey. The number is passed through exactly as given; nothing is retried.",
    schema.automationExclusionCreateInput,
    true,
    (sdk, p, signal) =>
      sdk.automation.createExclusion(p.recipient, {
        idempotencyKey: p.idempotencyKey,
        signal,
      }),
  );
  tool(
    "release_automation_exclusion",
    "MUTATING: release one automation exclusion at an expected version so its recipient is considered again. Requires explicit management opt-in and a caller-owned idempotencyKey. A stale version is rejected by the server and nothing is retried.",
    schema.automationExclusionReleaseInput,
    true,
    (sdk, p, signal) =>
      sdk.automation.releaseExclusion(
        p.exclusion_id,
        p.expected_version,
        { idempotencyKey: p.idempotencyKey, signal },
      ),
    destructiveWrite,
  );
  tool(
    "create_automation_exclusion_link",
    "MUTATING: mint one bounded unsubscribe token for an E.164 recipient, returning the token and its expiry. Requires explicit management opt-in and a caller-owned idempotencyKey. It creates a link only: no exclusion is recorded and no message is sent.",
    schema.automationExclusionLinkInput,
    true,
    (sdk, p, signal) =>
      sdk.automation.createExclusionLinks(p.recipient, {
        idempotencyKey: p.idempotencyKey,
        signal,
      }),
  );
}
