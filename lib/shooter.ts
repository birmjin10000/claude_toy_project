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
export const ITEM_EVERY = 25; // 장애물이 이만큼 나올 때마다 파워업 하나가 같이 내려온다.
export const POWER_DURATION = 10; // 초
export const ITEM_SIZE = 30;
export const ITEM_SPEED = 100;
// 파워업 중에는 장애물이 더 빠르고 더 자주 나온다.
export const POWERED_SPEED_FACTOR = 1.3;
export const POWERED_SPAWN_FACTOR = 0.7;
// 파워업 중에는 이 개수마다 하나씩 좌우로 흔들리며 내려오는 장애물이 나온다.
export const SWAY_EVERY = 5;
export const SWAY_AMPLITUDE = 60; // px
export const SWAY_SPEED = 3; // rad/s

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

export type PowerKind = "triple" | "rapid" | "pierce";

export type PowerSpec = {
  label: string;
  description: string;
  color: string;
  fireInterval: number;
  spread: number[]; // 발사할 총알의 가로 속도(px/s). 개수가 곧 발수다.
  pierce: boolean;
};

export const POWER_SPECS: Record<PowerKind, PowerSpec> = {
  triple: {
    label: "3발",
    description: "총알 3발 부채꼴",
    color: "#34d399",
    fireInterval: FIRE_INTERVAL,
    spread: [-150, 0, 150],
    pierce: false,
  },
  rapid: {
    label: "연사",
    description: "연사 속도 2.5배",
    color: "#f472b6",
    fireInterval: 0.1,
    spread: [0],
    pierce: false,
  },
  pierce: {
    label: "관통",
    description: "장애물을 뚫는 총알",
    color: "#60a5fa",
    fireInterval: FIRE_INTERVAL,
    spread: [0],
    pierce: true,
  },
};

export const POWER_KINDS = Object.keys(POWER_SPECS) as PowerKind[];
const DEFAULT_GUN: PowerSpec = {
  label: "기본",
  description: "총알 1발",
  color: "#fef08a",
  fireInterval: FIRE_INTERVAL,
  spread: [0],
  pierce: false,
};

export type Box = { x: number; y: number };
export type Obstacle = Box & {
  id: number;
  kind: ObstacleKind;
  hp: number;
  speed: number;
  baseX: number; // 흔들리는 장애물의 중심선(직선 장애물은 x와 같다)
  sway: number; // 좌우 흔들림 폭(px). 0이면 직선으로 내려온다.
  age: number; // 나온 지 지난 시간(초)
};
export type Bullet = Box & {
  vx: number;
  style: PowerKind | "normal";
  pierce: boolean;
  hitIds: number[]; // 관통탄이 이미 맞힌 장애물
};
export type Item = Box & { kind: PowerKind };
export type ActivePower = { kind: PowerKind; remaining: number };

