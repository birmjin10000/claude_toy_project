"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  BULLET_H,
  BULLET_W,
  HEIGHT,
  OBSTACLE_SIZE,
  PLAYER_H,
  PLAYER_W,
  PLAYER_Y,
  WIDTH,
  createState,
  step,
  type GameState,
  type Input,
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

function draw(ctx: CanvasRenderingContext2D, s: GameState) {
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(s.playerX, PLAYER_Y, PLAYER_W, PLAYER_H);
  ctx.fillStyle = "#facc15";
  for (const b of s.bullets) ctx.fillRect(b.x, b.y, BULLET_W, BULLET_H);
  ctx.fillStyle = "#f87171";
  for (const o of s.obstacles)
    ctx.fillRect(o.x, o.y, OBSTACLE_SIZE, OBSTACLE_SIZE);
}

export function ShooterGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState>(createState());
  const inputRef = useRef<Input>({ left: false, right: false, fire: false });
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);

  const restart = useCallback(() => {
    stateRef.current = createState();
    setScore(0);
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
      <p className="text-lg font-medium" aria-live="polite">
        점수: <span data-testid="score">{score}</span>
      </p>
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
