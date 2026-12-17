import type { GameEvent } from "@/lib/shooter";

type Tone = {
  freq: number;
  to?: number; // 끝 주파수(소리가 미끄러진다)
  dur: number;
  type?: OscillatorType;
  vol?: number;
  delay?: number;
};

const TONES: Record<GameEvent, Tone[]> = {
  shoot: [{ freq: 880, to: 440, dur: 0.07, type: "square", vol: 0.025 }],
  hit: [{ freq: 220, to: 160, dur: 0.05, type: "triangle", vol: 0.05 }],
  destroy: [
    { freq: 520, to: 140, dur: 0.16, type: "sawtooth", vol: 0.07 },
    { freq: 980, dur: 0.05, type: "square", vol: 0.04 },
  ],
  crash: [{ freq: 160, to: 40, dur: 0.4, type: "sawtooth", vol: 0.14 }],
  power: [
    { freq: 520, dur: 0.08, type: "square", vol: 0.06 },
    { freq: 780, dur: 0.08, type: "square", vol: 0.06, delay: 0.08 },
    { freq: 1040, dur: 0.14, type: "square", vol: 0.06, delay: 0.16 },
  ],
  heart: [
    { freq: 660, dur: 0.1, type: "sine", vol: 0.1 },
    { freq: 990, dur: 0.2, type: "sine", vol: 0.1, delay: 0.1 },
  ],
  levelup: [
    { freq: 440, dur: 0.1, type: "triangle", vol: 0.09 },
    { freq: 554, dur: 0.1, type: "triangle", vol: 0.09, delay: 0.1 },
    { freq: 659, dur: 0.1, type: "triangle", vol: 0.09, delay: 0.2 },
    { freq: 880, dur: 0.25, type: "triangle", vol: 0.09, delay: 0.3 },
  ],
  boss: [
    { freq: 110, dur: 0.35, type: "sawtooth", vol: 0.12 },
    { freq: 98, dur: 0.35, type: "sawtooth", vol: 0.12, delay: 0.4 },
    { freq: 110, dur: 0.5, type: "sawtooth", vol: 0.12, delay: 0.8 },
  ],
  over: [
    { freq: 392, dur: 0.2, type: "triangle", vol: 0.1 },
    { freq: 330, dur: 0.2, type: "triangle", vol: 0.1, delay: 0.2 },
    { freq: 262, dur: 0.5, type: "triangle", vol: 0.1, delay: 0.4 },
  ],
};

/** WebAudio로 효과음을 낸다. 브라우저 정책상 첫 키 입력 뒤에야 소리가 난다. */
export function createSound() {
  let ctx: AudioContext | null = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  }

  return {
    play(event: GameEvent) {
      if (muted) return;
      const audio = ensure();
      if (!audio) return;
      for (const t of TONES[event]) {
        const start = audio.currentTime + (t.delay ?? 0);
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = t.type ?? "square";
        osc.frequency.setValueAtTime(t.freq, start);
        if (t.to) osc.frequency.exponentialRampToValueAtTime(t.to, start + t.dur);
        gain.gain.setValueAtTime(t.vol ?? 0.05, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + t.dur);
        osc.connect(gain).connect(audio.destination);
        osc.start(start);
        osc.stop(start + t.dur + 0.02);
      }
    },
    setMuted(value: boolean) {
      muted = value;
    },
    unlock() {
      ensure();
    },
  };
}
