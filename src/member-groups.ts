import { registerMemberEditorTools } from "./member-editor-tools.js";
import { McpServer, type CallToolResult } from "@modelcontextprotocol/server";
import { MsgmcpMemberClient } from "@messagio/sdk";
import { registerMemberTools } from "./member-tools.js";
import { registerMemberReservationTools } from "./member-reservation-tools.js";
import { registerMemberMessagingTools } from "./member-messaging-tools.js";
import { registerMemberAccountTools } from "./member-account-tools.js";
import { registerMemberCatalogTools } from "./member-catalog-tools.js";
import { registerMemberInboxTools } from "./member-inbox-tools.js";
import { registerMemberCustomerInboxTools } from "./member-customer-inbox-tools.js";
import { registerMemberDirectoryTools } from "./member-directory-tools.js";
import { registerMemberRechargeTools } from "./member-recharge-tools.js";
import { registerMemberProofTools } from "./member-proof-tools.js";
import { registerMemberVoucherTools } from "./member-voucher-tools.js";
import { registerMemberKakaoTools } from "./member-kakao-tools.js";
import { registerMemberRcsAdminTools } from "./member-rcs-admin-tools.js";
import { registerMemberCashTools } from "./member-cash-tools.js";
import { registerMemberSettlementTools } from "./member-settlement-tools.js";
import { registerMemberRcsSendTools } from "./member-rcs-send-tools.js";
import { registerMemberRcsAuthorityTools } from "./member-rcs-authority-tools.js";
import { registerMemberRcsContentTools } from "./member-rcs-content-tools.js";
import { registerMemberRecipientFileTools } from "./member-recipient-file-tools.js";
import { registerMemberAdChannelTools } from "./member-ad-channel-tools.js";
import { registerMemberExperimentTools } from "./member-experiment-tools.js";
import { registerMemberSenderLimitTools } from "./member-sender-limit-tools.js";
import { registerMemberBrandSendTools } from "./member-brand-send-tools.js";
import { registerMemberCrmTools } from "./member-crm-tools.js";
import { registerMemberCrmGrowthTools } from "./member-crm-growth-tools.js";
import { registerMemberCrmInsightsTools } from "./member-crm-insights-tools.js";
import { registerMemberAutomationTools } from "./member-automation-tools.js";
import { registerMemberCrmWriteTools } from "./member-crm-write-tools.js";
import { registerMemberAutomationWriteTools } from "./member-automation-write-tools.js";

type Execute = (
  signal: AbortSignal,
  mutation: boolean,
  run: (sdk: MsgmcpMemberClient, signal: AbortSignal) => Promise<unknown>,
) => Promise<CallToolResult>;

// Every member tool group is registered on the same member executor, so the list is the
// registration: one entry per family, in the order the heads landed. Each group decides for
// itself which of its routes belong in an agent surface, and states why in its own module.
const groups = [
  registerMemberTools,
  registerMemberReservationTools,
  registerMemberMessagingTools,
  registerMemberAccountTools,
  registerMemberCatalogTools,
  registerMemberInboxTools,
  registerMemberCustomerInboxTools,
  registerMemberDirectoryTools,
  registerMemberRechargeTools,
  registerMemberProofTools,
  registerMemberVoucherTools,
  registerMemberKakaoTools,
  registerMemberRcsAdminTools,
  registerMemberCashTools,
  registerMemberSettlementTools,
  registerMemberRcsSendTools,
  registerMemberRcsAuthorityTools,
  registerMemberRcsContentTools,
  registerMemberRecipientFileTools,
  registerMemberAdChannelTools,
  registerMemberExperimentTools,
  registerMemberSenderLimitTools,
  registerMemberBrandSendTools,
  registerMemberCrmTools,
  registerMemberCrmInsightsTools,
  registerMemberCrmGrowthTools,
  registerMemberEditorTools,
  registerMemberAutomationTools,
  registerMemberCrmWriteTools,
  registerMemberAutomationWriteTools,
];

// The member-session tools are beta: the API-key tools are the stable public surface, while the
// console workspace-management routes behind these may change before 1.0 and sit outside the
// semver promise. Every member tool says so at the start of its description, where an agent and
// a person choosing tools both read it.
export const MEMBER_BETA_NOTE = "[Beta: member console API, may change before 1.0] ";

// A mutating tool keeps its leading "MUTATING:" warning first; the beta note follows it.
export function betaDescription(description: string): string {
  const mutating = /^MUTATING:\s*/.exec(description)?.[0] ?? "";
  return `${mutating}${MEMBER_BETA_NOTE}${description.slice(mutating.length)}`;
}

function withBetaNote(server: McpServer): McpServer {
  return new Proxy(server, {
    get(target, property, receiver) {
      if (property !== "registerTool") return Reflect.get(target, property, receiver);
      return (name: string, config: { description?: string }, ...rest: unknown[]) =>
        (target.registerTool as (...args: unknown[]) => unknown)(
          name,
          { ...config, description: betaDescription(config.description ?? "") },
          ...rest,
        );
    },
  });
}

export function registerMemberGroups(server: McpServer, execute: Execute): void {
  const beta = withBetaNote(server);
  for (const register of groups) register(beta, execute);
}
