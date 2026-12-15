import { McpServer } from "@modelcontextprotocol/server";
import * as schema from "./member-heads-84-88-schemas.js";
import {
  type MemberExecute,
  readOnly,
} from "./member-tool-kit.js";

// registerMemberSenderLimitTools exposes head 93 as the one part that belongs in an agent
// surface: the read of the caller's own statutory sender-number limit board.
//
// THE BOARD IS EXPOSED BECAUSE IT EXPLAINS A REFUSAL AN AGENT WOULD OTHERWISE GUESS AT. A
// sender registration refused with sender_number_limit_reached is unexplainable from the
// workspace alone: the count is summed over the whole 사업자 등록, so a workspace holding two
// numbers can still be at a ceiling of four. The board states the ceiling, the summed count and
// the excess an operator already granted, so the agent reports the real arithmetic.
//
// THE 소명 심사 REQUEST IS DELIBERATELY ABSENT. It is an OWNER/ADMIN write that appends a
// permanent row to an operator adjudication queue, it names an evidence document an agent never
// saw and a free-text reason a member is accountable for, and there is no withdrawal route -
// only an operator decision ends it. A member raises its own 소명; an agent reports the board.
export function registerMemberSenderLimitTools(
  server: McpServer,
  execute: MemberExecute,
): void {
  server.registerTool(
    "get_sender_number_limits",
    {
      description:
        "Read this workspace's statutory sender-number limit board: one row for 무선 (MOBILE) and one for 유선 (LANDLINE), each with the ceiling, the registered count, the 종사자 수 an operator recorded, and the excess a decided 소명 request granted. THE REGISTERED COUNT IS SUMMED ACROSS THE WHOLE BUSINESS REGISTRATION (사업자 등록), not just this workspace - `scope` names the 명의 it was summed under - so a workspace holding two numbers can already be at a ceiling of four, and that is the usual reason a registration is refused with sender_number_limit_reached. An exceeded row is real and is reported as it stands: limit 4 with registered 6 means the existing numbers stay and no further one is admitted; never round the count down to the ceiling and never describe the excess as zero. `subject_id` is the subject a 소명 심사 request would name, and raising that request is not exposed here: it is an OWNER/ADMIN write that appends a permanent row to an operator queue, names evidence you have not seen, and has no withdrawal route. Read-only.",
      inputSchema: schema.senderNumberLimitsInput,
      annotations: readOnly,
    },
    (_input, context) =>
      execute(context.mcpReq.signal, false, (sdk, signal) =>
        sdk.senderNumberLimits.board({ signal }),
      ),
  );
}
