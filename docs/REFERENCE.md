# Local 메시지오(Messagio) MCP adapter (`msgmcp`)

[설치 안내 · Installation](../README.md)

A local stdio MCP server over the `@messagio/sdk` clients. It exposes the customer
API-key operations (messages, media, wallet, pricing, reporting, exports, sender and suppression
management, quotes) and, when a member session is configured, the member workspace surface
(Kakao, RCS, reservations, CRM, automation, account and cash reads and writes). This adapter speaks stdio.

## Editor drafts in 0.2.0

See the [Korean setup guide and examples](../EDITOR-GUIDE.ko.md). The member tools
`crm_forms`, `email_editor`, `automation_templates` and `crm_get_customer_timeline`
do not publish, activate or send. Transfer the draft object only. Local form metrics describe
the latest submission page, while the remote service returns aggregate counts for the form.

## Run

See the installation guide above for the host command. Keep stdout reserved for MCP protocol messages.

## Configuration

Everything is off by default. Provision these environment variables privately in the host's
server process configuration. A switch is on only when its value is exactly `true`.

| Variable | Effect |
| --- | --- |
| `MSGMCP_MCP_NETWORK_ENABLED` | Master switch. Without it every tool answers `network_disabled` and no request leaves the process. |
| `MSGMCP_MCP_PUBLIC_BASE_URL` | Origin of the public API listener (senders, suppressions, wallet, pricing, quotes). Production: `https://api.messag.io`. |
| `MSGMCP_MCP_P5_BASE_URL` | Origin of the composition listener (preview, send, message reads, media, reporting, exports). Production: `https://api.messag.io`. |
| `MSGMCP_MCP_CUSTOMER_API_KEY` | **Secret.** Scoped customer API key (`<key_id>.<secret>`) sent as the bearer credential of every customer tool. |
| `MSGMCP_MCP_SEND_ENABLED` | Additionally allows the customer mutations that spend or create: `send_message`, `send_message_group`, `create_media`. Without it they answer `send_disabled`. |
| `MSGMCP_MCP_MANAGEMENT_ENABLED` | Additionally allows the management mutations (`create_sender`, `create_suppression`, `release_suppression`, `create_quote`) and **every member mutation**. Without it they answer `management_disabled`. It does not replace `MSGMCP_MCP_SEND_ENABLED`, and the send switch does not replace it. |
| `MSGMCP_MCP_MEMBER_BASE_URL` | Origin of the member API. Required, with the two variables below, for any member tool. |
| `MSGMCP_MCP_MEMBER_SESSION_TOKEN` | **Secret.** A member session credential, sent as the bearer credential of every member tool. It carries that member's role in the workspace, which is broader than a scoped API key. |
| `MSGMCP_MCP_MEMBER_WORKSPACE_ID` | The one workspace the member tools act on. It is bound here and never taken from a tool argument. |

Origins must be `https://` with no path, query, fragment or credentials; plain `http://` is
accepted only for `localhost`, `127.0.0.1` and `[::1]`. Never paste the API key or the session
token into a tool call or a prompt, and do not commit populated host configurations.

What a configuration makes usable:

| Configuration | Usable tools |
| --- | --- |
| Nothing set | None. All tools are listed and every call answers `network_disabled`. |
| Network switch, both customer origins, API key | The customer read tools. |
| + `MSGMCP_MCP_SEND_ENABLED` | + `send_message`, `send_message_group`, `create_media`. |
| + `MSGMCP_MCP_MANAGEMENT_ENABLED` | + the four management mutations. |
| + the three member variables | + the member read tools. |
| + the three member variables and `MSGMCP_MCP_MANAGEMENT_ENABLED` | + the member mutations. |

**Registration is unconditional.** The server lists every tool below whatever is configured; a
tool whose configuration is missing refuses at call time with a fixed code and makes no request:
`network_disabled`, `configuration_invalid` (the customer origins or key are missing or
malformed), `member_unconfigured` (any of the three member variables is missing or malformed),
`send_disabled` or `management_disabled`. A host therefore loads every tool schema even when
only the customer tools can succeed.

## Safety behaviour

- **One tool call is one request.** The SDK's retries are turned off (`maxRetries: 0`), nothing
  paginates automatically, and each call is cut off after 10 seconds. The one exception is
  `send_message` with a `composition_digest`, which previews the same composition first and
  sends nothing when the digest differs (`composition_digest_mismatch`).
- **Idempotency keys are the caller's.** A mutation the API keys by idempotency takes a required
  `idempotencyKey` input. The adapter never generates one and never reuses one across calls.
