# 헤드리스 Claude Code에서 WebFetch가 항상 거부됨

**Symptom**: `claude -p`로 실행하면 WebFetch 호출이 매번 `permission_denials`에 기록되고, 페이지를 읽지 못합니다. 같은 실행에서 WebSearch는 정상 동작합니다. 그래서 `/news-verdict` 스킬을 헤드리스로 돌리는 eval에서는 원문 페이지를 직접 읽는 경로를 시험할 수 없습니다.

**Observed evidence**: Claude Code 2.1.351, macOS, 사용자의 회사 계정(기본 모델 `sonnet` → `claude-sonnet-5-5`). 아래 명령이 모두 WebFetch 거부로 끝났습니다.
- `claude -p "Use the WebFetch tool once to fetch https://example.com ..." --allowedTools "WebFetch" --output-format json`
- 같은 명령에 `--allowedTools "WebFetch(domain:example.com)"`
- 스킬 frontmatter의 `allowed-tools: WebSearch WebFetch Read Write Edit`로 `/news-verdict <유튜브 링크>` 실행

`--debug` 출력에는 "managed policy settings"에서 온 allow/deny 규칙들이 보이지만, WebFetch를 직접 언급하는 규칙은 출력되지 않았습니다. 로컬 `/Library/Application Support/ClaudeCode/managed-settings.json`은 없고, `~/.claude/settings.json`에도 WebFetch 규칙은 없습니다.

**Suspected cause**: (추정) 서버에서 내려오는 조직 관리 정책이 WebFetch를 `ask`로 두고 있어, 승인할 사람이 없는 헤드리스 실행에서는 거부로 처리되는 것으로 보입니다. 대화형 실행에서는 승인 창이 뜰 것으로 예상하지만 확인하지 못했습니다.

**What was tried**: 스킬에 "WebFetch를 쓸 수 없으면 WebSearch 결과로 원문 내용을 확인하고 '검색 결과로 확인'이라고 표시한다"는 지시를 추가했습니다. 이로써 헤드리스 eval에서도 판정까지 진행되지만, 원문 페이지를 직접 읽는 경로는 여전히 eval로 시험하지 못합니다. 유튜브는 원래대로 자막 붙여넣기를 요청합니다.

**Proposed next step**: 사용자가 대화형 Claude Code에서 `/news-verdict <웹 페이지 링크>`를 실행해 WebFetch 승인 창이 뜨는지, 승인 후 동작하는지 확인합니다. 조직 관리자에게 WebFetch 정책(ask/deny)을 확인하고, 허용 가능하면 eval도 WebFetch 경로로 다시 돌립니다.
