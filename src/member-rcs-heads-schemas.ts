import * as z from "zod/v4";

// Input schemas for heads 80, 81 and 82: the RCS brand authority reads, the auto-reply and
// brand news content, and the recipient-file input and its restoration.
//
// Every object is closed. The page limit is required, because both listings refuse a page that
// states none and this adapter invents no page size. The content bounds mirrored here are the
// ones the contract publishes as our own ceilings; nothing else is guessed.
const identifier = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);
const brandID = z
  .string()
  .min(1)
  .max(13)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/);
const corporation = z.string().regex(/^[0-9]{10}$/);

const agencyScope = {
  connection_id: identifier,
  agency_id: z.string().min(1).max(64),
};
const brandScope = { connection_id: identifier, brand_id: brandID };
const page = {
  limit: z.number().int().min(1).max(100),
  offset: z.number().int().min(0).optional(),
};

/** The contract and the webhook are keyed by the agency and its corporation number. */
export const agencyCorporationInput = z.strictObject({
  ...agencyScope,
  corp_reg_num: corporation,
});
export const brandAuthorityInput = z.strictObject(brandScope);

export const autoReplyListInput = z.strictObject({ ...agencyScope, ...page });
export const autoReplyInput = z.strictObject({
  ...agencyScope,
  autoreply_id: identifier,
});
export const autoReplyFormInput = z.strictObject({
  ...agencyScope,
  name: z.string().min(1).max(64),
  keyword: z.string().min(1).max(64),
  reply_text: z.string().min(1).max(1000),
});
export const autoReplyUpdateInput = z.strictObject({
  ...agencyScope,
  autoreply_id: identifier,
  name: z.string().min(1).max(64),
  keyword: z.string().min(1).max(64),
  reply_text: z.string().min(1).max(1000),
});

// The news listing may be narrowed to the entries that are not retired. `live` is the route's
// own key and is left absent when the caller does not state it.
export const feedListInput = z.strictObject({
  ...brandScope,
  ...page,
  live: z.boolean().optional(),
});
export const feedEntryInput = z.strictObject({
  ...brandScope,
  feed_id: identifier,
});
export const feedFormInput = z.strictObject({
  ...brandScope,
  title: z.string().min(1).max(100),
  body: z.string().min(1).max(2000),
});
export const feedUpdateInput = z.strictObject({
  ...brandScope,
  feed_id: identifier,
  title: z.string().min(1).max(100),
  body: z.string().min(1).max(2000),
});

const recipientID = z.string().min(1).max(64);
export const recipientFileInput = z.strictObject({ file_id: recipientID });
export const recipientRestoreReadInput = z.strictObject({
  restore_id: recipientID,
});
export const recipientRestoreInput = z.strictObject({ input_id: recipientID });
// The identifiers beyond the parse and the channel are recorded as stated by the route and are
// not resolved there, so they are bounded here and nothing else is asserted about them.
export const recipientInputComposeInput = z.strictObject({
  parse_id: recipientID,
  channel: z.enum(["KAKAO", "RCS"]),
  kakao_group_id: identifier.optional(),
  kakao_template_id: identifier.optional(),
  kakao_fallback_id: identifier.optional(),
  rcs_connection_id: identifier.optional(),
  rcs_brand_id: brandID.optional(),
  rcs_chatbot_id: identifier.optional(),
  rcs_messagebase_id: identifier.optional(),
  rcs_product_code: z.string().min(1).max(64).optional(),
  rcs_fallback_id: identifier.optional(),
});
