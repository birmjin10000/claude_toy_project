import { expect, test } from "vitest";

import {
  BOSS_EVERY_LEVELS,
  EXPLOSION_DURATION,
  HEART_EVERY,
  KILLS_PER_LEVEL,
  bossHp,
  comboMultiplier,
  levelFor,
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
    maxHp: OBSTACLE_SPECS[kind].hp,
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

// ---- 게임성 개선: 콤보, 레벨, 보스, 하트, 무적 ----

test("연속으로 5번 부수면 점수 배율이 2배가 되고, 최대 5배다", () => {
  expect(comboMultiplier(0)).toBe(1);
  expect(comboMultiplier(4)).toBe(1);
  expect(comboMultiplier(5)).toBe(2);
  expect(comboMultiplier(10)).toBe(3);
  expect(comboMultiplier(999)).toBe(5);

  const s = createState();
  s.spawnTimer = 99;
  s.combo = 5;
  s.obstacles = [obstacle("bug", s.playerX, PLAYER_Y - 80)];
  const after = step(step(s, fire, 0.01), idle, 0.1);
  expect(after.score).toBe(OBSTACLE_SPECS.bug.score * 2);
  expect(after.combo).toBe(6);
  expect(after.popups[0].text).toContain("×2");
});

test("목숨을 잃으면 콤보가 끊긴다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.combo = 12;
  s.obstacles = [obstacle("bug", s.playerX, PLAYER_Y - 10)];
  const next = step(s, idle, 0.01);
  expect(next.combo).toBe(0);
  expect(next.shake).toBeGreaterThan(0);
  expect(next.events).toContain("crash");
});

test("부순 수가 쌓이면 레벨이 오르고 알림이 뜬다", () => {
  expect(levelFor(0)).toBe(1);
  expect(levelFor(KILLS_PER_LEVEL - 1)).toBe(1);
  expect(levelFor(KILLS_PER_LEVEL)).toBe(2);

  const s = createState();
  s.spawnTimer = 99;
  s.kills = KILLS_PER_LEVEL - 1;
  s.obstacles = [obstacle("bug", s.playerX, PLAYER_Y - 80)];
  const after = step(step(s, fire, 0.01), idle, 0.1);
  expect(after.level).toBe(2);
  expect(after.banner?.text).toBe("LEVEL 2");
  expect(after.events).toContain("levelup");
});

test("레벨이 높을수록 장애물이 더 빠르다", () => {
  const rand = () => 0.5;
  const low = createState();
  low.spawnTimer = 0;
  const high = createState();
  high.spawnTimer = 0;
  high.level = 5;
  const a = step(low, idle, 0.01, rand);
  const b = step(high, idle, 0.01, rand);
  expect(b.obstacles[0].speed).toBeGreaterThan(a.obstacles[0].speed);
  expect(b.spawnTimer).toBeLessThan(a.spawnTimer);
});

test("3의 배수 레벨에 오르면 보스가 나오고, 보스는 일반 장애물로 나오지 않는다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.level = BOSS_EVERY_LEVELS - 1;
  s.kills = KILLS_PER_LEVEL * (BOSS_EVERY_LEVELS - 1) - 1;
  s.obstacles = [obstacle("bug", s.playerX, PLAYER_Y - 80)];
  const after = step(step(s, fire, 0.01), idle, 0.1);
  expect(after.level).toBe(BOSS_EVERY_LEVELS);
  const boss = after.obstacles.find((o) => o.kind === "boss");
  expect(boss?.hp).toBe(bossHp(BOSS_EVERY_LEVELS));
  expect(after.events).toContain("boss");

  // 무작위 생성으로는 보스가 나오지 않는다.
  let cur = createState();
  cur.lives = 999;
  for (let i = 0; i < 200; i++) {
    cur.spawnTimer = 0;
    cur = step(cur, idle, 0.01, Math.random);
  }
  expect(cur.obstacles.some((o) => o.kind === "boss")).toBe(false);
});

