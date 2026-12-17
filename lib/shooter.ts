export const WIDTH = 400;
export const HEIGHT = 600;
export const PLAYER_W = 40;
export const PLAYER_H = 24;
export const PLAYER_Y = HEIGHT - PLAYER_H - 12;
export const PLAYER_SPEED = 280;
export const BULLET_W = 4;
export const BULLET_H = 12;
export const BULLET_SPEED = 520;
export const FIRE_INTERVAL = 0.25;
export const MAX_LIVES = 3;
export const EXPLOSION_DURATION = 0.6;

export type ObstacleKind = "bug" | "hotfix" | "todo" | "debt";

export type ObstacleSpec = {
  label: string;
  w: number;
  h: number;
  shape: "circle" | "rect" | "hex";
  color: string;
  hp: number; // 부수는 데 필요한 명중 횟수
  score: number;
  speed: number; // 기본 낙하 속도(px/s)
  weight: number; // 등장 가중치
};

export const OBSTACLE_SPECS: Record<ObstacleKind, ObstacleSpec> = {
  bug: {
    label: "버그",
    w: 44,
    h: 32,
    shape: "circle",
    color: "#f87171",
    hp: 1,
    score: 10,
    speed: 90,
    weight: 5,
  },
  hotfix: {
    label: "긴급",
    w: 36,
    h: 28,
    shape: "hex",
    color: "#fb923c",
    hp: 1,
    score: 20,
    speed: 170,
    weight: 3,
  },
  todo: {
    label: "TODO",
    w: 60,
    h: 30,
    shape: "rect",
    color: "#a78bfa",
    hp: 2,
    score: 30,
    speed: 75,
    weight: 3,
  },
  debt: {
    label: "기술 부채",
    w: 92,
    h: 44,
    shape: "rect",
    color: "#94a3b8",
    hp: 4,
    score: 60,
    speed: 45,
    weight: 1,
  },
};

export const OBSTACLE_KINDS = Object.keys(OBSTACLE_SPECS) as ObstacleKind[];

export type Box = { x: number; y: number };
export type Obstacle = Box & { kind: ObstacleKind; hp: number; speed: number };

export type GameState = {
  playerX: number; // 플레이어의 왼쪽 가장자리
  bullets: Box[];
  obstacles: Obstacle[];
  score: number;
  lives: number;
  explosions: Explosion[];
  over: boolean;
  cooldown: number;
  spawnTimer: number;
  elapsed: number;
};

/** 부수지 못한 장애물이 터지는 효과. x, y는 폭발 중심이다. */
export type Explosion = {
  x: number;
  y: number;
  size: number; // 폭발 반경의 기준(장애물 폭)
  color: string;
  age: number; // 초
};

export type Input = { left: boolean; right: boolean; fire: boolean };

export function createState(): GameState {
  return {
    playerX: (WIDTH - PLAYER_W) / 2,
    bullets: [],
    obstacles: [],
    score: 0,
    lives: MAX_LIVES,
    explosions: [],
    over: false,
    cooldown: 0,
    spawnTimer: 0.5,
    elapsed: 0,
  };
}

function overlap(
  a: Box,
  aw: number,
  ah: number,
  b: Box,
  bw: number,
  bh: number,
) {
  return a.x < b.x + bw && a.x + aw > b.x && a.y < b.y + bh && a.y + ah > b.y;
}

