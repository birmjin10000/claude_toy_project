import { expect, test } from "vitest";

import {
  HEIGHT,
  OBSTACLE_SIZE,
  PLAYER_Y,
  createState,
  step,
} from "@/lib/shooter";

const idle = { left: false, right: false, fire: false };

test("총알에 맞은 장애물은 사라지고 점수가 오른다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.obstacles = [{ x: s.playerX, y: PLAYER_Y - 80, speed: 0 }];
  const fired = step(s, { ...idle, fire: true }, 0.01);
  const after = step(fired, idle, 0.1);
  expect(after.score).toBe(10);
  expect(after.obstacles).toHaveLength(0);
  expect(after.bullets).toHaveLength(0);
});

test("장애물이 바닥에 닿으면 게임 오버다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.playerX = 0;
  s.obstacles = [{ x: 300, y: HEIGHT - OBSTACLE_SIZE - 1, speed: 100 }];
  expect(step(s, idle, 0.1).over).toBe(true);
});

test("장애물이 플레이어와 부딪히면 게임 오버다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.obstacles = [{ x: s.playerX, y: PLAYER_Y - 10, speed: 0 }];
  expect(step(s, idle, 0.01).over).toBe(true);
});

test("플레이어는 화면 밖으로 나가지 않는다", () => {
  const s = createState();
  s.spawnTimer = 99;
  const left = step(s, { ...idle, left: true }, 10);
  expect(left.playerX).toBe(0);
});
