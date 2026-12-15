import * as z from "zod/v4";

// Input schemas for head 73: brand-scoped RCS chatbot administration, the per-brand template
// fallback, the brand layouts and the four daily statistics aggregates.
//
// Every object is closed. The page-size floor and ceiling, the menu depth and node ceilings and
// the certificate type set are operator configuration, so none of them is mirrored here: a
// guessed bound would refuse a page the server accepts. The limit itself is required, because
// the route refuses a listing that states none and this adapter invents no page size.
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
const date = z.string().regex(/^[0-9]{8}$/);

const scope = { connection_id: identifier, brand_id: brandID };

export const chatbotListInput = z.strictObject({
  ...scope,
  limit: z.number().int().min(1),
  offset: z.number().int().min(0).optional(),
});

export const chatbotInput = z.strictObject({ ...scope, chatbot_id: identifier });

export const fallbackListInput = z.strictObject({
  ...scope,
  limit: z.number().int().min(1),
  offset: z.number().int().min(0).optional(),
});

export const fallbackInput = z.strictObject({ ...scope, messagebase_id: identifier });

export const layoutSurfaceInput = z.strictObject(scope);

// A component is placed and counted, never interpreted: the slot set is closed and `button` is
// the provider's own classification, carried rather than inferred from the identifier.
const component = z.strictObject({
  component_id: z.string().min(1).max(64),
  group_component_id: z.string().min(1).max(64).optional(),
  slot: z.enum(["HEADER", "BODY", "FOOTER"]),
  button: z.boolean(),
});

const layout = {
  product_code: z.string().min(1).max(64),
  name: z.string().min(1).max(60),
  components: z.array(component).min(1).max(64),
  in_use: z.boolean(),
};

export const layoutCreateInput = z.strictObject({ ...scope, ...layout });

export const layoutUpdateInput = z.strictObject({
  ...scope,
  layout_id: identifier,
  ...layout,
});

export const layoutUsageInput = z.strictObject({
  ...scope,
  layout_id: identifier,
  in_use: z.boolean(),
});

export const statisticsInput = z.strictObject({
  ...scope,
  kind: z.enum(["DELIVERY", "BUTTON_CLICK", "MENU_CLICK", "PROFILE_EXPOSURE"]),
  start_date: date,
  end_date: date,
  group_id: z.string().min(1).max(64),
  chatbot_id: identifier.optional(),
});