test("보스를 놓치면 목숨이 2개 줄고, 부수면 하트를 떨어뜨린다", () => {
  const spec = OBSTACLE_SPECS.boss;
  const missed = createState();
  missed.spawnTimer = 99;
  missed.playerX = 0;
  missed.obstacles = [obstacle("boss", 200, HEIGHT - spec.h - 1, 100)];
  expect(step(missed, idle, 0.1).lives).toBe(MAX_LIVES - spec.damage);

  const killed = createState();
  killed.spawnTimer = 99;
  const b = obstacle("boss", killed.playerX - 60, PLAYER_Y - 120);
  b.hp = 1;
  killed.obstacles = [b];
  const after = step(step(killed, fire, 0.01), idle, 0.1);
  expect(after.score).toBe(spec.score);
  expect(after.items.some((i) => i.kind === "heart")).toBe(true);
});

test("하트를 먹으면 목숨이 하나 차지만 최대치를 넘지 않는다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.lives = 1;
  const heart = { x: s.playerX + PLAYER_W / 2 - 15, y: PLAYER_Y, kind: "heart" as const };
  s.items = [heart];
  const next = step(s, idle, 0.01);
  expect(next.lives).toBe(2);
  expect(next.power).toBeNull();
  expect(next.events).toContain("heart");

  const full = createState();
  full.spawnTimer = 99;
  full.items = [{ ...heart, x: full.playerX + PLAYER_W / 2 - 15 }];
  expect(step(full, idle, 0.01).lives).toBe(MAX_LIVES);
});

test("하트는 목숨이 모자랄 때만 일정 간격으로 같이 내려온다", () => {
  const run = (lives: number) => {
    let s = createState();
    s.lives = lives;
    s.spawnTimer = 0;
    let hearts = 0;
    for (let i = 0; i < HEART_EVERY + 1; i++) {
      s.lives = lives; // 부딪혀도 목숨이 그대로라고 보고 하트 조건만 본다.
      s = step(s, idle, 0.01, () => 0.5);
      s.spawnTimer = 0;
      hearts = Math.max(hearts, s.items.filter((x) => x.kind === "heart").length);
    }
    return hearts;
  };
  expect(run(1)).toBeGreaterThan(0);
  expect(run(MAX_LIVES)).toBe(0);
});

test("부딪힌 직후에는 잠깐 무적이라 목숨이 한 번만 준다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.obstacles = [
    obstacle("bug", s.playerX, PLAYER_Y - 10),
    obstacle("bug", s.playerX, PLAYER_Y - 10),
  ];
  const first = step(s, idle, 0.01);
  expect(first.lives).toBe(MAX_LIVES - 1);
  expect(first.invuln).toBeGreaterThan(0);

  first.obstacles = [obstacle("bug", first.playerX, PLAYER_Y - 10)];
  const second = step(first, idle, 0.01);
  expect(second.lives).toBe(MAX_LIVES - 1);

  // 무적이 끝나면 다시 목숨이 준다.
  second.invuln = 0;
  second.obstacles = [obstacle("bug", second.playerX, PLAYER_Y - 10)];
  expect(step(second, idle, 0.01).lives).toBe(MAX_LIVES - 2);
});

test("총알로 부순 장애물은 파편과 점수 글자를 남긴다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.obstacles = [obstacle("bug", s.playerX, PLAYER_Y - 80)];
  const after = step(step(s, fire, 0.01), idle, 0.1);
  expect(after.sparks.length).toBeGreaterThan(0);
  expect(after.popups[0].text).toBe(`+${OBSTACLE_SPECS.bug.score}`);
  expect(after.events).toContain("destroy");
});

test("게임 오버 뒤에는 이벤트를 다시 내보내지 않는다", () => {
  const s = createState();
  s.spawnTimer = 99;
  s.lives = 1;
  s.obstacles = [obstacle("bug", s.playerX, PLAYER_Y - 10)];
  const dead = step(s, idle, 0.01);
  expect(dead.events).toContain("over");
  expect(step(dead, idle, 0.01).events).toEqual([]);
});