export type GameState = {
  playerX: number; // 플레이어의 왼쪽 가장자리
  bullets: Bullet[];
  obstacles: Obstacle[];
  items: Item[];
  power: ActivePower | null;
  score: number;
  lives: number;
  explosions: Explosion[];
  over: boolean;
  cooldown: number;
  spawnTimer: number;
  elapsed: number;
  nextId: number;
  sinceItem: number; // 마지막 파워업 이후 나온 장애물 수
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
    items: [],
    power: null,
    score: 0,
    lives: MAX_LIVES,
    explosions: [],
    over: false,
    cooldown: 0,
    spawnTimer: 0.5,
    elapsed: 0,
    nextId: 1,
    sinceItem: 0,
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

  // 파워업은 유효기간(POWER_DURATION)이 지나면 끝나고 기본 총으로 돌아간다.
  let power: ActivePower | null = prev.power
    ? { ...prev.power, remaining: prev.power.remaining - dt }
    : null;
  if (power && power.remaining <= 0) power = null;
  const powered = power !== null;

  const gun = power ? POWER_SPECS[power.kind] : DEFAULT_GUN;
  let cooldown = Math.max(0, prev.cooldown - dt);
  let bullets: Bullet[] = prev.bullets
    .map((b) => ({ ...b, x: b.x + b.vx * dt, y: b.y - BULLET_SPEED * dt }))
    .filter((b) => b.y + BULLET_H > 0 && b.x + BULLET_W > 0 && b.x < WIDTH);
  if (input.fire && cooldown === 0) {
    for (const vx of gun.spread) {
      bullets.push({
        x: playerX + (PLAYER_W - BULLET_W) / 2,
        y: PLAYER_Y - BULLET_H,
        vx,
        style: power ? power.kind : "normal",
        pierce: gun.pierce,
        hitIds: [],
      });
    }
    cooldown = gun.fireInterval;
  }

  const speedFactor = powered ? POWERED_SPEED_FACTOR : 1;
  let obstacles = prev.obstacles.map((o) => {
    const age = o.age + dt;
    const w = OBSTACLE_SPECS[o.kind].w;
    const x =
      o.sway > 0
        ? Math.min(
            WIDTH - w,
            Math.max(0, o.baseX + Math.sin(age * SWAY_SPEED) * o.sway),
          )
        : o.x;
    return { ...o, x, age, y: o.y + o.speed * dt };
  });
  let items = prev.items
    .map((i) => ({ ...i, y: i.y + ITEM_SPEED * dt }))
    .filter((i) => i.y < HEIGHT);
  let nextId = prev.nextId;
  let sinceItem = prev.sinceItem;
  let spawnTimer = prev.spawnTimer - dt;
  if (spawnTimer <= 0) {
    const kind = pickKind(rand());
    const spec = OBSTACLE_SPECS[kind];
    const x = rand() * (WIDTH - spec.w);
    const id = nextId++;
    obstacles.push({
      id,
      x,
      baseX: x,
      sway: powered && id % SWAY_EVERY === 0 ? SWAY_AMPLITUDE : 0,
      age: 0,
      y: -spec.h,
      kind,
      hp: spec.hp,
      speed:
        (spec.speed * (0.9 + rand() * 0.3) + elapsed * 1.5) * speedFactor,
    });
    // 시간이 지날수록 더 자주 나온다.
    spawnTimer =
      Math.max(0.45, 1.2 - elapsed * 0.01) *
      (powered ? POWERED_SPAWN_FACTOR : 1);

    sinceItem += 1;
    if (sinceItem >= ITEM_EVERY) {
      sinceItem = 0;
      items.push({
        x: rand() * (WIDTH - ITEM_SIZE),
        y: -ITEM_SIZE,
        kind: POWER_KINDS[Math.floor(rand() * POWER_KINDS.length)],
      });
    }
  }

  // 총알과 장애물 충돌. 일반탄은 사라지고, 관통탄은 장애물마다 한 번씩 맞히며 계속 날아간다.
  let score = prev.score;
  const consumed = new Set<Bullet>();
  obstacles = obstacles.flatMap((o) => {
    const spec = OBSTACLE_SPECS[o.kind];
    let hp = o.hp;
    for (const b of bullets) {
      if (hp <= 0) break;
      if (consumed.has(b) || b.hitIds.includes(o.id)) continue;
      if (overlap(b, BULLET_W, BULLET_H, o, spec.w, spec.h)) {
        hp -= 1;
        if (b.pierce) b.hitIds = [...b.hitIds, o.id];
        else consumed.add(b);
      }
    }
    if (hp <= 0) {
      score += spec.score;
      return [];
    }
    return [{ ...o, hp }];
  });
  bullets = bullets.filter((b) => !consumed.has(b));

  // 플레이어가 파워업을 먹으면 새 총으로 바뀌고 유효기간이 다시 시작된다.
  items = items.filter((i) => {
    const taken = overlap(
      { x: playerX, y: PLAYER_Y },
      PLAYER_W,
      PLAYER_H,
      i,
      ITEM_SIZE,
      ITEM_SIZE,
    );
    if (taken) power = { kind: i.kind, remaining: POWER_DURATION };
    return !taken;
  });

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
    items,
    power,
    score,
    lives: Math.max(0, lives),
    explosions,
    over: lives <= 0,
    cooldown,
    spawnTimer,
    elapsed,
    nextId,
    sinceItem,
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
