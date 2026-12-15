import { McpServer, type CallToolResult } from "@modelcontextprotocol/server";
import { MsgmcpMemberClient } from "@messagio/sdk";
import type * as z from "zod/v4";

// The shared registration plumbing of every member tool module: the execute callback the server
// hands each module, the annotation sets, and one typed registration helper.

export type MemberExecute = (
  signal: AbortSignal,
  mutation: boolean,
  run: (sdk: MsgmcpMemberClient, signal: AbortSignal) => Promise<unknown>,
) => Promise<CallToolResult>;

export type ToolContext = { mcpReq: { signal: AbortSignal } };

export type Annotations = {
  readOnlyHint: boolean;
  destructiveHint: boolean;
  idempotentHint: boolean;
  openWorldHint: boolean;
};

export const readOnly: Annotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};
export const idempotentWrite: Annotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};
export const destructiveWrite: Annotations = {
  ...idempotentWrite,
  destructiveHint: true,
};

export type MemberTool = <S extends z.ZodType>(
  name: string,
  description: string,
  inputSchema: S,
  mutation: boolean,
  run: (
    sdk: MsgmcpMemberClient,
    parsed: z.output<S>,
    signal: AbortSignal,
  ) => Promise<unknown>,
  annotations?: Annotations,
) => void;

// memberTool returns the helper that states one registration once: the schema, the annotation
// set and whether the call is a mutation the management opt-in must gate. A tool that names no
// annotations is a read (readOnly) or, when it mutates, `write` (idempotentWrite by default).
export function memberTool(
  server: McpServer,
  execute: MemberExecute,
  write: Annotations = idempotentWrite,
): MemberTool {
  // Tool inputs are validated by the schema the config declares, so one cast states the
  // handler's parsed argument type once instead of per registration.
  const register = server.registerTool.bind(server) as unknown as (
    name: string,
    config: {
      description: string;
      inputSchema: z.ZodType;
      annotations: Annotations;
    },
    handler: (parsed: unknown, context: ToolContext) => Promise<CallToolResult>,
  ) => void;
  return (
    name,
    description,
    inputSchema,
    mutation,
    run,
    annotations = mutation ? write : readOnly,
  ) =>
    register(name, { description, inputSchema, annotations }, (parsed, context) =>
      execute(context.mcpReq.signal, mutation, (sdk, signal) =>
        run(sdk, parsed as z.output<typeof inputSchema>, signal),
      ),
    );
}
