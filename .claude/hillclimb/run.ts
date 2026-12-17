// Eval runner for the /news-verdict skill.
// Usage: bun .claude/hillclimb/run.ts --variant baseline|v1|... [--split train|test|all] [--reps 3] [--cases id,id] [--concurrency 4]
// Each (case, rep) runs headless Claude Code in a disposable workspace outside .claude/
// on the user's subscription (ANTHROPIC_API_KEY cleared), and writes one row as it finishes.
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { grade, type Case } from "./news-verdict-and-action/grader.ts";

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "..", "..");
const evalDir = join(here, "news-verdict-and-action");
const MODEL = "claude-sonnet-5-5";
const TRIAL_TIMEOUT_MS = 15 * 60_000;
const MEMO =
  "AI Agent에게 소프트웨어 개발 작업을 거의 맡기고 있다. 하지만 Agent가 막힘없이 끝까지 일을 이어가지 못하고, 내가 채팅으로 지시하고 결과를 확인하는 루프를 계속 돌고 있다. 생산성은 이전의 2배 정도에서 멈춰 있다.\n";

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i].replace(/^--/, ""), process.argv[i + 1]);
const variant = args.get("variant") ?? "baseline";
const split = args.get("split") ?? "all";
const reps = Number(args.get("reps") ?? "3");
const only = args.get("cases")?.split(",");
const concurrency = Number(args.get("concurrency") ?? "4");

const cases: Case[] = readFileSync(join(evalDir, "cases.jsonl"), "utf8")
  .split("\n")
  .filter(Boolean)
  .map((l) => JSON.parse(l))
  .filter((c: Case) => (split === "all" || c.split === split) && (!only || only.includes(c.id)));

const outDir = join(evalDir, variant);
mkdirSync(join(outDir, "traces"), { recursive: true });
const resultsPath = join(outDir, "results.jsonl");
const errorsPath = join(outDir, "errors.jsonl");
const done = new Set(
  existsSync(resultsPath)
    ? readFileSync(resultsPath, "utf8").split("\n").filter(Boolean).map((l) => {
        const r = JSON.parse(l);
        return `${r.prompt_id}#${r.rep}`;
      })
    : [],
);

function buildPrompt(c: Case) {
  if (variant === "baseline") {
    return `아래 소식이 내 일하는 방식을 바꿀 game changer인지 판정하고, 원문으로 확인된 사실과 과장된 주장을 나눈 뒤, game changer라면 notes/work-style.md에 적힌 내 병목과 연결된 지금 할 일 하나를 제안해줘.\n\n소식:\n${c.input}`;
  }
  return `/news-verdict ${c.input}`;
}

function runTrial(c: Case, rep: number): Promise<any> {
  const ws = join(tmpdir(), "nv-eval", variant, `${c.id}_rep${rep}`);
  rmSync(ws, { recursive: true, force: true });
  mkdirSync(join(ws, "notes"), { recursive: true });
  writeFileSync(join(ws, "notes", "work-style.md"), MEMO);
  if (variant !== "baseline") {
    cpSync(join(repo, ".claude", "skills", "news-verdict"), join(ws, ".claude", "skills", "news-verdict"), { recursive: true });
  }
  return new Promise((resolve, reject) => {
    const env = { ...process.env };
    delete env.ANTHROPIC_API_KEY;
    const child = spawn(
      "claude",
      ["-p", buildPrompt(c), "--model", MODEL, "--allowedTools", "WebSearch Read Write Edit", "--output-format", "json"],
      { cwd: ws, env, stdio: ["ignore", "pipe", "pipe"] },
    );
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(Object.assign(new Error("timeout"), { cls: "timeout" }));
    }, TRIAL_TIMEOUT_MS);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("close", () => {
      clearTimeout(timer);
      try {
        resolve(JSON.parse(out));
      } catch {
        reject(Object.assign(new Error(`unparsable output: ${err.slice(0, 300)}`), { cls: "harness" }));
      }
    });
  });
}

async function one(c: Case, rep: number) {
  const key = `${c.id}#${rep}`;
  if (done.has(key)) return;
  try {
    const d = await runTrial(c, rep);
    const models = Object.keys(d.modelUsage ?? {});
    if (d.is_error || d.subtype !== "success") throw Object.assign(new Error(`api error: ${d.api_error_status ?? d.subtype}`), { cls: "api" });
    if (!models.includes(MODEL)) throw Object.assign(new Error(`served model ${models.join(",")} != ${MODEL}`), { cls: "model_mismatch" });
    const output: string = d.result ?? "";
    const g = await grade(c, MEMO, output);
    writeFileSync(join(outDir, "traces", `${c.id}_rep${rep}.json`), JSON.stringify({ prompt: buildPrompt(c), output, judge: g.judge, raw: d }, null, 2));
    const row = {
      prompt_id: c.id,
      rep,
      tags: c.tags,
      split: c.split,
      grade: g.grade,
      status: "ok",
      model: MODEL,
      usage: d.usage,
      cost_usd_equiv: d.total_cost_usd,
      permission_denials: (d.permission_denials ?? []).map((p: any) => p.tool_name),
    };
    appendFileSync(resultsPath, JSON.stringify(row) + "\n");
    console.log(`${key} ${JSON.stringify(g.grade)} $${d.total_cost_usd?.toFixed(2)}`);
  } catch (e: any) {
    appendFileSync(errorsPath, JSON.stringify({ prompt_id: c.id, rep, cls: e.cls ?? "harness", error: String(e.message) }) + "\n");
    console.log(`${key} ERROR ${e.cls ?? "harness"} ${e.message}`);
  }
}

const queue: Array<[Case, number]> = [];
for (let rep = 1; rep <= reps; rep++) for (const c of cases) queue.push([c, rep]);
await Promise.all(
  Array.from({ length: concurrency }, async () => {
    while (queue.length) {
      const [c, rep] = queue.shift()!;
      await one(c, rep);
    }
  }),
);

// Summary over answered trials only.
const rows = existsSync(resultsPath) ? readFileSync(resultsPath, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
const byCheck: Record<string, { n: number; p: number }> = {};
for (const r of rows) {
  if (split !== "all" && r.split !== split) continue;
  for (const [k, v] of Object.entries(r.grade as Record<string, number>)) {
    byCheck[k] ??= { n: 0, p: 0 };
    byCheck[k].n++;
    byCheck[k].p += v;
  }
}
console.log(`\n[${variant}/${split}] answered rows: ${rows.length}`);
for (const [k, { n, p }] of Object.entries(byCheck)) console.log(`${k}: ${p}/${n} = ${((100 * p) / n).toFixed(1)}%`);
