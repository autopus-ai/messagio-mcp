import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-rcs-admin-schemas.js";
import {
  memberTool,
  type MemberExecute,
} from "./member-tool-kit.js";

// registerMemberRcsAdminTools exposes head 73's member surface: the chatbot reads, the
// id-availability check, the per-brand template fallback reads, the layout surface and the four
// daily statistics aggregates, plus the three layout writes behind the management opt-in.
//
// Deliberate exclusions, each its own decision rather than one blanket rule:
//   - No chatbot create or update tool. Both forward a submission to the provider, approval
//     arrives out of band and nothing here decides it, so a model cannot see or undo the
//     outcome of what it started.
//   - No approval-cancellation tool. Withdrawing a submission is irreversible: resubmitting is
//     a new act that restarts the provider's review from the beginning.
//   - No chatbot delete tool. It has no inverse route.
//   - No subscription-certificate tool. The body is provider certificate material, its accepted
//     types and size cap are operator configuration, and the call needs an RBC credential this
//     client does not carry. It is credential-blocked and is not faked here.
//   - No fallback write tool. Storing an RCS template fallback decides that an SMS-family
//     message will later be sent for the failures with no further human act, so a write tool
//     would be a deferred send. The reads are exposed so a model can report what is configured.
//   - No layout delete tool. It has no inverse route, unlike the two layout writes and the
//     usage toggle, each of which a later write the member owns puts back.
export function registerMemberRcsAdminTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  const tool = memberTool(server, execute);

  tool(
    "list_rcs_chatbots",
    "Read one page of the RCS chatbots of one brand under one connection. The limit is required: the route refuses a listing that states none, and no page size is invented here. Each row carries the state the provider reported, in our eleven-value vocabulary: UNKNOWN plus the ten Korean labels. That vocabulary is a superset of the provider's seven - the four update-phase labels and UNKNOWN are states we persist and the provider never reports - and a status outside the eleven is a protocol failure rather than a value coerced to UNKNOWN. Approval belongs to the provider: these rows record its decision and nothing here makes one. Read-only: creating, updating, deleting a chatbot and withdrawing its approval are not exposed, because each forwards an out-of-band provider decision or has no inverse.",
    schema.chatbotListInput,
    false,
    (sdk, input, signal) =>
      sdk.rcsChatbotAdmin.listChatbots(
        input.connection_id,
        input.brand_id,
        { limit: input.limit, offset: input.offset },
        { signal },
      ),
  );
  tool(
    "get_rcs_chatbot_availability",
    "Check whether one chatbot id can be registered for this brand. The answer is three-way and deliberately not a boolean: NOT_REGISTERED means the id is free, REGISTERED_TO_US means this corporation already holds it, and REGISTERED_ELSEWHERE means another corporation does. The last two are refused for different reasons and a caller acts differently on each, so do not collapse them. Read-only.",
    schema.chatbotInput,
    false,
    (sdk, input, signal) =>
      sdk.rcsChatbotAdmin.chatbotAvailability(
        input.connection_id,
        input.brand_id,
        input.chatbot_id,
        { signal },
      ),
  );
  tool(
    "list_rcs_template_fallbacks",
    "Read one page of the SMS-family fallbacks stored for one brand. The limit is required and no page size is invented here. Each row carries its message type (SMS, LMS or MMS), sending number, message, up to three MMS images, the required advertiser name and the required unsubscribe pair (an 080 number and its PIN), plus `advertising`: the fail-closed decision taken from the sender's flag alone, so an absent flag means the send is advertising, and `advertising_compliance`: the server's judgement of the advertising label on the same three elements a Kakao fallback is judged by (AD_PREFIX, UNSUBSCRIBE_NUMBER, COMPANY_NAME), with the missing ones named and the enforcement stage stated. Read-only: storing a fallback is not exposed, because it decides that a message will later be sent for the failures without a further human act.",
    schema.fallbackListInput,
    false,
    (sdk, input, signal) =>
      sdk.rcsChatbotAdmin.listTemplateFallbacks(
        input.connection_id,
        input.brand_id,
        { limit: input.limit, offset: input.offset },
        { signal },
      ),
  );
  tool(
    "get_rcs_template_fallback",
    "Read the SMS-family fallback stored for one brand and one message base. The advertiser name and both halves of the unsubscribe pair are required by the provider's payload, unlike the Kakao equivalent where they are optional. `advertising` is the fail-closed decision: an absent sender flag means the send is advertising, and that decision is never taken from the template or the message header. Whether that advertising send is correctly labelled is stated separately in `advertising_compliance`, element by element, and is never inferred here. A message base with no fallback answers not-found rather than an empty row. Read-only.",
    schema.fallbackInput,
    false,
    (sdk, input, signal) =>
      sdk.rcsChatbotAdmin.templateFallback(
        input.connection_id,
        input.brand_id,
        input.messagebase_id,
        { signal },
      ),
  );
  tool(
    "list_rcs_brand_layouts",
    "Read the layouts of one brand together with `rules_fetched`. That flag is the inert-validation state: while it is false no provider rule catalogue has been fetched, so every arrangement is admitted unchecked, which is a different fact from an arrangement that was validated and found correct. Never infer validity from a layout that saved - read this flag. Each layout carries its product code, its name, its ordered components with their HEADER, BODY or FOOTER slot and the provider's own button classification, and whether it is in use. Read-only: deleting a layout is not exposed, because it has no inverse route.",
    schema.layoutSurfaceInput,
    false,
    (sdk, input, signal) =>
      sdk.rcsChatbotAdmin.listLayouts(input.connection_id, input.brand_id, { signal }),
  );
  tool(
    "list_rcs_statistics",
    "Read one of the four daily brand-scoped provider aggregates - DELIVERY, BUTTON_CLICK, MENU_CLICK or PROFILE_EXPOSURE - over an inclusive yyyymmdd date range for one group, optionally narrowed to one chatbot. The rows are the provider's and nothing is recomputed here. Two sentinels pass through unchanged and must be reported as sentinels: a `messagebase_id` of the literal NA means the provider could not identify the template, and a `card_number` of 0 means it could not identify the card. Neither means 'none', so do not rewrite either to an empty value or treat them as a real template or card. Read-only.",
    schema.statisticsInput,
    false,
    (sdk, input, signal) =>
      sdk.rcsChatbotAdmin.statistics(
        input.connection_id,
        input.brand_id,
        input.kind,
        {
          start_date: input.start_date,
          end_date: input.end_date,
          group_id: input.group_id,
          chatbot_id: input.chatbot_id,
        },
        { signal },
      ),
  );
  tool(
    "create_rcs_brand_layout",
    "MUTATING: save one new brand layout. Requires explicit management opt-in. This sends no message and submits nothing to the provider for approval: it stores an arrangement of components the brand's templates may later use, and the member owns the route that removes it again. Read list_rcs_brand_layouts first and check `rules_fetched`: while it is false the provider rule catalogue has not been fetched and the arrangement is stored without being validated at all, so a layout that saves is not a layout the provider has accepted. The route declares no idempotency key, so none is sent; on an uncertain outcome list the layouts rather than saving again.",
    schema.layoutCreateInput,
    true,
    (sdk, input, signal) =>
      sdk.rcsChatbotAdmin.createLayout(
        input.connection_id,
        input.brand_id,
        {
          product_code: input.product_code,
          name: input.name,
          components: input.components,
          in_use: input.in_use,
        },
        { signal },
      ),
  );
  tool(
    "update_rcs_brand_layout",
    "MUTATING: replace one brand layout whole, by id. Requires explicit management opt-in. It sends no message and submits nothing for approval, and a later write through the same route puts any arrangement back. The whole component list is replaced, so state every component you intend to keep. While `rules_fetched` is false the arrangement is not validated against the provider's rules at all. No idempotency key exists for this route; on an uncertain outcome read the layouts back instead of writing again.",
    schema.layoutUpdateInput,
    true,
    (sdk, input, signal) =>
      sdk.rcsChatbotAdmin.updateLayout(
        input.connection_id,
        input.brand_id,
        input.layout_id,
        {
          product_code: input.product_code,
          name: input.name,
          components: input.components,
          in_use: input.in_use,
        },
        { signal },
      ),
  );
  tool(
    "set_rcs_brand_layout_usage",
    "MUTATING: mark one brand layout in use or not in use. Requires explicit management opt-in. It is its own route and its own write, it sends nothing, and it is exactly invertible: the opposite value restores the previous state. The flag states whether the brand intends to use the layout; it neither validates the arrangement nor registers anything with the provider.",
    schema.layoutUsageInput,
    true,
    (sdk, input, signal) =>
      sdk.rcsChatbotAdmin.setLayoutUsage(
        input.connection_id,
        input.brand_id,
        input.layout_id,
        input.in_use,
        { signal },
      ),
  );
}
