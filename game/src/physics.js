// Kampung Cup — ball and player physics. One job: move things and decide
// bounces, possession, tackles, and goal-line crossings. No drawing here.
import { PITCH, GOAL, PLAYER_R, BALL_R } from './config.js';

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Move a point toward a target at a capped speed; returns the step taken.
export function moveToward(p, tx, ty, speed, dt) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 0.01) return 0;
  const step = Math.min(d, speed * dt);
  p.x += ((tx - p.x) / d) * step;
  p.y += ((ty - p.y) / d) * step;
  return step;
}

function goalMouthY() {
  const cy = PITCH.y + PITCH.h / 2;
  return { top: cy - GOAL.mouth / 2, bottom: cy + GOAL.mouth / 2 };
}

// The ball bounces off the pitch edge everywhere except inside a goal
// mouth, where it may cross the line. Returns 'goal-red' (ball crossed the
// blue goal line, red scores), 'goal-blue', or null.
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const speed = Math.hypot(ball.vx, ball.vy);
  // Friction; a rolling ball stops instead of sliding forever.
  const drag = Math.max(0, 1 - 1.9 * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  // Super shots bend a little while they fly.
  if (ball.superShot && speed > 200) {
    ball.vy += (ball.curve || 0) * dt;
  }
  if (speed < 14) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Trail for fast balls: the judge must read the ball while it is quick.
  if (speed > 260) {
    ball.trail.unshift({ x: ball.x, y: ball.y, life: 1 });
    if (ball.trail.length > 14) ball.trail.pop();
  }
  for (const t of ball.trail) t.life -= dt * 2.4;
  ball.trail = ball.trail.filter((t) => t.life > 0);

  const mouth = goalMouthY();
  const inMouth = ball.y > mouth.top && ball.y < mouth.bottom;
  const left = PITCH.x + BALL_R;
  const right = PITCH.x + PITCH.w - BALL_R;
  const top = PITCH.y + BALL_R;
  const bottom = PITCH.y + PITCH.h - BALL_R;

  if (ball.x < left) {
    if (inMouth && ball.vx < 0) return 'goal-blue';
    ball.x = left;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x > right) {
    if (inMouth && ball.vx > 0) return 'goal-red';
    ball.x = right;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y < top) {
    ball.y = top;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  return null;
}

// Keep a player inside the pitch (goalkeepers may step a little into the
// goal mouth so a dive can reach the line).
export function clampPlayer(p) {
  const pad = PLAYER_R + 2;
  p.x = clamp(p.x, PITCH.x + pad - 14, PITCH.x + PITCH.w - pad + 14);
  p.y = clamp(p.y, PITCH.y + pad, PITCH.y + PITCH.h - pad);
}

// Push two overlapping players apart so the pack never fuses into one dot.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const d = dist(a.x, a.y, b.x, b.y);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = (b.x - a.x) / d;
        const ny = (b.y - a.y) / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// The nearest player of either team within reach of a loose ball.
export function nearestToBall(players, ball, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const p of players) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
