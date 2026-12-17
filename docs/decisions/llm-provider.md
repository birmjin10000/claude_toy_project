# LLM 제공자

## Decisions

- 판정, 할 일 제안, 평가처럼 언어 모델이 필요한 기능은 Claude Code 안에서 실행하는 프로젝트 스킬로 제공합니다. 앱이 언어 모델 API를 직접 호출하지 않습니다.
- 소식의 근거 확인에는 Claude Code에 들어 있는 웹 검색(WebSearch)과 웹 페이지 읽기(WebFetch) 도구를 씁니다. 별도의 검색 서비스를 붙이지 않습니다.
- 모델은 사용자가 Claude Code 세션에서 쓰는 모델을 그대로 따릅니다. 스킬이 특정 모델을 요구하지 않습니다.

## Boundaries

- 유튜브 자막처럼 Claude Code 도구가 읽어 오지 못하는 자료를 대신 가져오는 방법은 이 결정이 정하지 않습니다. 각 spec에서 정합니다.
- 저장소의 Next.js 웹 앱을 지우라는 결정이 아닙니다. 다만 언어 모델이 필요한 기능을 웹 앱에 넣지 않습니다.

## Why

사용자의 회사 조직이 Anthropic API 키 발급을 막았고, 회사 클라우드를 거치는 Claude나 다른 승인된 AI API도 쓸 수 없습니다. 사용자가 회사에서 쓸 수 있는 AI는 Claude Code뿐입니다. Claude Code에는 웹 검색과 웹 페이지 읽기가 이미 들어 있어서, 스킬로 만들면 API 키 없이도 소식 속 주장을 원문과 공식 발표에 대어 볼 수 있습니다.

## Reconsider when

- 회사가 Anthropic API 키나 회사 클라우드를 거치는 Claude 사용을 허용할 때
- 회사 정책상 Claude Code의 웹 검색이나 웹 페이지 읽기 도구를 쓸 수 없게 될 때
- 새 소식 자동 수집처럼 사용자가 Claude Code를 열지 않은 동안 실행해야 하는 기능이 필요해질 때

## Still-rejected alternatives

- Claude API를 웹 앱에서 직접 호출 — 회사 조직이 API 키 발급을 막았습니다. 회사가 허용하면 다시 봅니다.
- 회사 클라우드(AWS Bedrock, Google Cloud Vertex AI, Microsoft Foundry)를 거치는 Claude — 사용자가 쓸 수 없다고 확인했습니다. 회사가 허용하면 다시 봅니다.
