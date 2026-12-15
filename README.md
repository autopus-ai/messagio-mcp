# Messagio MCP server (local stdio)

[![npm](https://img.shields.io/npm/v/@messagio/mcp)](https://www.npmjs.com/package/@messagio/mcp)

[한국어](#한국어) · [English](#english)

## 한국어

Claude, Cursor 같은 AI 에이전트가 메시지오 API를 쓰게 하는 로컬 MCP 서버(stdio)입니다. 원격 MCP는 https://api.messag.io/v2/mcp 에서 바로 연결할 수 있습니다.

[소스 설치와 배포 현황](https://github.com/autopus-ai/messagio-docs) · [실행 예제](https://github.com/autopus-ai/messagio-examples) · [에이전트 스킬](https://github.com/autopus-ai/messagio-skills)

### 설치

아래 명령은 해당 버전이 레지스트리에 등록된 뒤 사용하세요. 등록 전에는 위 소스 설치 안내를 이용하세요.

```json
{
  "mcpServers": {
    "msgmcp": {
      "command": "npx",
      "args": ["-y", "--package=@messagio/mcp", "messagio-mcp"],
      "env": {
        "MSGMCP_MCP_NETWORK_ENABLED": "true",
        "MSGMCP_MCP_PUBLIC_BASE_URL": "https://api.messag.io",
        "MSGMCP_MCP_P5_BASE_URL": "https://api.messag.io",
        "MSGMCP_MCP_CUSTOMER_API_KEY": "<key_id>.<secret>"
      }
    }
  }
}
```

### 발송 허용하기

키는 콘솔 → 개발자 → API 키(`<key_id>.<secret>`, 서버에만 보관)에서 만듭니다.

```text
The server is read-only until sending is switched on explicitly. Add to "env" above:
  "MSGMCP_MCP_SEND_ENABLED": "true"        send_message, send_message_group, create_media
  "MSGMCP_MCP_MANAGEMENT_ENABLED": "true"  senders, suppressions, quotes
발송은 명시적으로 켜야 합니다. 위 "env"에 MSGMCP_MCP_SEND_ENABLED를 "true"로 추가하세요.
```

전체 메서드 목록과 오류·재시도 규칙은 [docs/REFERENCE.md](docs/REFERENCE.md)에 있습니다.

### 베타: 멤버(콘솔 세션) API

멤버 도구(`MSGMCP_MCP_MEMBER_*`로 켬)은(는) API 키가 아니라 콘솔 멤버 세션으로 워크스페이스 관리 기능을 부릅니다. **베타**이므로 1.0 전에 바뀔 수 있고 아래 버전 정책의 호환 약속에 포함되지 않습니다. 안정 공개 범위는 API 키 기능(메시지, 이메일, 푸시, CRM 수집, 웹훅)입니다.

- 문서: https://messag.io/developers
- API: https://api.messag.io
- 버전 정책: 0.x 동안에는 마이너 버전에서 호환되지 않는 변경이 있을 수 있고, CHANGELOG에 적습니다. 1.0.0부터는 SemVer를 따릅니다.
- 보안 문제는 [SECURITY.md](SECURITY.md)의 방법으로 비공개 신고해 주세요.

## English

Local stdio MCP server that lets AI agents (Claude, Cursor, ...) use the Messagio API. Connect directly to https://api.messag.io/v2/mcp for hosted MCP.

[Build from source and check availability](https://github.com/autopus-ai/messagio-docs) · [Examples](https://github.com/autopus-ai/messagio-examples) · [Agent skills](https://github.com/autopus-ai/messagio-skills)

### Install

Use the following instructions once the version is listed in the registry. Until then, use the source guide above.

```json
{
  "mcpServers": {
    "msgmcp": {
      "command": "npx",
      "args": ["-y", "--package=@messagio/mcp", "messagio-mcp"],
      "env": {
        "MSGMCP_MCP_NETWORK_ENABLED": "true",
        "MSGMCP_MCP_PUBLIC_BASE_URL": "https://api.messag.io",
        "MSGMCP_MCP_P5_BASE_URL": "https://api.messag.io",
        "MSGMCP_MCP_CUSTOMER_API_KEY": "<key_id>.<secret>"
      }
    }
  }
}
```

### Allow sending

Create the key in the console → Developers → API key (`<key_id>.<secret>`, server side only).

```text
The server is read-only until sending is switched on explicitly. Add to "env" above:
  "MSGMCP_MCP_SEND_ENABLED": "true"        send_message, send_message_group, create_media
  "MSGMCP_MCP_MANAGEMENT_ENABLED": "true"  senders, suppressions, quotes
발송은 명시적으로 켜야 합니다. 위 "env"에 MSGMCP_MCP_SEND_ENABLED를 "true"로 추가하세요.
```

Every method, error and retry rule is listed in [docs/REFERENCE.md](docs/REFERENCE.md).

### Beta: member (console session) API

The member tools (enabled by the `MSGMCP_MCP_MEMBER_*` variables) call the console's workspace-management routes with a member session instead of an API key. They are **beta**: they may change before 1.0 and are excluded from the versioning promise below. The API-key operations (messages, email, push, CRM ingest, webhooks) are the stable public surface.

- Documentation: https://messag.io/developers
- API: https://api.messag.io
- Versioning: while on 0.x a minor release may break compatibility, always noted in the CHANGELOG. From 1.0.0 on the package follows SemVer.
- Report security issues privately as described in [SECURITY.md](SECURITY.md).

## License

Apache License 2.0; see [LICENSE](LICENSE) and [NOTICE](NOTICE). Copyright 2026 주식회사 메시지오 (Messagio Inc.).
