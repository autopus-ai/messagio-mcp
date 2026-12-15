import { validEmailWire } from "./email-wire.generated.js";
import * as z from "zod/v4";
import starters from "./email-catalog.json" with { type: "json" };

// One shared validator checks nested document keys and block-specific URL rules.
const subject = z
  .string()
  .trim()
  .min(1)
  .max(300)
  .regex(/^[^\r\n]+$/);
const theme = z.record(z.string(), z.string());
const document = z.record(z.string(), z.unknown());
const variables = z.array(z.record(z.string(), z.unknown())).max(100);
const email = z.strictObject({
  format: z.literal("messagio.email.v1"),
  subject,
  document,
  variables: variables.optional(),
});
export const emailInput = z.strictObject({
  action: z.enum([
    "list_email_templates",
    "create_email_draft",
    "update_email_draft",
    "preview_email_draft",
  ]),
  query: z.string().max(100).optional(),
  template_id: z.string().max(100).optional(),
  draft: email.optional(),
  subject: subject.optional(),
  heading: z.string().min(1).max(200).optional(),
  paragraphs: z.array(z.string().min(1).max(5000)).max(45).optional(),
  document: document.optional(),
  theme: theme.optional(),
  variables: variables.optional(),
});
export function emailEditor(p: z.output<typeof emailInput>) {
  if (p.action === "list_email_templates")
    return {
      templates: starters
        .filter((t) =>
          (t.title + t.category + t.summary)
            .toLowerCase()
            .includes(p.query?.toLowerCase() ?? ""),
        )
        .map(({ id, title, category, summary }) => ({
          id,
          title,
          category,
          summary,
        })),
    };
  const preset = starters.find((t) => t.id === p.template_id);
  if (p.template_id && !preset) throw new Error("unknown_template");
  const write = p.action === "create_email_draft";
  if ((!write && !p.draft) || (write && p.draft))
    throw new Error("invalid_email_draft");
  if (p.draft && !validEmailWire(p.draft))
    throw new Error("invalid_email_document");
  const base = preset ?? p.draft;
  const quick = p.heading || p.paragraphs;
  if (quick && (p.document || base)) throw new Error("ambiguous_content");
  const doc = quick
    ? {
        version: 1,
        sections: [
          {
            blocks: [
              ...(p.heading
                ? [
                    {
                      type: "heading",
                      level: 1,
                      content: [{ text: p.heading }],
                    },
                  ]
                : []),
              ...(p.paragraphs ?? []).map((text) => ({
                type: "text",
                content: [{ text }],
              })),
              { type: "footer", platform_footer: true },
            ],
          },
        ],
      }
    : (p.document ?? base?.document);
  if (!doc) throw new Error("missing_document");
  const draft = email.parse({
    format: "messagio.email.v1",
    subject: p.subject ?? base?.subject,
    document: p.theme
      ? {
          ...doc,
          theme: {
            ...("theme" in doc ? (doc.theme as object) : {}),
            ...p.theme,
          },
        }
      : doc,
    variables: p.variables ?? base?.variables ?? [],
  });
  if (!validEmailWire(draft)) throw new Error("invalid_email_document");
  return {
    draft,
    console_url: "https://messag.io/console/email/compose",
    persisted: false,
    preview: (draft.document.sections as { blocks: { type: string }[] }[]).map(
      (section) => section.blocks.map((b) => b.type),
    ),
  };
}
