import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import {
  formDraft,
  type CrmForm,
  type MsgmcpMemberClient,
} from "@messagio/sdk";
import { memberTool, type MemberExecute } from "./member-tool-kit.js";
import forms from "./forms-catalog.json" with { type: "json" };
import recipes from "./automation-catalog.json" with { type: "json" };
import { emailEditor, emailInput } from "./editor-email.js";

const query = z.string().trim().max(100).optional();
const template = z.string().min(1).max(100).optional();
const formInput = z.strictObject({
  action: z.enum([
    "list_forms",
    "list_form_templates",
    "get_form",
    "get_form_share_link",
    "get_form_metrics",
    "validate_form",
    "preview_form",
    "create_form_draft",
    "update_form_draft",
    "create_workflow_from_form",
  ]),
  cursor: z
    .string()
    .regex(/^frm_[0-9a-f]{32}$/)
    .optional(),
  form_id: z
    .string()
    .regex(/^frm_[0-9a-f]{32}$/)
    .optional(),
  query,
  template_id: template,
  form: z.record(z.string(), z.unknown()).optional(),
});
function matches(text: string, query?: string) {
  return text.toLowerCase().includes(query?.toLowerCase() ?? "");
}
function copy({
  name,
  fields,
  consents,
  style,
  allowed_origins,
  turnstile_required,
}: CrmForm) {
  return {
    name,
    fields,
    consents: consents.map(({ version, ...input }) => input),
    ...(style ? { style } : {}),
    ...(allowed_origins ? { allowed_origins } : {}),
    ...(turnstile_required ? { turnstile_required } : {}),
  };
}
const formConsole = "https://messag.io/console#crm-forms";
async function handleForms(
  sdk: MsgmcpMemberClient,
  p: z.output<typeof formInput>,
  signal: AbortSignal,
) {
  const { action, form_id, query, template_id } = p;
  const client = sdk.crmGrowth;
  const listing = action === "list_form_templates" || action === "list_forms";
  const composing =
    action === "create_form_draft" ||
    action === "validate_form" ||
    action === "preview_form";
  if (
    (listing && (p.form || form_id || template_id)) ||
    (!listing && p.query !== undefined) ||
    (p.cursor && action !== "list_forms") ||
    (p.form && !composing && action !== "update_form_draft")
  )
    throw new Error("invalid_form_arguments");
  if (action === "list_form_templates") {
    const { email_capture } = await client.listForms({ signal });
    return {
      templates: forms
        .filter((t) => email_capture || t.form_without_email)
        .map(({ id, title, summary, category, form_without_email }) => ({
          id,
          title,
          summary:
            !email_capture && form_without_email
              ? form_without_email.fields.map((f) => f.label).join(" · ")
              : summary,
          category,
        }))
        .filter((t) => matches(t.title + t.summary + t.category, query)),
    };
  }
  if (action === "list_forms") {
    const list = await client.listForms({ signal });
    const first = p.cursor
      ? list.forms.findIndex((f) => f.id === p.cursor) + 1
      : 0;
    if (p.cursor && !first) throw new Error("invalid_cursor");
    const rows = list.forms.slice(first).filter((f) => matches(f.name, query));
    return {
      ...list,
      next_cursor: rows.length > 50 ? rows[49].id : null,
      forms: rows
        .slice(0, 50)
        .map(({ id, name, state, version, updated_at }) => ({
          id,
          name,
          state,
          version,
          updated_at,
        })),
    };
  }
  const needsId = !composing;
  if (needsId !== !!form_id || (template_id && action !== "create_form_draft"))
    throw new Error("invalid_form_arguments");
  const saved = form_id ? await client.getForm(form_id, { signal }) : null;
  if (saved) {
    const console_url =
      "https://messag.io/console?form_id=" + saved.id + "#crm-forms";
    if (action === "get_form") return { form: saved, console_url };
    if (action === "get_form_share_link")
      return {
        state: saved.state,
        url:
          saved.state === "ACTIVE"
            ? "https://messag.io/f/" + saved.public_id
            : null,
        console_url,
      };
    if (action === "get_form_metrics") {
      const page = await client.listFormSubmissions(saved.id, {}, { signal });
      const counts: Record<string, number> = {};
      for (const row of page.submissions)
        counts[row.state] = (counts[row.state] ?? 0) + 1;
      return {
        counts,
        sample_size: page.submissions.length,
        has_more: page.next_cursor !== null,
        scope: "latest_page",
        console_url,
      };
    }
    if (action === "create_workflow_from_form") {
      if (saved.state === "ARCHIVED") throw new Error("archived_form");
      return {
        name: saved.name.slice(0, 86) + " 제출 후속 안내",
        definition: {
          trigger: {
            kind: "event",
            event_name: "form.submitted",
            allow_form_sources: true,
            where: [{ field: "properties.form_id", op: "eq", value: saved.id }],
          },
          start: "stop",
          nodes: [{ id: "stop", kind: "stop" }],
        },
        console_url,
        persisted: false,
      };
    }
  }
  let seed: unknown = saved ? copy(saved) : {};
  if (template_id) {
    const t = forms.find((t) => t.id === template_id);
    if (!t) throw new Error("unknown_template");
    const list = await client.listForms({ signal });
    seed = list.email_capture ? t.form : t.form_without_email;
    if (!seed) throw new Error("email_capture_disabled");
    if (!list.form_style) {
      const { style, ...plain } = seed as Record<string, unknown>;
      seed = plain;
    }
  }
  if (!template_id && (!p.form || !Object.keys(p.form).length))
    throw new Error("form_required");
  const draft = formDraft({ ...(seed as object), ...p.form });
  const questions = draft.form.fields.map(
    ({ label, type, required, page_break, show_if }) => ({
      label,
      type,
      required: !!required,
      page_break: !!page_break,
      show_if,
    }),
  );
  return {
    valid: true,
    draft,
    questions,
    console_url: formConsole,
    persisted: false,
  };
}
export function registerMemberEditorTools(
  server: McpServer,
  execute: MemberExecute,
) {
  const tool = memberTool(server, execute);
  tool(
    "crm_forms",
    "Find CRM forms by query or form_id. Inspect, copy an active link, measure recent submission states without values, or create editable drafts. Pass form with name and fields (key,label,type,required,maps_to,options?,page_break?,show_if?,banner_before?), optional consents and style. Use template_id from list_form_templates. update_form_draft copies a saved form, never mutates it. Import the returned draft JSON into a new console form. Workflow output is a proposed definition only. No sends, publishing or changes.",
    formInput,
    false,
    handleForms,
  );
  tool(
    "email_editor",
    "Search starter templates and prepare editable email blocks. Use template_id or subject + heading + paragraphs. Import draft JSON in the console email composer. Does not include recipients, send or publish.",
    emailInput,
    false,
    async (_, args) => emailEditor(args),
  );
  tool(
    "automation_templates",
    "List available journey recipes, or return an editable workflow definition by template_id. Complete blank sender and template fields and use automation_preview_workflow before requesting human publication. No writes.",
    z.strictObject({ query, template_id: template }),
    false,
    async (_, p) => {
      if (p.template_id) {
        const t = recipes.find((t) => t.id === p.template_id);
        if (!t) throw new Error("unknown_template");
        return { name: t.title, definition: t.definition, persisted: false };
      }
      return {
        templates: recipes
          .filter((t) => matches(t.title + t.summary + t.category, p.query))
          .map(({ id, title, category, summary }) => ({
            id,
            title,
            category,
            summary,
          })),
      };
    },
  );
  tool(
    "crm_get_customer_timeline",
    "Read the selected profile's recent CRM events. PERSONAL DATA. One bounded page, respecting member permissions.",
    z.strictObject({ profile_id: z.string().regex(/^prf_[0-9a-f]{32}$/) }),
    false,
    (sdk, p, signal) => sdk.crmData.listEvents(p, { signal }),
  );
}