/** dt(초)만큼 게임을 진행한 새 상태를 돌려준다. rand는 0~1 난수 함수다. */
export function step(
  prev: GameState,
  input: Input,
  dt: number,
  rand: () => number = Math.random,
): GameState {
  if (prev.over) {
    // 게임 오버 뒤에도 마지막 폭발은 끝까지 보여 준다.
    if (prev.explosions.length === 0) return prev;
    return {
      ...prev,
      explosions: prev.explosions
        .map((e) => ({ ...e, age: e.age + dt }))
        .filter((e) => e.age < EXPLOSION_DURATION),
    };
  }

  const elapsed = prev.elapsed + dt;
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const playerX = Math.min(
    WIDTH - PLAYER_W,
    Math.max(0, prev.playerX + dir * PLAYER_SPEED * dt),
  );

  let cooldown = Math.max(0, prev.cooldown - dt);
  let bullets = prev.bullets
    .map((b) => ({ x: b.x, y: b.y - BULLET_SPEED * dt }))
    .filter((b) => b.y + BULLET_H > 0);
  if (input.fire && cooldown === 0) {
    bullets.push({
      x: playerX + (PLAYER_W - BULLET_W) / 2,
      y: PLAYER_Y - BULLET_H,
    });
    cooldown = FIRE_INTERVAL;
  }

  let obstacles = prev.obstacles.map((o) => ({ ...o, y: o.y + o.speed * dt }));
  let spawnTimer = prev.spawnTimer - dt;
  if (spawnTimer <= 0) {
    const kind = pickKind(rand());
    const spec = OBSTACLE_SPECS[kind];
    obstacles.push({
      x: rand() * (WIDTH - spec.w),
      y: -spec.h,
      kind,
      hp: spec.hp,
      speed: spec.speed * (0.9 + rand() * 0.3) + elapsed * 1.5,
    });
    // 시간이 지날수록 더 자주 나온다.
    spawnTimer = Math.max(0.45, 1.2 - elapsed * 0.01);
  }

  // 총알과 장애물 충돌: 총알은 사라지고, 장애물은 내구도가 줄어 0이 되면 부서진다.
  let score = prev.score;
  const hitBullets = new Set<Box>();
  obstacles = obstacles.flatMap((o) => {
    const spec = OBSTACLE_SPECS[o.kind];
    let hp = o.hp;
    for (const b of bullets) {
      if (hp <= 0) break;
      if (hitBullets.has(b)) continue;
      if (overlap(b, BULLET_W, BULLET_H, o, spec.w, spec.h)) {
        hitBullets.add(b);
        hp -= 1;
      }
    }
    if (hp <= 0) {
      score += spec.score;
      return [];
    }
    return [{ ...o, hp }];
  });
  bullets = bullets.filter((b) => !hitBullets.has(b));

  // 바닥에 닿거나 플레이어와 부딪힌 장애물은 사라지고 목숨이 하나 줄어든다.
  const player = { x: playerX, y: PLAYER_Y };
  let lives = prev.lives;
  const explosions = prev.explosions
    .map((e) => ({ ...e, age: e.age + dt }))
    .filter((e) => e.age < EXPLOSION_DURATION);
  obstacles = obstacles.filter((o) => {
    const spec = OBSTACLE_SPECS[o.kind];
    const crashed =
      o.y + spec.h >= HEIGHT ||
      overlap(player, PLAYER_W, PLAYER_H, o, spec.w, spec.h);
    if (crashed) {
      lives -= 1;
      explosions.push({
        x: o.x + spec.w / 2,
        y: Math.min(o.y + spec.h / 2, HEIGHT - spec.h / 2),
        size: spec.w,
        color: spec.color,
        age: 0,
      });
    }
    return !crashed;
  });

  return {
    playerX,
    bullets,
    obstacles,
    score,
    lives: Math.max(0, lives),
    explosions,
    over: lives <= 0,
    cooldown,
    spawnTimer,
    elapsed,
  };
}

function pickKind(r: number): ObstacleKind {
  const total = OBSTACLE_KINDS.reduce(
    (sum, k) => sum + OBSTACLE_SPECS[k].weight,
    0,
  );
  let acc = r * total;
  for (const k of OBSTACLE_KINDS) {
    acc -= OBSTACLE_SPECS[k].weight;
    if (acc < 0) return k;
  }
  return OBSTACLE_KINDS[OBSTACLE_KINDS.length - 1];
}
