import * as z from "zod/v4";
import { channels } from "@messagio/sdk";

// The request channel axis is exactly the contract's declared channel set, as published by
// the SDK, so the adapter can never offer or refuse a different one.
const channelAxis = z.enum(channels);

const pagination = {
  limit: z.number().int().min(1).max(100).optional(),
  after_id: z
    .string()
    .min(1)
    .max(128)
    .regex(/^[!-~]+$/)
    .optional(),
};
export const utc = z
  .string()
  .refine((value) => instant(value) !== null, "Invalid UTC instant");
function instant(value: string): bigint | null {
  const match =
    /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{0,5}[1-9]))?Z$/.exec(value);
  if (!match || value.startsWith("0000-") || value === "0001-01-01T00:00:00Z")
    return null;
  const milliseconds = Date.parse(`${match[1]}Z`);
  if (
    !Number.isFinite(milliseconds) ||
    new Date(milliseconds).toISOString() !== `${match[1]}.000Z`
  )
    return null;
  return BigInt(milliseconds) * 1000n + BigInt((match[2] ?? "").padEnd(6, "0"));
}
const filter = {
  from: utc,
  to: utc,
  status: z
    .enum([
      "accepted",
      "dispatching",
      "provider_accepted",
      "sent",
      "delivered",
      "failed",
      "delivery_unknown",
    ])
    .optional(),
  type: channelAxis.optional(),
  // The template axis reads head 105's lineage, which no earlier message carries. An identifier
  // names one template of its kind across every version, so it is refused without the kind.
  // NAVERTALK is head 123's 네이버 톡톡 template lineage.
  template_kind: z
    .enum(["ALIMTALK", "KAKAO_BRAND", "RCS", "NAVERTALK"])
    .optional(),
  template_id: z
    .string()
    .min(1)
    .max(128)
    .regex(/^[!-~]+$/)
    .optional(),
};
// templated holds a template identifier to the kind that scopes it.
const templated = (value: { template_kind?: string; template_id?: string }) =>
  value.template_id === undefined || value.template_kind !== undefined;
export function bounded(value: { from: string; to: string }): boolean {
  const from = instant(value.from),
    to = instant(value.to);
  return (
    from !== null && to !== null && to > from && to - from <= 2678400000000n
  );
}
export const messageListInput = z.strictObject(pagination);
export const messageSearchInput = z
  .strictObject({
    ...filter,
    ...pagination,
    // The page order is closed: the default identifier order, or newest first.
    sort: z.literal("recent").optional(),
    // The opt-in content axis, bounded as the contract declares it. It lives on the search
    // read alone: the summary, the aggregate and the export do not consult the body copy and
    // refuse this key, so it is absent from their inputs rather than accepted and dropped.
    body_contains: z.string().min(2).max(100).optional(),
  })
  .refine(bounded, "Invalid reporting period")
  .refine(templated, "template_id requires template_kind");
// One aggregate read over exactly the rows the search filter selects, on one closed axis. The
// template axis ranks template versions and keeps the 100 with the most messages.
export const messageAggregateInput = z
  .strictObject({ dimension: z.enum(["day", "sender", "template"]), ...filter })
  .refine(bounded, "Invalid reporting period")
  .refine(templated, "template_id requires template_kind");
export const messageSummaryInput = z
  .strictObject(filter)
  .refine(bounded, "Invalid reporting period")
  .refine(templated, "template_id requires template_kind");
// messageMetricsInput bounds the closed monthly window locally so an out-of-contract read
// never reaches the server.
export const messageMetricsInput = z.strictObject({
  until: utc,
  months: z.number().int().min(1).max(12).default(1),
  type: channelAxis.optional(),
});
