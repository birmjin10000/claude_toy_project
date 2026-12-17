import { expect, test } from "vitest";

import {
  EXPLOSION_DURATION,
  ITEM_EVERY,
  POWERED_SPEED_FACTOR,
  SWAY_EVERY,
  POWER_DURATION,
  POWER_KINDS,
  POWER_SPECS,
  PLAYER_W,
  HEIGHT,
  MAX_LIVES,
  OBSTACLE_KINDS,
  OBSTACLE_SPECS,
  PLAYER_Y,
  createState,
  step,
  type Obstacle,
  type ObstacleKind,
} from "@/lib/shooter";

let nextTestId = 100;
const idle = { left: false, right: false, fire: false };

function obstacle(kind: ObstacleKind, x: number, y: number, speed = 0) {
  return {
    id: nextTestId++,
    kind,
    x,
    y,
    speed,
    hp: OBSTACLE_SPECS[kind].hp,
    baseX: x,
    sway: 0,
    age: 0,
  };
}

test("장애물 종류는 3개 이상이고 모양·문구·내구도·점수가 서로 다르다", () => {
  expect(OBSTACLE_KINDS.length).toBeGreaterThanOrEqual(3);
  const specs = OBSTACLE_KINDS.map((k) => OBSTACLE_SPECS[k]);
  expect(new Set(specs.map((s) => s.label)).size).toBe(specs.length);
  expect(new Set(specs.map((s) => s.hp)).size).toBeGreaterThanOrEqual(3);
  expect(new Set(specs.map((s) => s.score)).size).toBe(specs.length);
  expect(new Set(specs.map((s) => s.shape)).size).toBeGreaterThanOrEqual(3);
});

test("총알에 맞은 버그는 사라지고 점수가 오른다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.obstacles = [obstacle("bug", s.playerX, PLAYER_Y - 80)];
  const fired = step(s, { ...idle, fire: true }, 0.01);
  const after = step(fired, idle, 0.1);
  expect(after.score).toBe(OBSTACLE_SPECS.bug.score);
  expect(after.obstacles).toHaveLength(0);
  expect(after.bullets).toHaveLength(0);
});

test("내구도가 2인 TODO는 두 번 맞아야 부서진다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.obstacles = [obstacle("todo", s.playerX - 10, PLAYER_Y - 90)];
  let cur = step(s, { ...idle, fire: true }, 0.01);
  cur = step(cur, idle, 0.1);
  expect(cur.obstacles).toHaveLength(1);
  expect(cur.obstacles[0].hp).toBe(1);
  expect(cur.score).toBe(0);
  cur = step(cur, { ...idle, fire: true }, 0.3);
  cur = step(cur, idle, 0.1);
  expect(cur.obstacles).toHaveLength(0);
  expect(cur.score).toBe(OBSTACLE_SPECS.todo.score);
});

test("바닥에 닿으면 목숨이 하나 줄고 장애물은 사라진다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.playerX = 0;
  s.obstacles = [obstacle("bug", 300, HEIGHT - OBSTACLE_SPECS.bug.h - 1, 100)];
  const next = step(s, idle, 0.1);
  expect(next.lives).toBe(MAX_LIVES - 1);
  expect(next.obstacles).toHaveLength(0);
  expect(next.over).toBe(false);
});

test("부수지 못한 장애물은 터지는 효과를 남기고, 시간이 지나면 사라진다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.playerX = 0;
  s.obstacles = [obstacle("debt", 200, HEIGHT - OBSTACLE_SPECS.debt.h - 1, 100)];
  const hit = step(s, idle, 0.1);
  expect(hit.explosions).toHaveLength(1);
  expect(hit.explosions[0].color).toBe(OBSTACLE_SPECS.debt.color);
  const later = step(hit, idle, EXPLOSION_DURATION + 0.1);
  expect(later.explosions).toHaveLength(0);
});

test("총알로 부순 장애물은 폭발 효과를 남기지 않는다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.obstacles = [obstacle("bug", s.playerX, PLAYER_Y - 80)];
  const after = step(step(s, { ...idle, fire: true }, 0.01), idle, 0.1);
  expect(after.explosions).toHaveLength(0);
});

test("플레이어와 부딪히면 목숨이 하나 준다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.obstacles = [obstacle("bug", s.playerX, PLAYER_Y - 10)];
  const next = step(s, idle, 0.01);
  expect(next.lives).toBe(MAX_LIVES - 1);
  expect(next.over).toBe(false);
});

test("목숨이 0이 되면 게임 오버다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.lives = 1;
  s.obstacles = [obstacle("bug", s.playerX, PLAYER_Y - 10)];
  const next = step(s, idle, 0.01);
  expect(next.lives).toBe(0);
  expect(next.over).toBe(true);
});

test("새 게임은 목숨 3개로 시작한다", () => {
  expect(createState().lives).toBe(3);
});

test("플레이어는 화면 밖으로 나가지 않는다", () => {
  const s = createState();
  s.spawnTimer = 99;
  const left = step(s, { ...idle, left: true }, 10);
  expect(left.playerX).toBe(0);
});

const fire = { ...idle, fire: true };

