import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-kakao-schemas.js";
import {
  memberTool,
  type MemberExecute,
} from "./member-tool-kit.js";

// registerMemberKakaoTools exposes the member half of the Kakao catalogue family: the category
// catalogue, the shared quick-use group, the brand-message template reads and the workspace's
// own image assets, plus the favourite toggle and brand-template authoring behind the
// management opt-in.
//
// Deliberate exclusions, stated rather than implied:
//   - Nothing here sends a message. The brand-message template is authoring only; composing,
//     scheduling or broadcasting one is not reachable from this family and none is invented.
//   - No submission tool. Registering a template with the vendor moves it to PENDING, approval
//     arrives out of band and there is no member route that withdraws it, so a model cannot
//     undo one. It stays a deliberate human act.
//   - No deletion tool, single or batch. Neither has an inverse route, and the batch form
//     silently skips what the workspace does not own, which is exactly the shape a model
//     should not be able to fire.
//   - No asset declaration tool. It spends a vendor image-host call, mints records with no
//     delete route, and the bytes are the caller's own file, which a model does not hold.
//     Reading the existing assets is enough to reference one by id.
//   - The favourite toggle is two tools, not one with a boolean, so favouriting cannot happen
//     by a model that meant to unfavourite. Both are idempotent and neither declares an
//     idempotency key, so none is sent or minted.
//   - Head 72's fallback configuration is read-only here. Configuring, replacing, deleting or
//     repointing a fallback decides that an SMS-family message will later be sent to the
//     recipients a Kakao send failed for, with no further human act, so a write tool would be
//     a deferred send. The read is exposed so a model can report what is configured.
//   - Head 72's broadcast lifecycle is read-only here, and each exclusion is a separate
//     decision. The broadcast read and the estimate query are exposed: the first states what
//     the provider reports, and the second spends nothing and stores nothing. Requesting a
//     broadcast is not exposed, because it is pre-charged and therefore spends money.
//     Terminating is not exposed, because it is irreversible. Resuming is not exposed, because
//     it resumes sending, and pausing is not exposed either: its only inverse is a resume, and
//     the provider's status is authoritative, so a paused broadcast cannot be promised back.
//     The group dispatch-now claim sends and spends, and the group cancellation delegates a
//     refund it cannot withdraw, so neither is exposed.
export function registerMemberKakaoTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  const tool = memberTool(server, execute);

  tool(
    "list_kakao_template_categories",
    "Read the provider-owned Kakao template category catalogue. The answer carries a `populated` flag: while it is false no credential has synced the catalogue, so a template's category code is not checked against it at all, and that is a different state from a synced catalogue that happens to hold no row. Do not infer either state from the length of the list. There is no category tree: grouping is the group name plus the six-digit hierarchical code, and 999999 is the unclassified default. Read-only.",
    schema.noInput,
    false,
    (sdk, _input, signal) => sdk.kakaoCatalog.categories({ signal }),
  );
  tool(
    "list_kakao_quick_use_templates",
    "Read the single shared quick-use Kakao template group, optionally narrowed by exact category code, a case-insensitive keyword over the template code, display name, vendor template name and content, and favourites only. The answer carries a `group_configured` flag: while it is false the shared vendor group identifier is unset, which is a different state from a configured group holding no eligible template. Eligibility is the server's: an unapproved or deleted template is never returned whatever is asked for. Rows are ordered updated-then-created descending. These are shared catalogue rows, not this workspace's templates. Read-only.",
    schema.quickUseInput,
    false,
    (sdk, input, signal) => sdk.kakaoCatalog.quickUseTemplates(input, { signal }),
  );
  tool(
    "favorite_kakao_quick_use_template",
    "MUTATING: mark one shared quick-use template as a favourite. Requires explicit management opt-in. The favourite is keyed by the account and the template alone, so it is NOT workspace data: it becomes visible in every workspace this account belongs to. The write is an upsert and the answer is the whole favourite id set, so a repeat is the same answer rather than a second effect; the route declares no idempotency key and none is sent. The server re-checks that the template is still in the shared group and still eligible, and refuses a stale one.",
    schema.favouriteInput,
    true,
    (sdk, input, signal) =>
      sdk.kakaoCatalog.favourite(input.template_id, { signal }),
  );
  tool(
    "unfavorite_kakao_quick_use_template",
    "MUTATING: remove one shared quick-use template from the account's favourites. Requires explicit management opt-in. The delete is idempotent: unfavouriting a template that is not favourited is not an error and answers the same favourite id set, so it is safe to repeat and no idempotency key exists for it. Like the favourite write, this acts on account-scoped state and is therefore visible in every workspace this account belongs to.",
    schema.favouriteInput,
    true,
    (sdk, input, signal) =>
      sdk.kakaoCatalog.unfavourite(input.template_id, { signal }),
  );
  tool(
    "list_kakao_brand_templates",
    "Read the brand-message templates of one Kakao send profile in the configured member workspace. Each row carries its format (TEXT, IMAGE, WIDE, WIDE_ITEM_LIST or CAROUSEL_FEED), its saved body, its own lifecycle status (DRAFT, PENDING, APPROVED, REJECTED or DELETED) and its version. A saved body keeps its variable placeholders verbatim: substitution happens at send and nothing here renders one. Read-only.",
    schema.brandListInput,
    false,
    (sdk, input, signal) =>
      sdk.kakaoBrandTemplates.list(input.profile_id, { signal }),
  );
  tool(
    "get_kakao_brand_template",
    "Read one brand-message template of a Kakao send profile by id, with its format, saved body, status and version. The version is what an update must state, so read it here before authoring an edit. A PENDING template is awaiting the vendor's out-of-band decision and is not approved; an absent vendor code means the credential-blocked vendor registration has not minted one. Read-only.",
    schema.brandTemplateInput,
    false,
    (sdk, input, signal) =>
      sdk.kakaoBrandTemplates.get(input.profile_id, input.template_id, {
        signal,
      }),
  );
  tool(
    "list_kakao_brand_assets",
    "Read the image assets this member workspace owns, each with its format, measured width, height and byte size, its content type and the vendor-minted URL. An asset is workspace-owned: a template referencing an unknown or foreign asset is refused, so these ids are the only ones a brand-message draft may reference. There is no tool that uploads an image: the vendor image host mints every URL and that call needs a credential this client does not carry. Read-only.",
    schema.noInput,
    false,
    (sdk, _input, signal) => sdk.kakaoBrandTemplates.assets({ signal }),
  );
  tool(
    "create_kakao_brand_template",
    "MUTATING: author a new brand-message template for one Kakao send profile. Requires explicit management opt-in. This sends no message and registers nothing with the vendor: the template is saved as a DRAFT, and submitting it for approval is a separate human act no tool performs. The format is the discriminant of the body, and a body member the format does not declare is refused before the request. Component counts are checked locally: five buttons for text and image, two for wide and the item list, one main item with two or three sub-items, and one to six carousel cards - at most five when any card carries a header, at least two when none does. Every image must be an asset id this workspace already owns, read from list_kakao_brand_assets. Content lengths and other vendor ceilings are enforced by the server, which carries their configured values. Variables in the body are kept verbatim for substitution at send. The route declares no idempotency key, so none is sent; if the outcome is uncertain, list the profile's templates rather than authoring again.",
    schema.brandCreateInput,
    true,
    (sdk, input, signal) =>
      sdk.kakaoBrandTemplates.create(input.profile_id, input.draft, { signal }),
  );
  tool(
    "update_kakao_brand_template",
    "MUTATING: replace one brand-message template's whole draft at an exact expected version. Requires explicit management opt-in. It sends no message and registers nothing with the vendor. The version is the caller's own read of the template, so a concurrent edit is refused by the server rather than overwritten: read the template first and state the version it reported. The draft is validated per format exactly as for authoring a new one, including the component counts and the workspace-owned asset ids. No idempotency key exists for this route; on an uncertain outcome, read the template back and compare its version instead of writing again.",
    schema.brandUpdateInput,
    true,
    (sdk, input, signal) =>
      sdk.kakaoBrandTemplates.update(
        input.profile_id,
        input.template_id,
        input.draft,
        input.expected_version,
        { signal },
      ),
  );
  tool(
    "get_kakao_template_fallback",
    "Read the SMS-family fallback configured for one Kakao brand-message template: its channel (SMS, LMS or MMS), sender number, untemplated body and title, its advertising flag, any MMS images, and the advertising trio (unsubscribe number, unsubscribe code and company name) when stored. The body is untemplated and is sent exactly as configured; no variable in it is rendered. The fallback fires server-side, once, after result aggregation and only for the recipients the Kakao send failed for. The advertising trio is surfaced but never required, and an absent advertising flag means true. Every read also carries `advertising_compliance`: the server's own judgement of the advertising label, naming which of the three required elements (AD_PREFIX, UNSUBSCRIBE_NUMBER, COMPANY_NAME) are still missing, whether it is currently enforced, and which stage judged it. Report that state as given and never recompute it from the body: while `enforced` is false an incomplete label was still stored and still sends. A template with no fallback answers not-found rather than an empty row. Read-only: configuring, replacing, deleting or repointing a fallback is not exposed, because it decides that a message will later be sent without a further human act.",
    schema.fallbackInput,
    false,
    (sdk, input, signal) =>
      sdk.kakaoFallback.get(input.template_id, { signal }),
  );
  tool(
    "get_kakao_broadcast",
    "Read one Kakao brand-message broadcast as a reader sees it: the prefixed group id, the shared send-group status (RESERVED, PROCESSING, SENDING, DONE, FAILED or CANCELLED) and the total. The group id carries a BROADCAST- prefix so it cannot be confused with an ordinary send group. The total is the largest of the expected, sent and current counts, not their sum: they are three observations of one population. The status is the provider's and it is authoritative - a broadcast this workspace paused may already have moved on. Read-only: requesting, pausing, resuming and terminating a broadcast are not exposed, because a request is pre-charged and a termination cannot be undone.",
    schema.broadcastInput,
    false,
    (sdk, input, signal) => sdk.kakaoBroadcast.get(input.broadcast_id, { signal }),
  );
  tool(
    "get_kakao_broadcast_estimate",
    "Ask the provider how many recipients a broadcast would be expected to reach and how long it would be expected to take, for one send profile, one fourteen-digit start instant and one positive total. This stores nothing, charges nothing and creates no broadcast: it is a provider query, and the answer is the provider's estimate rather than a guarantee. A broadcast is schedule-only and requesting one spends money, so no tool here requests one - use this estimate to inform a human decision.",
    schema.broadcastEstimateInput,
    false,
    (sdk, input, signal) =>
      sdk.kakaoBroadcast.estimate(
        {
          profile_id: input.profile_id,
          start_instant: input.start_instant,
          total: input.total,
        },
        { signal },
      ),
  );
}
