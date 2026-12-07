// Kampung Cup — everything drawn on the pitch. One job: paint the field,
// goals, crowd, players, ball, and confetti. No rules or HUD text here.
import { PITCH, GOAL, PLAYER_R, BALL_R, COLORS } from './config.js';

export function drawPitch(ctx, state) {
  const { x, y, w, h } = PITCH;
  const cx = x + w / 2;
  const cy = y + h / 2;
  // Mowing stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.pitchA : COLORS.pitchB;
    ctx.fillRect(x + (w / 10) * i, y, w / 10, h);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(cx, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, spots, corner arcs.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(bx, bx + dir * 168), cy - 132, 168, 264);
    ctx.strokeRect(Math.min(bx, bx + dir * 66), cy - 78, 66, 156);
    ctx.beginPath();
    ctx.arc(bx + dir * 118, cy, 5, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    ctx.beginPath();
    ctx.arc(bx, y, 18, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx, y + h, 18, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
}

function drawGoal(ctx, side) {
  const { x, y, w, h } = PITCH;
  const cy = y + h / 2;
  const gx = side === 0 ? x - GOAL.depth : x + w;
  const top = cy - GOAL.mouth / 2;
  // Net: light hatch so the mouth reads as a goal, not a wall.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(gx, top, GOAL.depth, GOAL.mouth);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(gx, top + (GOAL.mouth / 5) * i);
    ctx.lineTo(gx + GOAL.depth, top + (GOAL.mouth / 5) * i);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(side === 0 ? x - GOAL.post : x + w, top - GOAL.post, GOAL.post, GOAL.mouth + GOAL.post * 2);
  ctx.fillRect(gx, top - GOAL.post, GOAL.depth, GOAL.post);
  ctx.fillRect(gx, top + GOAL.mouth, GOAL.depth, GOAL.post);
}

// The stands: rows of coloured spectator dots along the top and bottom of
// the pitch. Excitement lifts a share of them to their feet.
export function drawCrowd(ctx, state, rng) {
  const rows = [
    { y: 82, n: 96 },
    { y: 98, n: 96 },
    { y: 670, n: 96 },
    { y: 686, n: 96 },
  ];
  for (const row of rows) {
    for (let i = 0; i < row.n; i++) {
      const seed = i * 7919 + row.y;
      const colour = COLORS.crowd[seed % COLORS.crowd.length];
      const px = PITCH.x + 12 + (i + 0.5) * ((PITCH.w - 24) / row.n);
      const standing = rng(seed) < state.crowd;
      const r = standing ? 5.5 : 4.5;
      const py = row.y - (standing ? 5 : 0);
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      if (standing) {
        // Raised arms.
        ctx.strokeStyle = colour;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px - 3, py - 3);
        ctx.lineTo(px - 6, py - 10);
        ctx.moveTo(px + 3, py - 3);
        ctx.lineTo(px + 6, py - 10);
        ctx.stroke();
      }
    }
  }
}

// Deterministic pseudo-random from an integer seed (stable crowd per frame).
export function crowdRng(seed) {
  const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export function drawPlayer(ctx, p, state) {
  const kit = p.team === 'red' ? COLORS.red : COLORS.blue;
  const dark = p.team === 'red' ? COLORS.redDark : COLORS.blueDark;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_R - 2, PLAYER_R + 2, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Dive: goalkeepers stretch sideways.
  const stretch = p.dive > 0 ? 1 + p.dive * 0.7 : 1;
  // Body.
  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, PLAYER_R * stretch, PLAYER_R * (2 - stretch) * 0.5 + PLAYER_R * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Celebration: arms up.
  if (p.celebrate) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - 10, p.y - 8);
    ctx.lineTo(p.x - 16, p.y - 24);
    ctx.moveTo(p.x + 10, p.y - 8);
    ctx.lineTo(p.x + 16, p.y - 24);
    ctx.stroke();
  }
  // Controlled player: gold ring, arrow, and "KAMU" tag.
  if (p.controlled) {
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_R - 20);
    ctx.lineTo(p.x - 7, p.y - PLAYER_R - 9);
    ctx.lineTo(p.x + 7, p.y - PLAYER_R - 9);
    ctx.closePath();
    ctx.fill();
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.fillText('KAMU', p.x, p.y - PLAYER_R - 27);
    // Stamina bar under the controlled player — always visible.
    const bw = 46;
    const bx = p.x - bw / 2;
    const by = p.y + PLAYER_R + 8;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 8);
    ctx.fillStyle = p.stamina < 25 ? '#ff5a5a' : p.stamina < 55 ? COLORS.gold : '#7bd389';
    ctx.fillRect(bx, by, (bw * p.stamina) / 100, 6);
  }
  // Sprint puff.
  if (p.sprinting) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(p.x - (p.team === 'red' ? 14 : -14), p.y + 10, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawBall(ctx, ball) {
  // Trail first (older = fainter).
  for (const t of ball.trail) {
    ctx.fillStyle = ball.superShot
      ? `rgba(255,210,63,${(t.life * 0.8).toFixed(2)})`
      : `rgba(255,255,255,${(t.life * 0.45).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, BALL_R * (0.5 + t.life * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  // Super-shot glow.
  if (ball.superShot) {
    const glow = ctx.createRadialGradient(ball.x, ball.y, 2, ball.x, ball.y, 34);
    glow.addColorStop(0, 'rgba(255,210,63,0.85)');
    glow.addColorStop(1, 'rgba(255,210,63,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 34, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_R, BALL_R, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ball.superShot ? COLORS.gold : COLORS.ball;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon spot + seams so the ball reads at speed.
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ball.x - 6, ball.y - 4);
  ctx.lineTo(ball.x - 2, ball.y - 2);
  ctx.moveTo(ball.x + 6, ball.y - 4);
  ctx.lineTo(ball.x + 2, ball.y - 2);
  ctx.moveTo(ball.x, ball.y + 6);
  ctx.lineTo(ball.x, ball.y + 2);
  ctx.stroke();
}

export function drawConfetti(ctx, state) {
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.colour;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
}
