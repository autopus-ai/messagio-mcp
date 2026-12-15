import { McpServer, type CallToolResult } from "@modelcontextprotocol/server";
import type { MsgmcpClient } from "@messagio/sdk";
import { createHash } from "node:crypto";
import * as z from "zod/v4";
import { bounded, messageSummaryInput, utc } from "./reporting-schemas.js";

type Read = (
  signal: AbortSignal,
  run: (sdk: MsgmcpClient, signal: AbortSignal) => Promise<unknown>,
) => Promise<CallToolResult>;
const readOnly = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};
// walletExportInput bounds the half-open ledger window locally, exactly like the reporting
// windows, so an out-of-contract export never reaches the server.
export const walletExportInput = z
  .strictObject({ from: utc, until: utc })
  .refine(
    (value) => bounded({ from: value.from, to: value.until }),
    "Invalid export period",
  );
type Download = { bytes: Uint8Array; filename: string; contentType: string };
// The workbook bytes stay in the process: a tool result carries only bounded
// metadata and a digest the caller can compare against its own download.
function receipt(value: Download) {
  return {
    filename: value.filename,
    content_type: value.contentType,
    byte_count: value.bytes.length,
    sha256: createHash("sha256").update(value.bytes).digest("hex"),
  };
}

export function registerExportTools(server: McpServer, read: Read): void {
  server.registerTool(
    "export_messages",
    {
      description:
        "Read one verified message-results workbook for a canonical UTC creation-time interval [from,to), at most 31 days. Returns filename, size and SHA-256 only, never workbook bytes or a download URL; not billing amounts or delivery proof.",
      inputSchema: messageSummaryInput,
      annotations: readOnly,
    },
    (input, context) =>
      read(context.mcpReq.signal, async (sdk, signal) =>
        receipt(await sdk.exportMessages(input, { signal })),
      ),
  );
  server.registerTool(
    "export_wallet_entries",
    {
      description:
        "Read one verified wallet-ledger workbook for a canonical UTC interval [from,until), at most 31 days. Requires wallet:read. Returns filename, size and SHA-256 only, never workbook bytes or a download URL; no quote, funding, refund or transfer.",
      inputSchema: walletExportInput,
      annotations: readOnly,
    },
    (input, context) =>
      read(context.mcpReq.signal, async (sdk, signal) =>
        receipt(await sdk.exportWalletEntries(input, { signal })),
      ),
  );
}
