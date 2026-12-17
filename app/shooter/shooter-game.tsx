"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  MAX_LIVES,
  POWER_SPECS,
  HEIGHT,
  WIDTH,
  comboMultiplier,
  createState,
  step,
  type GameState,
  type Input,
  type PowerKind,
} from "@/lib/shooter";
import {
  SCORE_STORAGE_KEY,
  addRecord,
  formatRecordTime,
  parseRecords,
  type ScoreRecord,
} from "@/lib/shooter-scores";
import { draw } from "./draw";
import { createSound } from "./sound";

type Phase = "ready" | "playing" | "paused" | "over";

const KEY_MAP: Record<string, keyof Input> = {
  ArrowLeft: "left",
  a: "left",
  A: "left",
  ArrowRight: "right",
  d: "right",
  D: "right",
  " ": "fire",
};

type Hud = {
  score: number;
  lives: number;
  level: number;
  combo: number;
  power: { kind: PowerKind; sec: number } | null;
};

const INITIAL_HUD: Hud = { score: 0, lives: MAX_LIVES, level: 1, combo: 0, power: null };

function hudOf(s: GameState): Hud {
  return {
    score: s.score,
    lives: s.lives,
    level: s.level,
    combo: s.combo,
    power: s.power ? { kind: s.power.kind, sec: Math.ceil(s.power.remaining) } : null,
  };
}

function sameHud(a: Hud, b: Hud) {
  return (
    a.score === b.score &&
    a.lives === b.lives &&
    a.level === b.level &&
    a.combo === b.combo &&
    a.power?.kind === b.power?.kind &&
    a.power?.sec === b.power?.sec
  );
}

