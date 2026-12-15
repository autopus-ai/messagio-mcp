import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-account-schemas.js";
import {
  memberTool,
  type MemberExecute,
  destructiveWrite,
} from "./member-tool-kit.js";

// registerMemberAccountTools exposes the member wallet, proof preference, notification
// recipient and sender review/evidence/preference surfaces. Deliberate exclusions: every
// funding and refund money mutation (the SDK exposes none, and no description here promises a
// charge, refund or settlement) and sender-evidence deletion, which irreversibly destroys the
// compliance evidence a live registration or appeal still cites.
export function registerMemberAccountTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  const tool = memberTool(server, execute);

  tool(
    "get_wallet_alert_settings",
    "Read the configured member workspace's low-balance alert settings: whether the alert is enabled, its exact decimal threshold and the stored version. Reports a preference only; it never charges, refunds or settles anything.",
    schema.noInput,
    false,
    (sdk, _input, signal) => sdk.wallet.getAlertSettings({ signal }),
  );
  tool(
    "replace_wallet_alert_settings",
    "MUTATING: replace the low-balance alert settings at an expected version. Requires explicit management opt-in and a caller-owned idempotencyKey. The threshold is sent verbatim as the decimal string given, never re-scaled. This changes a notification preference only; it moves no money.",
    schema.walletAlertReplaceInput,
    true,
    (sdk, input, signal) =>
      sdk.wallet.replaceAlertSettings(
        {
          enabled: input.enabled,
          threshold_krw: input.threshold_krw,
          expected_version: input.expected_version,
        },
        { idempotencyKey: input.idempotencyKey, signal },
      ),
  );
  tool(
    "list_funding_orders",
    "Read the member workspace's funding orders with their exact whole-KRW amounts and states. PENDING and UNKNOWN are reported as given. Read-only history: this tool cannot create, confirm or reconcile a funding order.",
    schema.noInput,
    false,
    (sdk, _input, signal) => sdk.wallet.listFundingOrders({ signal }),
  );
  tool(
    "get_funding_order",
    "Read one funding order of the member workspace by its id, with its exact whole-KRW amount and state. Read-only: no funding order is created, confirmed or reconciled here.",
    schema.fundingOrderInput,
    false,
    (sdk, input, signal) =>
      sdk.wallet.getFundingOrder(input.order_id, { signal }),
  );
  tool(
    "list_refunds",
    "Read one bounded page of the member workspace's refund requests with their exact gross, fee and net whole-KRW amounts. No automatic pagination. Read-only: no refund is requested, dispatched or withdrawn here.",
    schema.refundListInput,
    false,
    (sdk, input, signal) => sdk.wallet.listRefunds(input, { signal }),
  );
  tool(
    "get_refund",
    "Read one refund request of the member workspace, including its allocations and exact whole-KRW amounts. A RESERVED or UNKNOWN state is reported as given. Read-only: this promises no payout.",
    schema.refundInput,
    false,
    (sdk, input, signal) => sdk.wallet.getRefund(input.refund_id, { signal }),
  );
  tool(
    "get_refund_request_by_idempotency_key",
    "Resolve an uncertain refund submission by reading the refund request stored under a caller-owned idempotency key. Read-only lookup; it never repeats or retries the submission and promises no payout.",
    schema.refundByKeyInput,
    false,
    (sdk, input, signal) =>
      sdk.wallet.getRefundRequestByIdempotencyKey(input.idempotency_key, {
        signal,
      }),
  );
  tool(
    "get_proof_settings",
    "Read the member workspace's tax proof preference document: method, version, verification state and the stored fields, with a cash identity shown only as its mask. Never returns a full cash identity number.",
    schema.noInput,
    false,
    (sdk, _input, signal) => sdk.proofSettings.get({ signal }),
  );
  tool(
    "replace_proof_settings",
    "MUTATING: replace the tax proof preference document at an expected version. Requires explicit management opt-in and a caller-owned idempotencyKey. Sets how future proofs are issued; it issues no document and moves no money.",
    schema.proofSettingsReplaceInput,
    true,
    (sdk, input, signal) =>
      sdk.proofSettings.replace(
        { expected_version: input.expected_version, settings: input.settings },
        { idempotencyKey: input.idempotencyKey, signal },
      ),
  );
  tool(
    "list_notification_recipients",
    "Read the account's notification recipient roster: display name, phone, optional email, selected channels, the enabled flag and each row's version. Own account only; no operator roster is reachable.",
    schema.noInput,
    false,
    (sdk, _input, signal) => sdk.notificationRecipients.list({ signal }),
  );
  tool(
    "create_notification_recipient",
    "MUTATING: add one notification recipient to the account roster. Requires explicit management opt-in. This route declares no Idempotency-Key, so none is accepted or sent; read the roster after an uncertain result instead of retrying.",
    schema.recipientCreateInput,
    true,
    (sdk, input, signal) => sdk.notificationRecipients.create(input, { signal }),
  );
  tool(
    "update_notification_recipient",
    "MUTATING: change one notification recipient at an expected version, passing at least one field; a null email clears the stored address. Requires explicit management opt-in. No key is declared by this route, so none is sent and nothing is retried.",
    schema.recipientUpdateInput,
    true,
    (sdk, input, signal) => {
      const { recipient_id, ...patch } = input;
      return sdk.notificationRecipients.update(recipient_id, patch, { signal });
    },
  );
  tool(
    "delete_notification_recipient",
    "MUTATING: remove one notification recipient at an expected version. Requires explicit management opt-in. The row is gone afterwards and alerts stop reaching that contact; a stale version is rejected by the server and nothing is retried.",
    schema.recipientDeleteInput,
    true,
    (sdk, input, signal) =>
      sdk.notificationRecipients.remove(
        input.recipient_id,
        { expected_version: input.expected_version },
        { signal },
      ),
    destructiveWrite,
  );
  tool(
    "get_sender_registration",
    "Read one sender's registration review state in the member workspace: branch, number type, masked canonical number, review state, the pinned policy/notice/retention versions and any member-visible rejection. No reviewer identity or operator note is returned.",
    schema.senderRegistrationInput,
    false,
    (sdk, input, signal) =>
      sdk.senderReview.getRegistration(input.sender_id, { signal }),
  );
  tool(
    "appeal_sender_registration",
    "MUTATING: appeal a rejected sender registration, pinning the registration and policy versions read, the rejection id and the replacement evidence documents. Requires explicit management opt-in and a caller-owned idempotencyKey. Submits an appeal; it does not approve the sender.",
    schema.senderAppealInput,
    true,
    (sdk, input, signal) => {
      const { sender_id, idempotencyKey, ...body } = input;
      return sdk.senderReview.appeal(sender_id, body, {
        idempotencyKey,
        signal,
      });
    },
  );
  tool(
    "get_company_registration",
    "Read one company registration of the member workspace: applicant role, status, version, authority fence, masked registration number and any member-visible rejection. The plain registration number stays out of the response.",
    schema.companyRegistrationInput,
    false,
    (sdk, input, signal) =>
      sdk.senderReview.getCompanyRegistration(input.company_registration_id, {
        signal,
      }),
  );
  tool(
    "create_company_registration",
    "MUTATING: submit a company registration with the applicant role, registration number, invoice mailbox, the evidence tokens already obtained and the pinned notice/retention versions. Requires explicit management opt-in and a caller-owned idempotencyKey. Submits for review; it grants no approval.",
    schema.companyCreateInput,
    true,
    (sdk, input, signal) => {
      const { idempotencyKey, ...body } = input;
      return sdk.senderReview.createCompanyRegistration(body, {
        idempotencyKey,
        signal,
      });
    },
  );
  tool(
    "appeal_company_registration",
    "MUTATING: appeal a rejected company registration at an expected version, citing the rejection id, the pinned notice/retention versions and the replacement documents. Requires explicit management opt-in and a caller-owned idempotencyKey. Submits an appeal only.",
    schema.companyAppealInput,
    true,
    (sdk, input, signal) => {
      const { company_registration_id, idempotencyKey, ...body } = input;
      return sdk.senderReview.appealCompanyRegistration(
        company_registration_id,
        body,
        { idempotencyKey, signal },
      );
    },
  );
  tool(
    "observe_company_business_status",
    "MUTATING: record one business-status observation for a ten-digit registration number and return the verified status with its evidence token. Requires explicit management opt-in. This route declares no Idempotency-Key, so none is accepted or sent; it verifies a number only and registers nothing.",
    schema.businessStatusInput,
    true,
    (sdk, input, signal) =>
      sdk.senderReview.observeCompanyBusinessStatus(input, { signal }),
  );
  tool(
    "get_sender_evidence_policy",
    "Read the sender-evidence policy a member upload must cite: the current notice and retention versions, the accepted document kinds and the declared file rules. Uploads themselves carry opaque file bytes and are not exposed here.",
    schema.noInput,
    false,
    (sdk, _input, signal) => sdk.senderEvidence.policy({ signal }),
  );
  tool(
    "get_sender_evidence_document",
    "Read one stored sender-evidence document's metadata: purpose, kind, mime, byte size and version. Never returns the stored file bytes, and this adapter exposes no way to delete the document.",
    schema.evidenceDocumentInput,
    false,
    (sdk, input, signal) =>
      sdk.senderEvidence.get(input.evidence_id, { signal }),
  );
  tool(
    "set_sender_display_name",
    "MUTATING: set one sender's display name at an expected metadata version. Requires explicit management opt-in. The name is stored verbatim with no trim or normalisation. This route declares no Idempotency-Key, so none is accepted or sent, and it changes no registration state.",
    schema.senderDisplayNameInput,
    true,
    (sdk, input, signal) =>
      sdk.senderPreferences.setDisplayName(
        input.sender_id,
        {
          display_name: input.display_name,
          expected_version: input.expected_version,
        },
        { signal },
      ),
  );
  tool(
    "set_default_sender",
    "MUTATING: set the member workspace's default sender at an expected version. Requires explicit management opt-in. This route declares no Idempotency-Key, so none is accepted or sent. It selects which sender later sends use; it sends nothing and approves nothing.",
    schema.defaultSenderInput,
    true,
    (sdk, input, signal) => sdk.senderPreferences.setDefault(input, { signal }),
  );
}