test("파워업 종류는 3개 이상이고 서로 다르게 동작한다", () => {
  expect(POWER_KINDS.length).toBeGreaterThanOrEqual(3);
  expect(POWER_SPECS.triple.spread).toHaveLength(3);
  expect(POWER_SPECS.rapid.fireInterval).toBeLessThan(POWER_SPECS.pierce.fireInterval);
  expect(POWER_SPECS.pierce.pierce).toBe(true);
});

test("기본 총은 한 발만 쏜다", () => {
  const s = createState();
  s.spawnTimer = 99;
  expect(step(s, fire, 0.01).bullets).toHaveLength(1);
});

test("장애물이 ITEM_EVERY개 나올 때마다 파워업 하나가 같이 내려온다", () => {
  let s = createState();
  s.lives = 999;
  s.spawnTimer = 0;
  const rand = () => 0.5;
  for (let i = 1; i < ITEM_EVERY; i++) {
    s = step(s, idle, 1.3, rand);
    s.spawnTimer = 0;
  }
  expect(s.items).toHaveLength(0);
  s = step(s, idle, 1.3, rand);
  expect(s.items).toHaveLength(1);
  expect(POWER_KINDS).toContain(s.items[0].kind);
});

test("파워업을 먹으면 10초짜리 새 총으로 바뀐다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.items = [{ x: s.playerX + PLAYER_W / 2 - 15, y: PLAYER_Y, kind: "triple" }];
  const next = step(s, idle, 0.01);
  expect(next.items).toHaveLength(0);
  expect(next.power).toEqual({ kind: "triple", remaining: POWER_DURATION });
});

test("3발 파워업은 총알 세 발을 서로 다른 방향으로 쏜다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.power = { kind: "triple", remaining: POWER_DURATION };
  const next = step(s, fire, 0.01);
  expect(next.bullets).toHaveLength(3);
  expect(new Set(next.bullets.map((b) => b.vx)).size).toBe(3);
});

test("연사 파워업은 발사 간격이 짧다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.power = { kind: "rapid", remaining: POWER_DURATION };
  const first = step(s, fire, 0.01);
  const second = step(first, fire, POWER_SPECS.rapid.fireInterval + 0.01);
  expect(second.bullets.length).toBe(first.bullets.length + 1);
});

test("관통 파워업 총알은 겹친 장애물을 모두 부수고 계속 날아간다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.power = { kind: "pierce", remaining: POWER_DURATION };
  const h = OBSTACLE_SPECS.bug.h;
  s.obstacles = [
    obstacle("bug", s.playerX, PLAYER_Y - 60),
    obstacle("bug", s.playerX, PLAYER_Y - 60 - h - 4),
  ];
  let cur = step(s, fire, 0.01);
  for (let i = 0; i < 8; i++) cur = step(cur, idle, 0.05);
  expect(cur.score).toBe(OBSTACLE_SPECS.bug.score * 2);
  expect(cur.bullets.length).toBeGreaterThan(0);
});

test("파워업은 10초가 지나면 기본 총으로 돌아간다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.power = { kind: "triple", remaining: 0.05 };
  const next = step(s, fire, 0.1);
  expect(next.power).toBeNull();
  expect(next.bullets).toHaveLength(1);
});

test("파워업 중에는 장애물이 더 빠르고 더 자주 나온다", () => {
  const rand = () => 0.5;
  const base = createState();
  base.spawnTimer = 0;
  const powered = createState();
  powered.spawnTimer = 0;
  powered.power = { kind: "rapid", remaining: POWER_DURATION };
  const a = step(base, idle, 0.01, rand);
  const b = step(powered, idle, 0.01, rand);
  expect(b.obstacles[0].speed).toBeCloseTo(a.obstacles[0].speed * POWERED_SPEED_FACTOR);
  expect(b.spawnTimer).toBeLessThan(a.spawnTimer);
});

test("파워업 빈도와 유효기간은 25개마다, 10초다", () => {
  expect(ITEM_EVERY).toBe(25);
  expect(POWER_DURATION).toBe(10);
});

test("파워업 중에는 장애물 5개 중 하나가 좌우로 흔들리며 내려온다", () => {
  const run = (powered: boolean) => {
    let s = createState();
    s.lives = 999;
    s.spawnTimer = 0;
    if (powered) s.power = { kind: "rapid", remaining: 9999 };
    const seen: Obstacle[] = [];
    for (let i = 0; i < SWAY_EVERY * 4; i++) {
      s = step(s, idle, 0.01, () => 0.5);
      s.spawnTimer = 0;
      seen.push(...s.obstacles.filter((o) => !seen.some((x) => x.id === o.id)));
    }
    return seen;
  };
  const poweredSeen = run(true);
  const swaying = poweredSeen.filter((o) => o.sway > 0);
  expect(poweredSeen).toHaveLength(SWAY_EVERY * 4);
  expect(swaying).toHaveLength(4);
  expect(run(false).some((o) => o.sway > 0)).toBe(false);
});

test("흔들리는 장애물은 내려오면서 가로 위치가 바뀌고 화면을 벗어나지 않는다", () => {
  const s = createState();
  s.spawnTimer = 99;
  const o = obstacle("bug", 200, 0, 50);
  o.sway = 60;
  s.obstacles = [o];
  const xs: number[] = [];
  let cur = s;
  for (let i = 0; i < 60; i++) {
    cur = step(cur, idle, 0.05);
    xs.push(...cur.obstacles.map((q) => q.x));
  }
  expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(30);
  expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
});
