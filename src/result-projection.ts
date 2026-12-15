// The adapter's privacy boundary. Every customer tool result is projected through an explicit
// allowlist of the tool's declared output before it reaches the model: a field the tool does
// not declare is dropped, a *_mask field is kept only in masked form, and any string value
// that is a raw phone number is dropped wherever it appears. Message bodies appear only where
// a tool's contract returns them (the preview's rendered text). The SDK passes the server's
// answer through (typed and strictly decoded); deciding what a model may see is this module's.

// Spec: "v" a scalar value, "m" a masked value, {key: Spec} an object of exactly those keys,
// [Spec] an array of items, {"*": Spec} a record of identifier keys.
export type Spec = "v" | "m" | readonly [Spec] | { readonly [key: string]: Spec };

const rawPhone = /^\+?[0-9][0-9 ()-]{6,}[0-9]$/;
const recordKey = /^[A-Za-z0-9_.:-]{1,64}$/;

function scalar(value: unknown): unknown {
  if (value === null || typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value !== "string") return undefined;
  const digits = value.replace(/[^0-9]/g, "").length;
  // E.164 numbers carry at most 15 digits; 9 or more excludes calendar dates (8 digits).
  return rawPhone.test(value) && digits >= 9 && digits <= 15 ? undefined : value;
}

export function project(spec: Spec, value: unknown): unknown {
  if (spec === "v") return scalar(value);
  if (spec === "m") return typeof value === "string" && value.includes("*") ? scalar(value) : undefined;
  if (Array.isArray(spec)) {
    if (!Array.isArray(value)) return undefined;
    return value.map((item) => project(spec[0], item)).filter((item) => item !== undefined);
  }
  if (value === null) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const wildcard = (spec as Record<string, Spec>)["*"];
  const keys = wildcard ? Object.keys(source).filter((k) => recordKey.test(k)) : Object.keys(spec);
  for (const key of keys) {
    if (!Object.hasOwn(source, key)) continue;
    const projected = project(wildcard ?? (spec as Record<string, Spec>)[key], source[key]);
    if (projected !== undefined) out[key] = projected;
  }
  return out;
}

const counts: Spec = { "*": "v" };
const channels: Spec = { "*": { total: "v", state_counts: counts } };
const money: Spec = { currency: "v", scale: "v", amount_minor: "v" };
const messageFields = {
  message_id: "v", state: "v", resolved_type: "v", mode: "v",
  title_bytes: "v", body_bytes: "v", media_count: "v", recipient_mask: "m",
} as const;
const listEntry: Spec = { ...messageFields, created_at: "v" };
const sender: Spec = {
  sender_id: "v", sender_mask: "m", registration_status: "v", registration_version: "v",
  review_state: "v", policy_version: "v", effective_state: "v",
};
const suppression: Spec = {
  suppression_id: "v", sender_id: "v", recipient_mask: "m", source: "v", state: "v", version: "v",
};

const warnings: Spec = [{ code: "v", severity: "v" }];
// What the server did to an ADVERTISEMENT and what it costs. opt_out_number is not declared: it
// reads as a raw phone number, and rendered_suffix already shows the footer line that carries it.
const advertising: Spec = {
  applied: "v", compose: "v", sender_name: "v", title_label_fix: "v", label_fix: "v",
  sender_inserted: "v", footer_appended: "v", rendered_prefix: "v", rendered_suffix: "v", added_bytes: "v",
  type_before: "v", type_after: "v",
};
const price: Spec = {
  resolved_type: "v", unit_minor: "v", cost_minor: "v", before: { resolved_type: "v", unit_minor: "v" },
};
const deferral = { status: "v", scheduled_at: "v", deferred_from: "v" } as const;

export const specs = {
  // send_message and send_message_group: one message, or one masked status per recipient. A
  // night-deferred advertising send adds the deferral; an excluded recipient only its mask.
  send: {
    ...messageFields, replayed: "v", statuses: [messageFields], ...deferral,
    compliance_warnings: warnings, advertising, price,
  },
  // The preview is the one tool whose contract returns rendered text (title and body).
  preview: {
    resolved_type: "v", title: "v", body: "v", title_bytes: "v", body_bytes: "v", media_count: "v",
    composition_digest: "v", compliance_warnings: warnings, ad_keywords: ["v"], advertising, price,
  },
  messageDetail: {
    ...messageFields, created_at: "v", channel: "v", classification: "v",
    message_group_id: "v", alimtalk_contract_version: "v",
  },
  messagePage: { messages: [listEntry], next_after_id: "v" },
  summary: { from: "v", to: "v", total: "v", state_counts: counts, channels },
  metrics: { from: "v", to: "v", total: "v", months: [{ month: "v", total: "v", state_counts: counts, channels }] },
  aggregate: {
    from: "v", to: "v", dimension: "v", total: "v", truncated: "v", omitted_total: "v",
    link_clicks: { swept_before: "v", truncated: "v" },
    buckets: [{
      key: "v", total: "v", state_counts: counts, channels,
      template: {
        kind: "v", id: "v", version: "v", name: "v", name_status: "v",
        links: { linked_messages: "v", clicks: "v", unique_recipients: "v" },
      },
    }],
  },
  sender,
  senderPage: { senders: [sender], next_cursor: "v" },
  senderHistory: {
    events: [{
      policy_version: "v", operation: "v", reason: "v",
      registration_status: "v", review_state: "v", effective_state: "v",
    }],
    next_cursor: "v",
  },
  suppression,
  suppressionPage: { suppressions: [suppression], next_cursor: "v" },
  media: { asset_id: "v", mime_type: "v", byte_count: "v" },
  wallet: { posted: money, held: money, available: money },
  walletEntries: { entries: [{ entry_id: "v", delta: money, created_at: "v" }], next_cursor: "v" },
  pricing: {
    as_of: "v",
    rates: [{
      rate_id: "v", version_id: "v", product_code: "v", scope: "v", unit: money,
      effective_from: "v", effective_until: "v",
    }],
  },
  quote: { quote_id: "v", product_code: "v", quantity: "v", unit: money, total: money, expires_at: "v", replayed: "v" },
} as const satisfies Record<string, Spec>;
