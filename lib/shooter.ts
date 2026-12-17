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
export const OBSTACLE_SIZE = 32;

export type Box = { x: number; y: number };
export type Obstacle = Box & { speed: number };

export type GameState = {
  playerX: number; // 플레이어의 왼쪽 가장자리
  bullets: Box[];
  obstacles: Obstacle[];
  score: number;
  over: boolean;
  cooldown: number;
  spawnTimer: number;
  elapsed: number;
};

export type Input = { left: boolean; right: boolean; fire: boolean };

export function createState(): GameState {
  return {
    playerX: (WIDTH - PLAYER_W) / 2,
    bullets: [],
    obstacles: [],
    score: 0,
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
  if (prev.over) return prev;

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
    obstacles.push({
      x: rand() * (WIDTH - OBSTACLE_SIZE),
      y: -OBSTACLE_SIZE,
      speed: 70 + rand() * 60 + elapsed * 2,
    });
    // 시간이 지날수록 더 자주 나온다.
    spawnTimer = Math.max(0.35, 1.1 - elapsed * 0.01);
  }

  // 총알과 장애물 충돌: 맞은 쌍은 함께 사라진다.
  let score = prev.score;
  const hitObstacles = new Set<Obstacle>();
  const hitBullets = new Set<Box>();
  for (const o of obstacles) {
    for (const b of bullets) {
      if (hitBullets.has(b)) continue;
      if (overlap(b, BULLET_W, BULLET_H, o, OBSTACLE_SIZE, OBSTACLE_SIZE)) {
        hitObstacles.add(o);
        hitBullets.add(b);
        score += 10;
        break;
      }
    }
  }
  obstacles = obstacles.filter((o) => !hitObstacles.has(o));
  bullets = bullets.filter((b) => !hitBullets.has(b));

  const player = { x: playerX, y: PLAYER_Y };
  const over = obstacles.some(
    (o) =>
      o.y + OBSTACLE_SIZE >= HEIGHT ||
      overlap(player, PLAYER_W, PLAYER_H, o, OBSTACLE_SIZE, OBSTACLE_SIZE),
  );

  return {
    playerX,
    bullets,
    obstacles,
    score,
    over,
    cooldown,
    spawnTimer,
    elapsed,
  };
}