- **Uncertain outcomes are reported as uncertain.** When a mutation ends in a network failure, a
  timeout or cancellation, a malformed or unexpected answer, or a 5xx, the result is an error
  carrying `"outcome": "uncertain"` and a `retry` instruction: the mutation may already have
  committed. Retry only by hand, with the identical input and the original `idempotencyKey`
  (for a member mutation, after reading the authoritative state). Never retry under a new key.
  A read, and a mutation refused with a definite 4xx, carry no such marker.
- **Step-up refusals are definite.** `post_approval_pending`, `send_auth_required` and the other
  send-security codes come with an `advice` text: nothing was sent, and repeating the call
  changes nothing until a person acts in the console.
- **Credentials do not cross the protocol.** Errors carry only a kind, status and bounded code,
  never the upstream message. A result that would contain the API key or the session token is
  replaced by `unsafe_response`. Customer tool results leave only through a per-tool allowlist
  of fields (`src/tool-projections.ts`).
- **Inputs are closed.** Unknown members are refused before any request, so a credential or a
  workspace cannot be injected through tool arguments.
- **Exports return a receipt, not a file.** `export_messages` and `export_wallet_entries` answer
  `filename`, `content_type`, `byte_count` and `sha256` only; workbook bytes and download URLs
  never cross the protocol boundary and no file is written.
- **A call that answers nothing returns `null`.** A successful delete with no response body
  (for example `delete_saved_text`) is a success whose result is `null`.
- `accepted` is not delivered, `TEST` mode is not free, and a preview is the backend's policy
  decision, not this adapter's: it does not validate advertising compliance itself or attest
  provider readiness.

Read-only tools carry `readOnlyHint: true`. Mutating tools carry `readOnlyHint: false`, begin
their description with `MUTATING` and, where the tool declares its effect destructive (a send,
a deletion, a cancellation), `destructiveHint: true`. Each tool's description
states its own bounds, required role or scope and what its answer does not prove.

## Beta: member tools

The member tools (enabled by the three `MSGMCP_MCP_MEMBER_*` variables) call the console's workspace-management routes with a
member session instead of an API key. They are **beta**: they may change before 1.0 and are not
covered by the semver stability promise. Each member tool's description starts with a beta note. The API-key tools (messages, email, push, CRM
ingest, webhooks) are the stable public surface.

멤버 도구(`MSGMCP_MCP_MEMBER_*` 변수 세 개로 켬)는 API 키가 아니라 콘솔 멤버 세션으로 워크스페이스 관리
경로를 부릅니다. **베타**이므로 1.0 전에 바뀔 수 있고 SemVer 호환 약속에 포함되지 않습니다. 각 멤버 도구 설명은 베타 표시로 시작합니다. 안정
공개 범위는 API 키 도구(메시지, 이메일, 푸시, CRM 수집, 웹훅)입니다.

## Tools

The server registers **225 tools**: 146 read-only and 79 mutating.

| Group | Credential | Tools | Read-only | Mutating | Mutations also need |
| --- | --- | ---: | ---: | ---: | --- |
| Messages, media, wallet and pricing | customer API key | 11 | 8 | 3 | `MSGMCP_MCP_SEND_ENABLED` |
| Message reporting | customer API key | 6 | 6 | 0 | - |
| Exports | customer API key | 2 | 2 | 0 | - |
| Sender, suppression and quote management | customer API key | 6 | 2 | 4 | `MSGMCP_MCP_MANAGEMENT_ENABLED` |
| Member workspace | member session | 200 | 128 | 72 | `MSGMCP_MCP_MANAGEMENT_ENABLED` |

### Messages, media, wallet and pricing (11)

| Tool | Effect |
| --- | --- |
| `preview_message` | read |
| `send_message` | mutating, destructive |
| `send_message_group` | mutating, destructive |
| `get_message` | read |
| `list_senders` | read |
| `list_suppressions` | read |
| `create_media` | mutating, destructive |
| `get_media` | read |
| `get_wallet_balance` | read |
| `list_wallet_entries` | read |
| `get_current_pricing` | read |

### Message reporting (6)

| Tool | Effect |
| --- | --- |
| `list_messages` | read |
| `search_messages` | read |
| `summarize_messages` | read |
| `aggregate_messages` | read |
| `get_message_metrics` | read |
| `get_message_detail` | read |

### Exports (2)

| Tool | Effect |
| --- | --- |
| `export_messages` | read |
| `export_wallet_entries` | read |

### Sender, suppression and quote management (6)

