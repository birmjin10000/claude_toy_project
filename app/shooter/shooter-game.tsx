"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  SCORE_STORAGE_KEY,
  addRecord,
  formatRecordTime,
  parseRecords,
  type ScoreRecord,
} from "@/lib/shooter-scores";
import { Button } from "@/components/ui/button";
import {
  BULLET_H,
  BULLET_W,
  EXPLOSION_DURATION,
  HEIGHT,
  ITEM_SIZE,
  POWER_SPECS,
  MAX_LIVES,
  OBSTACLE_SPECS,
  PLAYER_H,
  PLAYER_W,
  PLAYER_Y,
  WIDTH,
  createState,
  step,
  type GameState,
  type Input,
  type ActivePower,
  type Explosion,
  type Item,
  type Obstacle,
} from "@/lib/shooter";

const KEY_MAP: Record<string, keyof Input> = {
  ArrowLeft: "left",
  a: "left",
  A: "left",
  ArrowRight: "right",
  d: "right",
  D: "right",
  " ": "fire",
};

function drawObstacle(ctx: CanvasRenderingContext2D, o: Obstacle) {
  const spec = OBSTACLE_SPECS[o.kind];
  const { x, y } = o;
  const { w, h } = spec;
  ctx.fillStyle = spec.color;
  ctx.beginPath();
  if (spec.shape === "circle") {
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (spec.shape === "hex") {
    const c = h / 2;
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + w - c, y);
    ctx.lineTo(x + w, y + c);
    ctx.lineTo(x + w - c, y + h);
    ctx.lineTo(x + c, y + h);
    ctx.lineTo(x, y + c);
    ctx.closePath();
  } else {
    ctx.roundRect(x, y, w, h, 6);
  }
  ctx.fill();
  // 내구도가 큰 장애물은 남은 내구도를 아래쪽 막대로 보여 준다.
  if (spec.hp > 1) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(x, y + h + 2, w, 4);
    ctx.fillStyle = "#4ade80";
    ctx.fillRect(x, y + h + 2, (w * o.hp) / spec.hp, 4);
  }
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(spec.label, x + w / 2, y + h / 2);
}

/** 40x24 판정 상자 안에 우주선을 그린다. 엔진 불꽃은 시간에 따라 깜빡인다. */
function drawShip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
) {
  const cx = x + PLAYER_W / 2;
  const flame = 5 + Math.abs(Math.sin(time * 30)) * 5;

  // 엔진 불꽃
  const fire = ctx.createLinearGradient(0, y + PLAYER_H - 4, 0, y + PLAYER_H + flame);
  fire.addColorStop(0, "#fde047");
  fire.addColorStop(1, "rgba(249,115,22,0)");
  ctx.fillStyle = fire;
  ctx.beginPath();
  ctx.moveTo(cx - 5, y + PLAYER_H - 4);
  ctx.lineTo(cx, y + PLAYER_H + flame);
  ctx.lineTo(cx + 5, y + PLAYER_H - 4);
  ctx.fill();

  // 양쪽 날개
  ctx.fillStyle = "#0ea5e9";
  ctx.beginPath();
  ctx.moveTo(cx - 5, y + 8);
  ctx.lineTo(x, y + PLAYER_H);
  ctx.lineTo(x + 4, y + PLAYER_H - 8);
  ctx.lineTo(cx - 5, y + PLAYER_H - 6);
  ctx.closePath();
  ctx.moveTo(cx + 5, y + 8);
  ctx.lineTo(x + PLAYER_W, y + PLAYER_H);
  ctx.lineTo(x + PLAYER_W - 4, y + PLAYER_H - 8);
  ctx.lineTo(cx + 5, y + PLAYER_H - 6);
  ctx.closePath();
  ctx.fill();

  // 동체
  const body = ctx.createLinearGradient(x, 0, x + PLAYER_W, 0);
  body.addColorStop(0, "#bae6fd");
  body.addColorStop(0.5, "#ffffff");
  body.addColorStop(1, "#7dd3fc");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.quadraticCurveTo(cx + 9, y + 10, cx + 8, y + PLAYER_H - 2);
  ctx.lineTo(cx - 8, y + PLAYER_H - 2);
  ctx.quadraticCurveTo(cx - 9, y + 10, cx, y);
  ctx.fill();

  // 조종석
  ctx.fillStyle = "#1e3a8a";
  ctx.beginPath();
  ctx.ellipse(cx, y + 10, 3, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillRect(cx - 1.5, y + 7, 1.5, 3);
}

/** 번쩍이는 중심, 퍼지는 충격 고리, 사방으로 튀는 파편으로 폭발을 그린다. */
function drawExplosion(ctx: CanvasRenderingContext2D, e: Explosion) {
  const p = e.age / EXPLOSION_DURATION; // 0 → 1
  const fade = 1 - p;
  const radius = e.size * (0.3 + p * 0.9);
  ctx.save();

  const glow = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, radius);
  glow.addColorStop(0, `rgba(255,255,255,${0.95 * fade})`);
  glow.addColorStop(0.4, `rgba(253,224,71,${0.8 * fade})`);
  glow.addColorStop(1, "rgba(249,115,22,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(e.x, e.y, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = fade;
  ctx.strokeStyle = e.color;
  ctx.lineWidth = 3 * fade + 1;
  ctx.beginPath();
  ctx.arc(e.x, e.y, radius * 1.1, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = e.color;
  const count = 10;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 2) * 0.3;
    const dist = e.size * (0.2 + p * 1.1) * (i % 3 === 0 ? 1 : 0.7);
    ctx.fillRect(
      e.x + Math.cos(angle) * dist - 2,
      e.y + Math.sin(angle) * dist - 2,
      4 * fade + 1,
      4 * fade + 1,
    );
  }
  ctx.restore();
}

