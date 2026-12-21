# 메시지오 MCP 0.3.0 · 초안으로 시작하기

## 연결

원격 MCP 주소는 `https://api.messag.io/v2/mcp`입니다. 워크스페이스에서 허용한 앱을 OAuth로 연결하고 필요한 권한만 선택하세요. 연결한 계정의 역할과 채널 설정에 따라 사용 가능한 도구가 달라집니다. [연결 방법과 기능 비교](https://messag.io/developers#mcp)를 참고하세요.

로컬 패키지를 받았다면 Node.js 22.13 이상에서 두 파일을 같은 폴더에 두고 다음 명령을 실행하세요.

```sh
npm install --ignore-scripts ./messagio-sdk-0.2.0.tgz ./messagio-mcp-0.3.0.tgz
```

MCP 호스트의 실행 명령은 `node`, 인수는 설치한 폴더 아래 `node_modules/@messagio/mcp/dist/stdio.js`의 절대 경로입니다. 환경 변수는 호스트의 비밀 설정에 넣으세요. 채팅이나 초안에 인증 정보를 붙여 넣지 마세요.

- `MSGMCP_MCP_NETWORK_ENABLED=true`
- `MSGMCP_MCP_MEMBER_BASE_URL`에 멤버 API 주소
- `MSGMCP_MCP_MEMBER_WORKSPACE_ID`에 작업할 워크스페이스 ID
- `MSGMCP_MCP_MEMBER_SESSION_TOKEN`에 해당 멤버 세션 토큰

초안 파일을 만들거나 템플릿을 조회할 때 발송·관리 스위치는 필요 없습니다. 서버에 자동화 초안을 저장하는 작업은 별도 관리 권한이 필요합니다.

## 상담 폼 만들기

원격과 로컬 모두 `crm_forms`를 사용합니다. 원격은 `mcp:invoke`와 `crm:read` 권한이 필요합니다. 원격에서 초안을 준비하거나 검증하는 계정은 소유자 또는 관리자여야 합니다.

```json
{"action":"list_form_templates","query":"상담"}
```

반환된 템플릿 ID를 선택하세요. 아래는 상담 신청 예시입니다.

```json
{"action":"create_form_draft","template_id":"consult","form":{"name":"봄맞이 상담 신청"}}
```

결과의 `draft` 객체만 복사한 다음 [웹 폼](https://messag.io/console#crm-forms)에서 **새 폼 만들기 → MCP 초안 → 초안 검토 → 편집기에 적용**을 선택하세요. 입력 항목별 저장 위치, 수신 동의, 보관 기간과 허용 사이트를 확인하고 직접 저장합니다. `update_form_draft`는 기존 폼을 복사한 제안이며 원본을 바꾸지 않습니다. 초안을 넘길 때는 설정 안에 들어 있는 문구와 주소가 공유 가능한지 먼저 확인하세요.

| 동작 | 입력과 결과 |
| --- | --- |
| list_forms | 이름 검색은 query, 다음 목록은 cursor에 받은 next_cursor를 넣습니다. |
| get_form | form_id로 정의를 확인합니다. |
| get_form_share_link | 접수 중인 폼의 링크를 확인합니다. |
| get_form_metrics | 원격은 전체 상태 집계, 로컬은 가장 최근 한 페이지의 상태 집계입니다. |
| preview_form, validate_form | form 객체를 넣어 항목과 분기를 확인합니다. 최종 저장은 콘솔에서 검증합니다. |
| update_form_draft | form_id와 변경할 form을 넣습니다. 배열은 전체를 교체합니다. |
| create_workflow_from_form | 특정 폼의 제출만 받는 자동화 시작 조건과 종료 노드를 제안합니다. |

## 이메일과 자동화

로컬 `email_editor`에 아래 요청을 전달합니다. `list_email_templates`로 디자인을 찾거나 제목과 본문을 직접 지정할 수 있습니다.

```json
{"action":"create_email_draft","subject":"상담 신청을 받았습니다","heading":"신청해 주셔서 감사합니다","paragraphs":["담당자가 영업일 기준 하루 안에 연락드리겠습니다."]}
```

원격 `draft_email`에는 다음처럼 brief를 전달합니다. 원본 HTML만 사용하면 편집용 블록 문서가 생성되지 않습니다.

```json
{"subject":"상담 신청을 받았습니다","brief":{"heading":"신청해 주셔서 감사합니다","paragraphs":["담당자가 곧 연락드리겠습니다."]}}
```

[이메일 작성](https://messag.io/console/email/compose)에서 디자인의 **MCP 초안**을 열고 draft 객체를 검토한 뒤 적용하세요. 수신자, 발신자, 예약, 첨부와 발송 상태는 초안으로 옮기지 않습니다. 제목과 본문에 개인 정보를 넣었다면 내보내기 전에 지우세요. 실제 디자인은 콘솔에서 미리 보고 발송 여부를 결정합니다.

로컬 `automation_templates`를 빈 객체로 호출하면 자동화 목록을 봅니다. 선택한 template_id로 다시 호출해 시작 조건과 단계를 받고, 빈 발신자·템플릿 설정을 채우세요. 저장한 워크플로는 로컬 `automation_preview_workflow` 또는 원격 `preview_workflow`로 미리 실행합니다. 실제 발송 비용과 수신 동의를 검토한 뒤 게시하세요. 템플릿 선택과 초안 가져오기만으로는 발송되지 않습니다.
