import type { McpServer } from "@modelcontextprotocol/server";
import { project, specs, type Spec } from "./result-projection.js";

// The declared output of every customer API-key tool. A tool listed here only ever returns its
// projected result; the export tools return their own fixed receipt and the member tools keep
// their own projections, so they are not listed.
export const toolSpecs: Readonly<Record<string, Spec>> = {
  preview_message: specs.preview,
  send_message: specs.send,
  send_message_group: specs.send,
  get_message: specs.messageDetail,
  list_senders: specs.senderPage,
  list_suppressions: specs.suppressionPage,
  create_media: specs.media,
  get_media: specs.media,
  get_wallet_balance: specs.wallet,
  list_wallet_entries: specs.walletEntries,
  get_current_pricing: specs.pricing,
  list_messages: specs.messagePage,
  search_messages: specs.messagePage,
  summarize_messages: specs.summary,
  aggregate_messages: specs.aggregate,
  get_message_metrics: specs.metrics,
  get_message_detail: specs.messageDetail,
  create_sender: specs.sender,
  get_sender: specs.sender,
  list_sender_history: specs.senderHistory,
  create_suppression: specs.suppression,
  release_suppression: specs.suppression,
  create_quote: specs.quote,
};

type Content = { type: string; text?: string };
type Result = { isError?: boolean; content?: Content[] };

// projectResult rewrites a successful text result through the tool's allowlist.
export function projectResult<R>(name: string, result: R): R {
  const spec = toolSpecs[name];
  const value = result as Result;
  const text = value?.content?.[0]?.text;
  if (!spec || value.isError || value.content?.length !== 1 || typeof text !== "string") return result;
  const content = [{ type: "text", text: JSON.stringify(project(spec, JSON.parse(text)) ?? null) }];
  return { ...value, content } as R;
}

// withProjections makes every tool registered on `server` from now on return projected results.
export function withProjections(server: McpServer): McpServer {
  const register = server.registerTool.bind(server) as (...args: unknown[]) => unknown;
  (server as unknown as { registerTool: (...args: unknown[]) => unknown }).registerTool = (...args: unknown[]) => {
    const [name, config, handler] = args as [string, unknown, (...a: unknown[]) => Promise<unknown>];
    return register(name, config, async (...inner: unknown[]) => projectResult(name, await handler(...inner)));
  };
  return server;
}
