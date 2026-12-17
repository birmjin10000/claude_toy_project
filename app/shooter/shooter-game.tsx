"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  BULLET_H,
  BULLET_W,
  HEIGHT,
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

function draw(ctx: CanvasRenderingContext2D, s: GameState) {
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(s.playerX, PLAYER_Y, PLAYER_W, PLAYER_H);
  ctx.fillStyle = "#facc15";
  for (const b of s.bullets) ctx.fillRect(b.x, b.y, BULLET_W, BULLET_H);
  for (const o of s.obstacles) drawObstacle(ctx, o);
}

export function ShooterGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState>(createState());
  const inputRef = useRef<Input>({ left: false, right: false, fire: false });
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [over, setOver] = useState(false);

  const restart = useCallback(() => {
    stateRef.current = createState();
    setScore(0);
    setLives(MAX_LIVES);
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
      if (next.over && !prev.over) setOver(true);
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
      <p className="text-sm text-muted-foreground">
        ← → 또는 A / D로 이동, 스페이스로 발사
      </p>
    </div>
  );
}
