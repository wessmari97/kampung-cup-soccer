// Kampung Cup — the frame. One job: draw the HUD, the bottom rules bar,
// banners, and compose the pitch art into one finished 1280x800 picture.
import { VIEW, HUD, BOTTOM, PITCH, COLORS, TEXT, fmtClock } from './config.js';
import { drawPitch, drawCrowd, drawPlayer, drawBall, drawConfetti, crowdRng } from './art.js';

function pill(ctx, x, y, w, h, fill, stroke) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawHud(ctx, state) {
  ctx.fillStyle = COLORS.hud;
  ctx.fillRect(0, 0, VIEW.width, HUD.height);
  ctx.fillStyle = COLORS.hudEdge;
  ctx.fillRect(0, HUD.height - 4, VIEW.width, 4);

  // Left: title + subtitle.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText(TEXT.title, 24, 34);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText(TEXT.subtitle, 24, 56);

  // Centre: scoreboard — MERAH 0 : 0 BIRU — plus the clock.
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillStyle = COLORS.red;
  ctx.fillText(TEXT.redName, cx - 168, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText(`${state.score.red}  :  ${state.score.blue}`, cx - 30, 38);
  ctx.fillStyle = COLORS.blue;
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText(TEXT.blueName, cx + 168, 36);
  // Clock pill.
  pill(ctx, cx - 44, 44, 88, 22, '#123a5c', COLORS.hudEdge);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText(fmtClock(state.clock), cx, 60);
  ctx.fillStyle = COLORS.muted;
  ctx.font = 'bold 10px Arial, sans-serif';
  ctx.fillText(TEXT.timeLabel, cx + 80, 60);

  // Right: pass chain pips + super-shot readiness.
  const rx = VIEW.width - 24;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText(TEXT.chainLabel, rx, 26);
  for (let i = 0; i < 3; i++) {
    const px = rx - 96 + i * 26;
    ctx.beginPath();
    ctx.arc(px, 46, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < state.chain ? COLORS.gold : 'rgba(255,255,255,0.22)';
    ctx.fill();
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText(`${state.chain}/3`, rx - 8, 51);
  ctx.fillStyle = state.chain >= 3 ? COLORS.gold : COLORS.muted;
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText(state.chain >= 3 ? TEXT.chainReady : 'UMPAN ×3 = SUPER SHOT', rx, 66);
}

function drawBottomBar(ctx, state) {
  ctx.fillStyle = COLORS.hud;
  ctx.fillRect(0, BOTTOM.y, VIEW.width, BOTTOM.height);
  ctx.fillStyle = COLORS.hudEdge;
  ctx.fillRect(0, BOTTOM.y, VIEW.width, 4);

  // Left: goal line + numbered rules.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText(TEXT.goalLine, 24, BOTTOM.y + 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText(TEXT.rules, 24, BOTTOM.y + 56);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText(TEXT.controls, 24, BOTTOM.y + 82);

  // Right: the twist, in a gold pill that can never be missed.
  ctx.textAlign = 'right';
  pill(ctx, VIEW.width - 452, BOTTOM.y + 18, 428, 34, COLORS.gold, null);
  ctx.fillStyle = '#1c1c1c';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText(TEXT.twist, VIEW.width - 38, BOTTOM.y + 41);
  const controlled = state.players[state.controlledIdx];
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText(
    `${TEXT.stamina}: ${Math.round(controlled ? controlled.stamina : 100)}%  •  ${state.stats.passes} UMPAN  •  ${state.stats.shots} TEMBAKAN`,
    VIEW.width - 24,
    BOTTOM.y + 76,
  );
}

// Floating action line: the last thing that happened, on the pitch.
function drawActionText(ctx, state) {
  if (!state.actionText || state.animT > state.actionUntil) return;
  ctx.font = 'bold 20px Arial, sans-serif';
  const w = ctx.measureText(state.actionText).width + 36;
  const x = (VIEW.width - w) / 2;
  const y = PITCH.y + 10;
  pill(ctx, x, y, w, 36, 'rgba(11,34,57,0.88)', COLORS.gold);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.actionText, VIEW.width / 2, y + 19);
  ctx.textBaseline = 'alphabetic';
}

function drawBanner(ctx, state) {
  if (!state.banner || state.animT > state.banner.until) return;
  const b = state.banner;
  ctx.font = 'bold 44px Arial, sans-serif';
  const titleW = ctx.measureText(b.title).width;
  ctx.font = 'bold 18px Arial, sans-serif';
  const subW = b.sub ? ctx.measureText(b.sub).width : 0;
  const w = Math.max(titleW, subW) + 72;
  const h = b.sub ? 108 : 78;
  const x = (VIEW.width - w) / 2;
  const y = PITCH.y + 150;
  pill(ctx, x, y, w, h, 'rgba(11,34,57,0.94)', COLORS.gold);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.title, VIEW.width / 2, y + (b.sub ? 38 : h / 2 + 2));
  if (b.sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.fillText(b.sub, VIEW.width / 2, y + 78);
  }
  ctx.textBaseline = 'alphabetic';
}

export function drawFrame(ctx, state) {
  // Backdrop.
  ctx.fillStyle = '#0a1a2c';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawHud(ctx, state);
  drawCrowd(ctx, state, crowdRng);
  drawPitch(ctx, state);
  // Goal flash tints the pitch on a goal.
  if (state.goalFlash > 0) {
    ctx.fillStyle = `rgba(255,210,63,${(state.goalFlash * 0.18).toFixed(2)})`;
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  }
  // Ball under players when loose, over them when carried? Always draw the
  // ball after the players so it stays readable at speed.
  for (const p of state.players) drawPlayer(ctx, p, state);
  drawBall(ctx, state.ball);
  drawConfetti(ctx, state);
  drawActionText(ctx, state);
  drawBanner(ctx, state);
  drawBottomBar(ctx, state);
}
