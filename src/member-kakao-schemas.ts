import * as z from "zod/v4";

// Input schemas for the Kakao catalogue family: the category catalogue, the shared quick-use
// group with its account-keyed favourites, and the brand-message template aggregate.
//
// Every object is closed and every primitive is bounded by what the SDK validates. The vendor
// ceilings the contract leaves as configuration - content lengths, coupon bounds, image
// dimensions, ratios, the upload maximum and the byte ceiling - are deliberately absent: the
// server owns them, and a mirrored guess here would refuse drafts the server accepts. The
// component counts the contract states as numbers are mirrored, because they are adopted rules.
const identifier = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);
const assetID = z.string().regex(/^kba_[A-Za-z0-9_-]{16,43}$/);
const line = z.string().min(1).max(4000);
const version = z.number().int().min(1);

export const noInput = z.strictObject({});

export const quickUseInput = z.strictObject({
  limit: z.number().int().min(1).max(100).optional(),
  category_code: z
    .string()
    .regex(/^[0-9]{6}$/)
    .optional(),
  keyword: z.string().min(1).max(200).optional(),
  favourites_only: z.boolean().optional(),
});

// The fallback read addresses a brand-message template, not a quick-use catalogue row, so it
// gets its own name even though the shape matches.
export const fallbackInput = z.strictObject({ template_id: identifier });
export const favouriteInput = z.strictObject({ template_id: identifier });

// Head 72's two reads. The broadcast read addresses one broadcast; the estimate is a provider
// query whose two inputs the SDK validates: a fourteen-digit start instant and a positive
// total. Neither is a value this adapter defaults.
export const broadcastInput = z.strictObject({ broadcast_id: identifier });
export const broadcastEstimateInput = z.strictObject({
  profile_id: identifier,
  start_instant: z.string().regex(/^[0-9]{14}$/),
  total: z.number().int().min(1),
});

export const brandListInput = z.strictObject({ profile_id: identifier });

export const brandTemplateInput = z.strictObject({
  profile_id: identifier,
  template_id: identifier,
});

const button = z.strictObject({
  name: line,
  // The link-type set is closed and owned by the vendor, so it is configuration with no local
  // default: a non-empty type is required and the set is never enumerated here.
  link_type: line,
  link_mobile: line.optional(),
  link_pc: line.optional(),
});
const coupon = z.strictObject({
  title: line,
  description: line.optional(),
  link_type: line,
  link_mobile: line.optional(),
  link_pc: line.optional(),
});
const wideItem = z.strictObject({
  title: line,
  summary: line.optional(),
  asset_id: assetID,
});
const carouselItem = z.strictObject({
  header: line.optional(),
  content: line,
  asset_id: assetID,
  buttons: z.array(button).max(2).optional(),
  coupon: coupon.optional(),
});

// The draft is a discriminated union on the format, so a body member a format does not declare
// is refused by the schema before the SDK refuses it again.
export const brandDraft = z.discriminatedUnion("format", [
  z.strictObject({
    name: line,
    format: z.literal("TEXT"),
    body: z.strictObject({
      content: line,
      buttons: z.array(button).max(5).optional(),
      coupon: coupon.optional(),
    }),
  }),
  z.strictObject({
    name: line,
    format: z.literal("IMAGE"),
    body: z.strictObject({
      content: line,
      asset_id: assetID,
      asset_name: line,
      buttons: z.array(button).max(5).optional(),
      coupon: coupon.optional(),
    }),
  }),
  z.strictObject({
    name: line,
    format: z.literal("WIDE"),
    body: z.strictObject({
      content: line,
      asset_id: assetID,
      asset_name: line,
      buttons: z.array(button).max(2).optional(),
      coupon: coupon.optional(),
    }),
  }),
  z.strictObject({
    name: line,
    format: z.literal("WIDE_ITEM_LIST"),
    body: z.strictObject({
      item_list: z.strictObject({
        header: line,
        main: wideItem,
        subs: z.array(wideItem).min(2).max(3),
      }),
      buttons: z.array(button).max(2).optional(),
      coupon: coupon.optional(),
    }),
  }),
  z.strictObject({
    name: line,
    format: z.literal("CAROUSEL_FEED"),
    body: z.strictObject({
      carousel: z.strictObject({
        items: z.array(carouselItem).min(1).max(6),
        tail: line.optional(),
      }),
    }),
  }),
]);

export const brandCreateInput = z.strictObject({
  profile_id: identifier,
  draft: brandDraft,
});

export const brandUpdateInput = z.strictObject({
  profile_id: identifier,
  template_id: identifier,
  draft: brandDraft,
  expected_version: version,
});
