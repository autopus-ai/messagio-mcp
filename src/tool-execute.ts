import { type CallToolResult } from "@modelcontextprotocol/server";
import { MsgmcpError } from "@messagio/sdk";

export type Advice = { outcome: string; retry: string };
export const retryAdvice: Advice = {
  outcome: "uncertain",
  retry:
    "Only manually retry the original composition and idempotencyKey; acceptance may already have happened.",
};
export const mediaRetryAdvice: Advice = {
  outcome: "uncertain",
  retry:
    "Only manually retry the original JPEG bytes and idempotencyKey; media creation may already have happened.",
};
export const failure = (
  code: string,
  uncertain = false,
  advice = retryAdvice,
): CallToolResult => ({
  isError: true,
  content: [
    {
      type: "text",
      text: JSON.stringify({ error: code, ...(uncertain ? advice : {}) }),
    },
  ],
});

// attempt runs one bounded call and turns its outcome into a tool result. An uncertain mutation
// is reported as uncertain with retry advice; nothing is ever retried here.
export async function attempt(
  signal: AbortSignal,
  mutation: boolean,
  advice: Advice,
  secrets: readonly (string | undefined)[],
  run: (signal: AbortSignal) => Promise<unknown>,
): Promise<CallToolResult> {
  try {
    const output = await run(
      AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    );
    // A call that answers nothing (a 204 delete) serializes as null, not undefined.
    const serialized = JSON.stringify(output ?? null);
    if (secrets.some((secret) => secret && serialized.includes(secret)))
      return failure("unsafe_response", mutation, advice);
    return { content: [{ type: "text", text: serialized }] };
  } catch (error) {
    if (!(error instanceof MsgmcpError))
      return failure("operation_failed", mutation, advice);
    const uncertain =
      mutation &&
      (error.kind === "network" ||
        error.kind === "aborted" ||
        error.kind === "protocol" ||
        (error.status ?? 0) >= 500);
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: JSON.stringify({
            error: {
              kind: error.kind,
              ...(error.status === undefined ? {} : { status: error.status }),
              code: error.code,
              ...(error.approval ? { approval: error.approval } : {}),
              ...(error.sendAuth ? { send_auth: error.sendAuth } : {}),
            },
            ...(gateAdvice[error.code] ? { advice: gateAdvice[error.code] } : {}),
            ...(uncertain ? advice : {}),
          }),
        },
      ],
    };
  }
}

// The step-up gate's answers (전송자격인증 3.4/3.5) are definite: nothing was sent, and retrying
// the same call changes nothing until a person acts in the console.
const gateAdvice: Record<string, string> = {
  post_approval_pending:
    "Nothing was sent yet: the send is held for a workspace OWNER or ADMIN to approve in the console (Settings > Send security > Post-approval). Do not retry; it is sent once when approved.",
  unbound_credential_blocked:
    "This API key has no IP or certificate binding and the workspace refuses unbound keys. Bind the key to the sending server's IP range in the console.",
  credential_binding_mismatch:
    "This API key is bound to other IP ranges or a client certificate. Send from the bound network or update the binding.",
  post_approval_rate_limited:
    "Nothing was sent: too many sends from this key are already waiting for approval. Ask a workspace OWNER or ADMIN to clear the post-approval queue, or bind the key to its IP range, before sending more.",
  send_body_noncanonical:
    "Nothing was sent: the request repeats a field under a different letter case. Send each field once, spelled exactly as documented.",
  send_auth_required:
    "A person must complete sender-number verification (추가인증) for this sender in the console before sending.",
};

// A member mutation may have committed before an uncertain outcome was observed.
export const memberAdvice: Advice = {
  outcome: "uncertain",
  retry:
    "Only manually retry the original input and idempotencyKey after reading authoritative state; the mutation may already have committed.",
};
