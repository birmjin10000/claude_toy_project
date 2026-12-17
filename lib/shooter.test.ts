import { expect, test } from "vitest";

import {
  EXPLOSION_DURATION,
  HEIGHT,
  MAX_LIVES,
  OBSTACLE_KINDS,
  OBSTACLE_SPECS,
  PLAYER_Y,
  createState,
  step,
  type ObstacleKind,
} from "@/lib/shooter";

const idle = { left: false, right: false, fire: false };

function obstacle(kind: ObstacleKind, x: number, y: number, speed = 0) {
  return { kind, x, y, speed, hp: OBSTACLE_SPECS[kind].hp };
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