/** 내려오는 파워업. 종류 색의 빛나는 구슬 위에 이름을 적는다. */
function drawItem(ctx: CanvasRenderingContext2D, i: Item, time: number) {
  const spec = POWER_SPECS[i.kind];
  const cx = i.x + ITEM_SIZE / 2;
  const cy = i.y + ITEM_SIZE / 2;
  const pulse = 1 + Math.sin(time * 8) * 0.08;
  ctx.save();
  ctx.shadowColor = spec.color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = spec.color;
  ctx.beginPath();
  ctx.arc(cx, cy, (ITEM_SIZE / 2) * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(spec.label, cx, cy);
  ctx.restore();
}

function draw(ctx: CanvasRenderingContext2D, s: GameState) {
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawShip(ctx, s.playerX, PLAYER_Y, s.elapsed);
  for (const i of s.items) drawItem(ctx, i, s.elapsed);
  ctx.save();
  for (const b of s.bullets) {
    const color = b.style === "normal" ? "#fef08a" : POWER_SPECS[b.style].color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, BULLET_W, BULLET_H, 2);
    ctx.fill();
  }
  ctx.restore();
  for (const o of s.obstacles) drawObstacle(ctx, o);
  for (const e of s.explosions) drawExplosion(ctx, e);
}

export function ShooterGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState>(createState());
  const inputRef = useRef<Input>({ left: false, right: false, fire: false });
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [over, setOver] = useState(false);
  const [power, setPower] = useState<{ kind: ActivePower["kind"]; sec: number } | null>(null);
  const [records, setRecords] = useState<ScoreRecord[]>([]);

  // 저장된 기록은 브라우저에서만 읽을 수 있어서 마운트 후에 불러온다.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecords(parseRecords(localStorage.getItem(SCORE_STORAGE_KEY)));
  }, []);

  const restart = useCallback(() => {
    stateRef.current = createState();
    setScore(0);
    setLives(MAX_LIVES);
    setPower(null);
    setOver(false);
  }, []);

  useEffect(() => {
    const onKey = (down: boolean) => (e: KeyboardEvent) => {
      const k = KEY_MAP[e.key];
      if (!k) return;
      e.preventDefault();
      inputRef.current[k] = down;
    };
    const onDown = onKey(true);
    const onUp = onKey(false);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);

    const ctx = canvasRef.current!.getContext("2d")!;
    let last = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const prev = stateRef.current;
      const next = step(prev, inputRef.current, dt);
      stateRef.current = next;
      if (next.score !== prev.score) setScore(next.score);
      if (next.lives !== prev.lives) setLives(next.lives);
      const sec = next.power ? Math.ceil(next.power.remaining) : 0;
      const prevSec = prev.power ? Math.ceil(prev.power.remaining) : 0;
      if (next.power?.kind !== prev.power?.kind || sec !== prevSec) {
        setPower(next.power ? { kind: next.power.kind, sec } : null);
      }
      if (next.over && !prev.over) {
        setOver(true);
        const updated = addRecord(
          parseRecords(localStorage.getItem(SCORE_STORAGE_KEY)),
          next.score,
          Date.now(),
        );
        localStorage.setItem(SCORE_STORAGE_KEY, JSON.stringify(updated));
        setRecords(updated);
      }
      draw(ctx, next);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-6 md:flex-row md:items-start">
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-6 text-lg font-medium">
        <p aria-live="polite">
          점수: <span data-testid="score">{score}</span>
        </p>
        <p aria-label={`남은 목숨 ${lives}개`} data-testid="lives">
          {Array.from({ length: MAX_LIVES }, (_, i) => (i < lives ? "❤️" : "🖤")).join(" ")}
        </p>
      </div>
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          className="max-h-[70vh] rounded-lg border"
        />
        {over && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-lg bg-black/70 text-white">
            <p className="text-2xl font-semibold">게임 오버</p>
            <p>최종 점수: {score}</p>
            <Button onClick={restart}>다시 시작</Button>
          </div>
        )}
      </div>
      <p
        className="h-6 text-sm font-medium"
        data-testid="power"
        style={{ color: power ? POWER_SPECS[power.kind].color : undefined }}
      >
        {power
          ? `${POWER_SPECS[power.kind].label}: ${POWER_SPECS[power.kind].description} (${power.sec}초)`
          : "기본 총: 총알 1발"}
      </p>
      <p className="text-sm text-muted-foreground">
        ← → 또는 A / D로 이동, 스페이스로 발사
      </p>
    </div>
      <aside
        className="w-72 rounded-lg border p-4"
        aria-label="점수 기록판"
        data-testid="scoreboard"
      >
        <h2 className="mb-3 font-heading text-lg font-semibold">기록판 TOP 10</h2>
        {records.length === 0 ? (
          <p className="text-sm text-muted-foreground">아직 기록이 없습니다.</p>
        ) : (
          <ol className="flex flex-col gap-1.5 text-sm">
            {records.map((r, i) => (
              <li key={`${r.at}-${i}`} className="flex items-baseline gap-2">
                <span className="w-5 text-right text-muted-foreground">
                  {i + 1}
                </span>
                <span className="w-12 text-right font-semibold tabular-nums">
                  {r.score}
                </span>
                <span className="text-muted-foreground tabular-nums">
                  {formatRecordTime(r.at)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </aside>
    </div>
  );
}
