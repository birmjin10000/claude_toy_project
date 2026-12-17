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
export const SPARK_DURATION = 0.4;
export const POPUP_DURATION = 0.9;
export const ITEM_EVERY = 25; // 장애물이 이만큼 나올 때마다 파워업 하나가 같이 내려온다.
export const HEART_EVERY = 30; // 목숨이 모자랄 때, 장애물이 이만큼 나오면 하트가 같이 내려온다.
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
// 레벨, 콤보, 무적, 보스
export const KILLS_PER_LEVEL = 10;
export const BOSS_EVERY_LEVELS = 3;
export const COMBO_STEP = 5; // 연속으로 이만큼 부술 때마다 배율이 1 오른다.
export const MAX_MULTIPLIER = 5;
export const INVULN_DURATION = 1.5; // 부딪힌 뒤 잠깐 안전한 시간(초)
export const SHAKE_DURATION = 0.4;
export const BANNER_DURATION = 2.2;

export type ObstacleKind = "bug" | "hotfix" | "todo" | "debt" | "boss";

export type ObstacleSpec = {
  label: string;
  w: number;
  h: number;
  shape: "circle" | "rect" | "hex";
  color: string;
  hp: number; // 부수는 데 필요한 명중 횟수
  score: number;
  speed: number; // 기본 낙하 속도(px/s)
  weight: number; // 등장 가중치(0이면 무작위로는 나오지 않는다)
  damage: number; // 부수지 못하고 놓쳤을 때 줄어드는 목숨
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
    damage: 1,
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
    damage: 1,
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
    damage: 1,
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
    damage: 1,
  },
  boss: {
    label: "레거시 시스템",
    w: 170,
    h: 64,
    shape: "rect",
    color: "#e11d48",
    hp: 20, // 실제 체력은 레벨에 따라 달라진다. bossHp 참고
    score: 500,
    speed: 26,
    weight: 0,
    damage: 2,
  },
};

export const OBSTACLE_KINDS = Object.keys(OBSTACLE_SPECS) as ObstacleKind[];
const RANDOM_KINDS = OBSTACLE_KINDS.filter((k) => OBSTACLE_SPECS[k].weight > 0);

export function bossHp(level: number) {
  return 15 + level * 3;
}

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
  maxHp: number;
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
export type ItemKind = PowerKind | "heart";
export type Item = Box & { kind: ItemKind };
export type ActivePower = { kind: PowerKind; remaining: number };

/** 부수지 못한 장애물이 터지는 효과. x, y는 폭발 중심이다. */
export type Explosion = {
  x: number;
  y: number;
  size: number; // 폭발 반경의 기준(장애물 폭)
  color: string;
  age: number; // 초
};
/** 총알로 부순 장애물이 흩어지는 파편 효과. */
export type Spark = { x: number; y: number; color: string; size: number; age: number };
/** 점수를 올릴 때 떠오르는 글자. */
export type Popup = { x: number; y: number; text: string; color: string; age: number };
export type Banner = { text: string; sub: string; age: number };

/** 한 번의 step에서 일어난 일. 화면 바깥(소리 등)이 반응할 수 있게 알려 준다. */
export type GameEvent =
  | "shoot"
  | "hit"
  | "destroy"
  | "crash"
  | "power"
  | "heart"
  | "levelup"
  | "boss"
  | "over";

export type GameState = {
  playerX: number; // 플레이어의 왼쪽 가장자리
  bullets: Bullet[];
  obstacles: Obstacle[];
  items: Item[];
  power: ActivePower | null;
  score: number;
  lives: number;
  explosions: Explosion[];
  sparks: Spark[];
  popups: Popup[];
  banner: Banner | null;
  events: GameEvent[];
  over: boolean;
  cooldown: number;
  spawnTimer: number;
  elapsed: number;
  nextId: number;
  sinceItem: number; // 마지막 파워업 이후 나온 장애물 수
  sinceHeart: number; // 마지막 하트 이후 나온 장애물 수
  kills: number; // 부순 장애물 수
  level: number;
  combo: number; // 목숨을 잃지 않고 연속으로 부순 수
  invuln: number; // 남은 무적 시간(초)
  shake: number; // 남은 화면 흔들림 시간(초)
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
    sparks: [],
    popups: [],
    banner: null,
    events: [],
    over: false,
    cooldown: 0,
    spawnTimer: 0.5,
    elapsed: 0,
    nextId: 1,
    sinceItem: 0,
    sinceHeart: 0,
    kills: 0,
    level: 1,
    combo: 0,
    invuln: 0,
    shake: 0,
  };
}