| Tool | Effect |
| --- | --- |
| `create_sender` | mutating |
| `get_sender` | read |
| `list_sender_history` | read |
| `create_suppression` | mutating |
| `release_suppression` | mutating, destructive |
| `create_quote` | mutating |

### Member workspace (200)

| Tool | Effect |
| --- | --- |
| `list_kakao_profile_group_assignments` | read |
| `assign_kakao_profile_group` | mutating |
| `release_kakao_profile_group` | mutating, destructive |
| `list_payment_methods` | read |
| `promote_payment_method` | mutating |
| `delete_payment_method` | mutating, destructive |
| `get_send_restriction` | read |
| `list_support_history` | read |
| `list_reservations` | read |
| `get_reservation` | read |
| `create_reservation` | mutating |
| `cancel_reservation` | mutating, destructive |
| `dispatch_reservation_now` | mutating, destructive |
| `reschedule_reservation` | mutating |
| `list_reservation_split_groups` | read |
| `get_reservation_split_group` | read |
| `create_reservation_split_group` | mutating |
| `cancel_reservation_split_group` | mutating, destructive |
| `cancel_reservation_split_batch` | mutating, destructive |
| `list_reservation_repeat_plans` | read |
| `get_reservation_repeat_plan` | read |
| `create_reservation_repeat_plan` | mutating |
| `cancel_reservation_repeat_plan` | mutating, destructive |
| `cancel_reservation_repeat_round` | mutating, destructive |
| `list_message_groups` | read |
| `get_message_group` | read |
| `get_message_group_resend_source` | read |
| `list_message_group_failed_recipients` | read |
| `get_message_group_context` | read |
| `create_message_group` | mutating |
| `resend_message_group` | mutating |
| `list_saved_texts` | read |
| `get_saved_text` | read |
| `create_saved_text` | mutating |
| `update_saved_text` | mutating |
| `delete_saved_text` | mutating, destructive |
| `get_wallet_alert_settings` | read |
| `replace_wallet_alert_settings` | mutating |
| `list_funding_orders` | read |
| `get_funding_order` | read |
| `list_refunds` | read |
| `get_refund` | read |
| `get_refund_request_by_idempotency_key` | read |
| `get_proof_settings` | read |
| `replace_proof_settings` | mutating |
| `list_notification_recipients` | read |
| `create_notification_recipient` | mutating |
| `update_notification_recipient` | mutating |
| `delete_notification_recipient` | mutating, destructive |
| `get_sender_registration` | read |
| `appeal_sender_registration` | mutating |
| `get_company_registration` | read |
| `create_company_registration` | mutating |
| `appeal_company_registration` | mutating |
| `observe_company_business_status` | mutating |
| `get_sender_evidence_policy` | read |
| `get_sender_evidence_document` | read |
| `set_sender_display_name` | mutating |
| `set_default_sender` | mutating |
| `list_kakao_template_trash` | read |
| `restore_kakao_template` | mutating |
| `list_rcs_templates` | read |
| `get_rcs_template` | read |
| `list_rcs_template_common_formats` | read |
| `get_rcs_template_common_format` | read |
| `list_rcs_template_forms` | read |
| `get_rcs_template_form` | read |
| `list_rcs_template_form_logos` | read |
| `submit_rcs_template_operation` | mutating |
| `lookup_rcs_template_operation` | read |
| `get_rcs_template_operation` | read |
| `get_rcs_template_file` | read |
| `retire_rcs_template_file` | mutating, destructive |
| `list_automation_routines` | read |
| `set_automation_routine` | mutating |
| `preview_automation_pending` | read |
| `list_automation_exclusions` | read |
| `create_automation_exclusion` | mutating |
| `release_automation_exclusion` | mutating, destructive |
| `create_automation_exclusion_link` | mutating |
| `list_account_inbox` | read |
| `get_account_inbox_notice` | read |
| `get_account_inbox_read_cutoff` | read |
| `mark_account_inbox_notice_read` | mutating |
| `mark_account_inbox_read_all` | mutating |
| `list_support_inquiries` | read |
| `get_support_inquiry` | read |
| `create_support_inquiry` | mutating |
| `update_support_inquiry` | mutating |
| `get_customer_inbox_metrics` | read |
| `list_customer_inbox_tickets` | read |
| `get_customer_inbox_ticket` | read |
| `preview_customer_inbox_draft` | read |
| `get_reservation_dashboard` | read |
| `list_kakao_profiles` | read |
| `get_kakao_profile` | read |
| `list_alimtalk_messages` | read |
| `list_navertalk_messages` | read |
| `list_workspace_senders` | read |
| `get_workspace_sender` | read |
| `list_workspace_sender_history` | read |
| `retire_workspace_sender` | mutating, destructive |
| `re_register_workspace_sender` | mutating |
| `get_auto_recharge_settings` | read |
| `list_auto_recharge_attempts` | read |
| `replace_auto_recharge_settings` | mutating |
| `list_proof_documents` | read |
| `get_proof_document` | read |
| `reissue_proof_document` | mutating |
| `get_granted_credit` | read |
| `register_voucher_coupon` | mutating |
| `use_voucher_coupon` | mutating |
| `list_kakao_template_categories` | read |
| `list_kakao_quick_use_templates` | read |
| `favorite_kakao_quick_use_template` | mutating |
| `unfavorite_kakao_quick_use_template` | mutating |
| `list_kakao_brand_templates` | read |
| `get_kakao_brand_template` | read |
| `list_kakao_brand_assets` | read |
| `create_kakao_brand_template` | mutating |
| `update_kakao_brand_template` | mutating |
| `get_kakao_template_fallback` | read |
| `get_kakao_broadcast` | read |
| `get_kakao_broadcast_estimate` | read |
| `list_rcs_chatbots` | read |
| `get_rcs_chatbot_availability` | read |
| `list_rcs_template_fallbacks` | read |
| `get_rcs_template_fallback` | read |
| `list_rcs_brand_layouts` | read |
| `list_rcs_statistics` | read |
| `create_rcs_brand_layout` | mutating |
| `update_rcs_brand_layout` | mutating |
| `set_rcs_brand_layout_usage` | mutating |
| `get_virtual_account` | read |
| `get_refund_confirmation` | read |
| `list_settlement_periods` | read |
| `get_purchased_balance_expiry` | read |
| `send_rcs_message` | mutating, destructive |
| `send_rcs_message_group` | mutating, destructive |
| `get_rcs_agency_contract` | read |
| `get_rcs_agency_webhook` | read |
| `list_rcs_brand_authority` | read |
| `get_rcs_brand_authority_self` | read |
| `list_rcs_auto_replies` | read |
| `get_rcs_auto_reply` | read |
| `list_rcs_brand_news` | read |
| `get_rcs_brand_news_entry` | read |
| `create_rcs_auto_reply` | mutating |
| `update_rcs_auto_reply` | mutating |
| `create_rcs_brand_news_entry` | mutating |
| `update_rcs_brand_news_entry` | mutating |
| `get_recipient_file` | read |
| `get_recipient_file_restore` | read |
| `create_recipient_file_input` | mutating |
| `restore_recipient_file_input` | mutating |
| `get_kakao_ad_channel_application` | read |
| `get_kakao_ad_channel_eligibility` | read |
| `get_block_call_number` | read |
| `list_messaging_experiments` | read |
| `get_messaging_experiment` | read |
| `get_sender_number_limits` | read |
| `send_kakao_brand_message` | mutating, destructive |
| `create_kakao_brand_message_group` | mutating, destructive |
| `list_kakao_brand_messages` | read |
| `get_kakao_brand_message` | read |
| `list_kakao_brand_message_groups` | read |
| `get_kakao_brand_message_group` | read |
| `crm_list_tags` | read |
| `crm_list_segments` | read |
| `crm_count_segment` | read |
| `crm_list_events` | read |
| `crm_get_profile` | read |
| `crm_list_attributes` | read |
| `crm_get_usage` | read |
| `crm_get_growth_summary` | read |
| `crm_get_event_paths` | read |
| `crm_get_behavior_report` | read |
| `crm_get_repurchase_cohort` | read |
| `crm_get_segment_size_history` | read |
| `crm_list_segment_size_changes` | read |
| `crm_get_profile_score` | read |
| `crm_list_form_submissions` | read |
| `crm_get_campaign_metrics` | read |
| `crm_forms` | read |
| `email_editor` | read |
| `automation_templates` | read |
| `crm_get_customer_timeline` | read |
| `automation_list_workflows` | read |
| `automation_get_workflow` | read |
| `automation_list_runs` | read |
| `automation_get_run` | read |
| `automation_pause_workflow` | mutating |
| `automation_cancel_run` | mutating, destructive |
| `crm_create_segment` | mutating |
| `crm_update_segment` | mutating |
| `crm_create_tag` | mutating |
| `crm_tag_profiles` | mutating |
| `automation_create_workflow_draft` | mutating |
| `automation_update_workflow_draft` | mutating |
| `automation_preview_workflow` | read |

<!-- tool-inventory:end -->
