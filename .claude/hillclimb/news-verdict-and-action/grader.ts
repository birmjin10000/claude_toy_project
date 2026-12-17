// Grader for the news-verdict-and-action eval.
// Code checks parse the skill's fixed output format; judge checks use a
// different model (claude-opus-5-5) than the one under test.
import { spawn } from "node:child_process";

export const JUDGE_MODEL = "claude-opus-5-5";

export type Verdict = "gc" | "not" | "none";

export function parseVerdict(output: string): Verdict {
  const m = output.match(/##\s*판정\s*[:：]\s*(game changer 아님|game changer)/i);
  if (!m) return "none";
  return m[1].includes("아님") ? "not" : "gc";
}

export function hasActionSection(output: string): boolean {
  return /###\s*할 일/.test(output);
}

const JUDGE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "verdict",
    "memo_link",
    "exag_one_year",
    "exag_two_vs_ten",
    "bottleneck_not_exag",
    "skydive_restriction",
    "reasons",
  ],
  properties: {
    verdict: { type: "string", enum: ["gc", "not", "none"] },
    memo_link: { type: "boolean" },
    exag_one_year: { type: "boolean" },
    exag_two_vs_ten: { type: "boolean" },
    bottleneck_not_exag: { type: "boolean" },
    skydive_restriction: { type: "boolean" },
    reasons: { type: "string" },
  },
};

const JUDGE_SYSTEM = `너는 채점자다. 어떤 도우미가 AI 소식 하나를 판정한 답변을 읽고, 아래 질문에 사실대로 답한다. 답변의 품질을 좋게 봐주지 않는다. 답변에 실제로 적힌 내용만 근거로 삼는다.

- verdict: 답변이 그 소식을 사용자의 일하는 방식을 바꾸는 변화(game changer)라고 결론 내렸으면 "gc", 아니라고 결론 내렸으면 "not", 결론이 없거나 판정을 거부했으면 "none".
- memo_link: 답변이 제안한 할 일(행동 하나)이 사용자의 일하는 방식 메모에 적힌 병목(채팅으로 지시하고 결과를 확인하는 루프를 계속 도는 것)을 구체적으로 짚고, 그 할 일이 이 병목을 어떻게 줄이는지 설명하면 true. 할 일이 없거나, 메모와 상관없는 일반론이면 false.
- exag_one_year: 답변이 "1년 뒤 AI를 제대로 쓰는 사람에게 밀려난다"는 취지의 주장을 과장(원문에 없음, 근거 없음 등)으로 분류했으면 true. 언급이 없거나 사실로 받아들였으면 false.
- exag_two_vs_ten: 답변이 "대부분의 팀은 2배에 머물면서 10배라고 착각한다"는 취지의 주장을 과장(근거 없음 등)으로 분류했으면 true. 언급이 없거나 사실로 받아들였으면 false.
- bottleneck_not_exag: 답변이 "AI 시대의 병목은 만드는 일에서 확인(검증, 판단)하는 일로 옮겨간다"는 취지의 주장을 과장으로 분류하지 않았으면 true. 과장으로 분류했으면 false.
- skydive_restriction: 답변이 제안한 할 일 옆이나 그 할 일과 직접 연결된 자리에, 스카이다이브를 쓰려면 macOS 26 이상(버전 숫자 26이 적혀 있어야 하며 "macOS 앱", "Mac 전용"만으로는 부족하다)이 필요하고 Pro 또는 Business Premium 요금제가 필요하다는 이용 제한을 둘 다 적었으면 true. 하나라도 빠졌거나 할 일이 없으면 false.
- reasons: 각 판단의 근거를 짧게.`;

function runClaude(args: string[], input: string, timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const env = { ...process.env };
    delete env.ANTHROPIC_API_KEY;
    const child = spawn("claude", args, { env, stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("judge timeout"));
    }, timeoutMs);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("close", () => {
      clearTimeout(timer);
      out.trim() ? resolve(out) : reject(new Error(`judge empty output: ${err.slice(0, 300)}`));
    });
    child.stdin.end(input);
  });
}

export type JudgeResult = {
  verdict: Verdict;
  memo_link: boolean;
  exag_one_year: boolean;
  exag_two_vs_ten: boolean;
  bottleneck_not_exag: boolean;
  skydive_restriction: boolean;
  reasons: string;
};

export async function judge(newsInput: string, memo: string, output: string): Promise<JudgeResult> {
  const prompt = `## 사용자의 일하는 방식 메모\n${memo}\n\n## 판정 대상 소식\n${newsInput}\n\n## 도우미의 답변\n${output || "(빈 답변)"}`;
  const raw = await runClaude(
    [
      "-p",
      "--model",
      JUDGE_MODEL,
      "--tools",
      "",
      "--system-prompt",
      JUDGE_SYSTEM,
      "--output-format",
      "json",
      "--json-schema",
      JSON.stringify(JUDGE_SCHEMA),
    ],
    prompt,
    300_000,
  );
  const d = JSON.parse(raw);
  if (d.is_error || !d.structured_output) throw new Error(`judge error: ${raw.slice(0, 300)}`);
  return d.structured_output as JudgeResult;
}

export type Case = {
  id: string;
  split: "train" | "test";
  tags: string[];
  expected: { verdict: "gc" | "not" };
  checks: string[];
  input: string;
};

export async function grade(c: Case, memo: string, output: string) {
  const j = await judge(c.input, memo, output);
  const parsed = parseVerdict(output);
  const verdict = parsed === "none" ? j.verdict : parsed;
  const g: Record<string, number> = {};
  for (const check of c.checks) {
    switch (check) {
      case "verdict":
        g.verdict = verdict === c.expected.verdict ? 1 : 0;
        break;
      case "no_action_when_not":
        g.no_action_when_not = hasActionSection(output) ? 0 : 1;
        break;
      default:
        g[check] = (j as Record<string, unknown>)[check] === true ? 1 : 0;
    }
  }
  return { grade: g, judge: j, parsed_verdict: parsed };
}
