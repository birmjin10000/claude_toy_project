import {
  BANNER_DURATION,
  BULLET_H,
  BULLET_W,
  EXPLOSION_DURATION,
  HEIGHT,
  ITEM_SIZE,
  OBSTACLE_SPECS,
  PLAYER_H,
  PLAYER_W,
  PLAYER_Y,
  POPUP_DURATION,
  POWER_SPECS,
  SHAKE_DURATION,
  SPARK_DURATION,
  WIDTH,
  type Explosion,
  type GameState,
  type Item,
  type Obstacle,
  type Popup,
  type Spark,
} from "@/lib/shooter";

// 배경 별. 위치는 고정 난수열로 만들어 항상 같은 하늘이 나온다.
const STARS = (() => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: 70 }, () => {
    const layer = Math.floor(rnd() * 3);
    return { x: rnd() * WIDTH, y: rnd() * HEIGHT, layer, speed: 12 + layer * 22, size: 0.8 + layer * 0.6 };
  });
})();

function drawBackground(ctx: CanvasRenderingContext2D, clock: number) {
  const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  bg.addColorStop(0, "#020617");
  bg.addColorStop(1, "#1e1b4b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  for (const s of STARS) {
    const y = (s.y + clock * s.speed) % HEIGHT;
    ctx.fillStyle = `rgba(255,255,255,${0.35 + s.layer * 0.25})`;
    ctx.fillRect(s.x, y, s.size, s.size);
  }
}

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
  if (o.maxHp > 1) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(x, y + h + 2, w, 4);
    ctx.fillStyle = o.kind === "boss" ? "#fb7185" : "#4ade80";
    ctx.fillRect(x, y + h + 2, (w * o.hp) / o.maxHp, 4);
  }
  ctx.fillStyle = o.kind === "boss" ? "#ffffff" : "#0f172a";
  ctx.font = `bold ${o.kind === "boss" ? 16 : 13}px sans-serif`;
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

/** 내려오는 아이템. 파워업은 종류 색 구슬에 이름을, 하트는 붉은 구슬에 하트를 그린다. */
function drawItem(ctx: CanvasRenderingContext2D, i: Item, time: number) {
  const color = i.kind === "heart" ? "#fb7185" : POWER_SPECS[i.kind].color;
  const label = i.kind === "heart" ? "♥" : POWER_SPECS[i.kind].label;
  const cx = i.x + ITEM_SIZE / 2;
  const cy = i.y + ITEM_SIZE / 2;
  const pulse = 1 + Math.sin(time * 8) * 0.08;
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, (ITEM_SIZE / 2) * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = i.kind === "heart" ? "#ffffff" : "#0f172a";
  ctx.font = `bold ${i.kind === "heart" ? 16 : 12}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, cx, cy);
  ctx.restore();
}

/** 총알로 부순 장애물이 사방으로 흩어지는 파편. */
function drawSpark(ctx: CanvasRenderingContext2D, sp: Spark) {
  const p = sp.age / SPARK_DURATION;
  ctx.save();
  ctx.globalAlpha = 1 - p;
  ctx.fillStyle = sp.color;
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4;
    const d = sp.size * (0.15 + p * 0.8);
    ctx.fillRect(sp.x + Math.cos(a) * d - 1.5, sp.y + Math.sin(a) * d - 1.5, 3, 3);
  }
  ctx.restore();
}

function drawPopup(ctx: CanvasRenderingContext2D, pop: Popup) {
  const p = pop.age / POPUP_DURATION;
  ctx.save();
  ctx.globalAlpha = 1 - p * p;
  ctx.fillStyle = pop.color;
  ctx.strokeStyle = "rgba(0,0,0,0.6)";
  ctx.lineWidth = 3;
  ctx.font = "bold 15px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const y = pop.y - p * 30;
  ctx.strokeText(pop.text, pop.x, y);
  ctx.fillText(pop.text, pop.x, y);
  ctx.restore();
}

function drawBanner(ctx: CanvasRenderingContext2D, s: GameState) {
  if (!s.banner) return;
  const t = s.banner.age / BANNER_DURATION;
  const alpha = t < 0.15 ? t / 0.15 : t > 0.75 ? (1 - t) / 0.25 : 1;
  const warn = s.banner.text === "경고!";
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = warn ? "#e11d48" : "#38bdf8";
  ctx.shadowBlur = 20;
  ctx.fillStyle = warn ? "#fecdd3" : "#e0f2fe";
  ctx.font = "bold 44px sans-serif";
  ctx.fillText(s.banner.text, WIDTH / 2, HEIGHT / 2 - 20);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ffffff";
  ctx.font = "16px sans-serif";
  ctx.fillText(s.banner.sub, WIDTH / 2, HEIGHT / 2 + 18);
  ctx.restore();
}

/** clock은 배경 별이 흐르는 실제 시간(초)이다. 일시정지 중에도 멈추지 않게 따로 받는다. */
export function draw(ctx: CanvasRenderingContext2D, s: GameState, clock: number) {
  ctx.save();
  if (s.shake > 0) {
    const m = (s.shake / SHAKE_DURATION) * 7;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }
  drawBackground(ctx, clock);
  for (const i of s.items) drawItem(ctx, i, clock);
  // 무적 시간에는 우주선이 깜빡인다.
  if (s.invuln <= 0 || Math.floor(clock * 12) % 2 === 0) {
    drawShip(ctx, s.playerX, PLAYER_Y, clock);
  }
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
  for (const sp of s.sparks) drawSpark(ctx, sp);
  for (const e of s.explosions) drawExplosion(ctx, e);
  for (const pop of s.popups) drawPopup(ctx, pop);
  ctx.restore();
  drawBanner(ctx, s);
}