export function ShooterGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState>(createState());
  const inputRef = useRef<Input>({ left: false, right: false, fire: false });
  const phaseRef = useRef<Phase>("ready");
  const hudRef = useRef<Hud>(INITIAL_HUD);
  const soundRef = useRef<ReturnType<typeof createSound> | null>(null);
  const [phase, setPhaseState] = useState<Phase>("ready");
  const [hud, setHud] = useState<Hud>(INITIAL_HUD);
  const [muted, setMutedState] = useState(false);
  const [records, setRecords] = useState<ScoreRecord[]>([]);

  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  // 저장된 기록은 브라우저에서만 읽을 수 있어서 마운트 후에 불러온다.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecords(parseRecords(localStorage.getItem(SCORE_STORAGE_KEY)));
  }, []);

  const start = useCallback(() => {
    stateRef.current = createState();
    hudRef.current = INITIAL_HUD;
    setHud(INITIAL_HUD);
    soundRef.current?.unlock();
    setPhase("playing");
  }, [setPhase]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === "playing") setPhase("paused");
    else if (phaseRef.current === "paused") setPhase("playing");
  }, [setPhase]);

  const toggleMute = useCallback(() => {
    setMutedState((m) => {
      soundRef.current?.setMuted(!m);
      return !m;
    });
  }, []);

  useEffect(() => {
    soundRef.current = createSound();

    const onDown = (e: KeyboardEvent) => {
      if (e.key === "p" || e.key === "P" || e.key === "Escape") {
        if (!e.repeat) togglePause();
        return;
      }
      if (e.key === "m" || e.key === "M") {
        if (!e.repeat) toggleMute();
        return;
      }
      const k = KEY_MAP[e.key];
      const isStart = e.key === " " || e.key === "Enter";
      if (!k && !(isStart && phaseRef.current !== "playing")) return;
      e.preventDefault();
      if (isStart && !e.repeat) {
        if (phaseRef.current === "ready" || phaseRef.current === "over") start();
        else if (phaseRef.current === "paused") togglePause();
      }
      if (k) inputRef.current[k] = true;
    };
    const onUp = (e: KeyboardEvent) => {
      const k = KEY_MAP[e.key];
      if (!k) return;
      e.preventDefault();
      inputRef.current[k] = false;
    };
    // 창을 벗어나면 자동으로 일시정지한다.
    const onBlur = () => {
      inputRef.current = { left: false, right: false, fire: false };
      if (phaseRef.current === "playing") setPhase("paused");
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);

    const ctx = canvasRef.current!.getContext("2d")!;
    let last = performance.now();
    let clock = 0;
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt;
      if (phaseRef.current === "playing") {
        const prev = stateRef.current;
        const next = step(prev, inputRef.current, dt);
        stateRef.current = next;
        for (const e of next.events) soundRef.current?.play(e);
        const nextHud = hudOf(next);
        if (!sameHud(nextHud, hudRef.current)) {
          hudRef.current = nextHud;
          setHud(nextHud);
        }
        if (next.over && !prev.over) {
          setPhase("over");
          const updated = addRecord(
            parseRecords(localStorage.getItem(SCORE_STORAGE_KEY)),
            next.score,
            Date.now(),
          );
          localStorage.setItem(SCORE_STORAGE_KEY, JSON.stringify(updated));
          setRecords(updated);
        }
      } else if (phaseRef.current === "over") {
        // 게임 오버 뒤에도 마지막 효과가 끝까지 재생되게 상태를 계속 진행한다.
        stateRef.current = step(stateRef.current, inputRef.current, dt);
      }
      draw(ctx, stateRef.current, clock);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [start, togglePause, toggleMute, setPhase]);

  const { power } = hud;
  const mult = comboMultiplier(hud.combo);

  return (
    <div className="flex flex-col items-center gap-6 md:flex-row md:items-start">
      <div className="flex flex-col items-center gap-3">
        <div className="flex items-center gap-5 text-lg font-medium">
          <p aria-live="polite">
            점수: <span data-testid="score">{hud.score}</span>
          </p>
          <p>
            레벨 <span data-testid="level">{hud.level}</span>
          </p>
          <p aria-label={`남은 목숨 ${hud.lives}개`} data-testid="lives">
            {Array.from({ length: MAX_LIVES }, (_, i) => (i < hud.lives ? "❤️" : "🖤")).join(" ")}
          </p>
        </div>
        <div className="relative">
          <canvas
            ref={canvasRef}
            width={WIDTH}
            height={HEIGHT}
            className="max-h-[70vh] rounded-lg border"
          />
          {hud.combo >= 2 && phase === "playing" && (
            <p
              className="pointer-events-none absolute top-2 right-3 text-right font-bold text-yellow-300 drop-shadow"
              data-testid="combo"
            >
              {hud.combo} 콤보
              {mult > 1 && <span className="ml-1 text-orange-300">×{mult}</span>}
            </p>
          )}
          {phase === "ready" && (
            <Overlay>
              <p className="text-3xl font-bold">버그 버스터</p>
              <p className="text-center text-sm leading-relaxed text-white/80">
                배포 전에 버그, TODO, 기술 부채를 쏴서 부수세요.
                <br />
                연속으로 부술수록 점수 배율이 올라가고,
                <br />
                레벨 3마다 레거시 시스템이 내려옵니다.
              </p>
              <Button onClick={start}>시작하기 (스페이스)</Button>
            </Overlay>
          )}
          {phase === "paused" && (
            <Overlay>
              <p className="text-2xl font-semibold">일시정지</p>
              <Button onClick={togglePause}>계속하기 (P)</Button>
            </Overlay>
          )}
          {phase === "over" && (
            <Overlay>
              <p className="text-2xl font-semibold">게임 오버</p>
              <p>
                최종 점수: {hud.score} (레벨 {hud.level})
              </p>
              <Button onClick={start}>다시 시작 (스페이스)</Button>
            </Overlay>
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
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <p>← → 또는 A / D 이동, 스페이스 발사, P 일시정지</p>
          <button
            type="button"
            onClick={toggleMute}
            className="rounded border px-2 py-0.5 hover:bg-muted"
            data-testid="mute"
          >
            소리 {muted ? "꺼짐" : "켜짐"} (M)
          </button>
        </div>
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
                <span className="w-5 text-right text-muted-foreground">{i + 1}</span>
                <span className="w-12 text-right font-semibold tabular-nums">{r.score}</span>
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

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-lg bg-black/70 px-6 text-white">
      {children}
    </div>
  );
}