/** 콤보 수에 따른 점수 배율. 5연속마다 1씩 올라 최대 5배다. */
export function comboMultiplier(combo: number) {
  return Math.min(MAX_MULTIPLIER, 1 + Math.floor(combo / COMBO_STEP));
}

export function levelFor(kills: number) {
  return 1 + Math.floor(kills / KILLS_PER_LEVEL);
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

function age<T extends { age: number }>(list: T[], dt: number, max: number) {
  return list.map((e) => ({ ...e, age: e.age + dt })).filter((e) => e.age < max);
}

/** dt(초)만큼 게임을 진행한 새 상태를 돌려준다. rand는 0~1 난수 함수다. */
export function step(
  prev: GameState,
  input: Input,
  dt: number,
  rand: () => number = Math.random,
): GameState {
  if (prev.over) {
    // 게임 오버 뒤에도 마지막 효과는 끝까지 보여 준다.
    return {
      ...prev,
      events: [],
      explosions: age(prev.explosions, dt, EXPLOSION_DURATION),
      sparks: age(prev.sparks, dt, SPARK_DURATION),
      popups: age(prev.popups, dt, POPUP_DURATION),
      shake: Math.max(0, prev.shake - dt),
    };
  }

  const events: GameEvent[] = [];
  const elapsed = prev.elapsed + dt;
  const level = prev.level;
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
    events.push("shoot");
  }

  // 레벨이 오를수록 장애물이 빨라지고 더 자주 나온다. 파워업 중에는 한 단계 더 어려워진다.
  const speedFactor = (1 + 0.07 * (level - 1)) * (powered ? POWERED_SPEED_FACTOR : 1);
  let obstacles = prev.obstacles.map((o) => {
    const t = o.age + dt;
    const w = OBSTACLE_SPECS[o.kind].w;
    const x =
      o.sway > 0
        ? Math.min(
            WIDTH - w,
            Math.max(0, o.baseX + Math.sin(t * SWAY_SPEED) * o.sway),
          )
        : o.x;
    return { ...o, x, age: t, y: o.y + o.speed * dt };
  });
  let items = prev.items
    .map((i) => ({ ...i, y: i.y + ITEM_SPEED * dt }))
    .filter((i) => i.y < HEIGHT);
  let nextId = prev.nextId;
  let sinceItem = prev.sinceItem;
  let sinceHeart = prev.sinceHeart;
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
      maxHp: spec.hp,
      speed: spec.speed * (0.9 + rand() * 0.3) * speedFactor,
    });
    spawnTimer =
      Math.max(0.4, 1.2 - 0.06 * (level - 1)) *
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
    sinceHeart += 1;
    if (sinceHeart >= HEART_EVERY && prev.lives < MAX_LIVES) {
      sinceHeart = 0;
      items.push({ x: rand() * (WIDTH - ITEM_SIZE), y: -ITEM_SIZE, kind: "heart" });
    }
  }

  // 총알과 장애물 충돌. 일반탄은 사라지고, 관통탄은 장애물마다 한 번씩 맞히며 계속 날아간다.
  let score = prev.score;
  let kills = prev.kills;
  let combo = prev.combo;
  const sparks = age(prev.sparks, dt, SPARK_DURATION);
  const popups = age(prev.popups, dt, POPUP_DURATION);
  const consumed = new Set<Bullet>();
  obstacles = obstacles.flatMap((o) => {
    const spec = OBSTACLE_SPECS[o.kind];
    let hp = o.hp;
    for (const b of bullets) {
      if (hp <= 0) break;
      if (consumed.has(b) || b.hitIds.includes(o.id)) continue;
      if (overlap(b, BULLET_W, BULLET_H, o, spec.w, spec.h)) {
        hp -= 1;
        events.push("hit");
        sparks.push({ x: b.x + BULLET_W / 2, y: o.y + spec.h, color: spec.color, size: 10, age: 0 });
        if (b.pierce) b.hitIds = [...b.hitIds, o.id];
        else consumed.add(b);
      }
    }
    if (hp > 0) return [{ ...o, hp }];

    const mult = comboMultiplier(combo);
    const gained = spec.score * mult;
    score += gained;
    kills += 1;
    combo += 1;
    events.push("destroy");
    sparks.push({
      x: o.x + spec.w / 2,
      y: o.y + spec.h / 2,
      color: spec.color,
      size: spec.w * 0.8,
      age: 0,
    });
    popups.push({
      x: o.x + spec.w / 2,
      y: o.y,
      text: mult > 1 ? `+${gained} ×${mult}` : `+${gained}`,
      color: mult > 1 ? "#fde047" : "#ffffff",
      age: 0,
    });
    // 보스를 부수면 하트 하나를 떨어뜨린다.
    if (o.kind === "boss") {
      items.push({ x: o.x + spec.w / 2 - ITEM_SIZE / 2, y: o.y, kind: "heart" });
    }
    return [];
  });
  bullets = bullets.filter((b) => !consumed.has(b));

  // 레벨업: 부순 수가 쌓이면 레벨이 오르고, BOSS_EVERY_LEVELS마다 보스가 나온다.
  const newLevel = levelFor(kills);
  let banner = prev.banner ? { ...prev.banner, age: prev.banner.age + dt } : null;
  if (banner && banner.age >= BANNER_DURATION) banner = null;
  if (newLevel > level) {
    events.push("levelup");
    banner = { text: `LEVEL ${newLevel}`, sub: "장애물이 더 빨라집니다", age: 0 };
    if (newLevel % BOSS_EVERY_LEVELS === 0) {
      const spec = OBSTACLE_SPECS.boss;
      const hp = bossHp(newLevel);
      const bx = (WIDTH - spec.w) / 2;
      obstacles.push({
        id: nextId++,
        kind: "boss",
        x: bx,
        baseX: bx,
        sway: 0,
        age: 0,
        y: -spec.h,
        hp,
        maxHp: hp,
        speed: spec.speed,
      });
      events.push("boss");
      banner = { text: "경고!", sub: "레거시 시스템이 내려옵니다", age: 0 };
    }
  }

  let lives = prev.lives;
  // 플레이어가 아이템을 먹는다. 파워업은 새 총으로 바뀌고 유효기간이 다시 시작되며, 하트는 목숨을 채운다.
  items = items.filter((i) => {
    const taken = overlap(
      { x: playerX, y: PLAYER_Y },
      PLAYER_W,
      PLAYER_H,
      i,
      ITEM_SIZE,
      ITEM_SIZE,
    );
    if (!taken) return true;
    if (i.kind === "heart") {
      lives = Math.min(MAX_LIVES, lives + 1);
      events.push("heart");
    } else {
      power = { kind: i.kind, remaining: POWER_DURATION };
      events.push("power");
    }
    return false;
  });

  // 바닥에 닿거나 플레이어와 부딪힌 장애물은 터지고 목숨이 줄어든다.
  // 부딪힌 직후에는 잠깐 무적이라 연달아 부딪혀도 목숨이 한 번만 준다.
  const player = { x: playerX, y: PLAYER_Y };
  let invuln = Math.max(0, prev.invuln - dt);
  let shake = Math.max(0, prev.shake - dt);
  const explosions = age(prev.explosions, dt, EXPLOSION_DURATION);
  obstacles = obstacles.filter((o) => {
    const spec = OBSTACLE_SPECS[o.kind];
    const atBottom = o.y + spec.h >= HEIGHT;
    const hitPlayer = overlap(player, PLAYER_W, PLAYER_H, o, spec.w, spec.h);
    if (!atBottom && !hitPlayer) return true;

    const harmless = !atBottom && invuln > 0;
    if (!harmless) {
      lives -= spec.damage;
      combo = 0;
      shake = SHAKE_DURATION;
      if (hitPlayer) invuln = INVULN_DURATION;
      events.push("crash");
    }
    explosions.push({
      x: o.x + spec.w / 2,
      y: Math.min(o.y + spec.h / 2, HEIGHT - spec.h / 2),
      size: spec.w,
      color: spec.color,
      age: 0,
    });
    return false;
  });
  const over = lives <= 0;
  if (over) events.push("over");

  return {
    playerX,
    bullets,
    obstacles,
    items,
    power,
    score,
    lives: Math.max(0, lives),
    explosions,
    sparks,
    popups,
    banner,
    events,
    over,
    cooldown,
    spawnTimer,
    elapsed,
    nextId,
    sinceItem,
    sinceHeart,
    kills,
    level: Math.max(level, newLevel),
    combo,
    invuln,
    shake,
  };
}

function pickKind(r: number): ObstacleKind {
  const total = RANDOM_KINDS.reduce((sum, k) => sum + OBSTACLE_SPECS[k].weight, 0);
  let acc = r * total;
  for (const k of RANDOM_KINDS) {
    acc -= OBSTACLE_SPECS[k].weight;
    if (acc < 0) return k;
  }
  return RANDOM_KINDS[RANDOM_KINDS.length - 1];
}
