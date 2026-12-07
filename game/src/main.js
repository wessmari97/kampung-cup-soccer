// Kampung Cup: Super Shot Soccer — boot and game loop. One job: own the
// canvas, the clock that repaints it, and the ?shot= / ?selftest= hooks.
import { VIEW } from './config.js';
import { createFreshState, step, playAgain } from './state.js';
import { drawFrame } from './render.js';
import { createInput, handleKeyDown, handleKeyUp, handleClick } from './input.js';
import { ensureAudio, playKick, playWhistle, playCheer } from './audio.js';
import { applyShot, runSelfTest, writeSelfTestResult } from './shots.js';

const params = new URLSearchParams(window.location.search);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const state = createFreshState();
const input = createInput();
let lastPhase = state.phase;
let lastScore = state.score.red + state.score.blue;

const shot = Number(params.get('shot') ?? 0);
if (shot >= 1 && shot <= 4) {
  applyShot(state, shot);
  state.frozen = true; // screenshot frames hold still
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const point = canvasPoint(event);
  canvas.style.cursor = state.ball.owner === state.players[state.controlledIdx] ? 'pointer' : 'default';
  void point;
});

canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  const point = canvasPoint(event);
  const result = handleClick(state, point.x, point.y);
  if (result === 'pass' || result === 'shoot') playKick();
});

window.addEventListener('keydown', (event) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
    event.preventDefault();
  }
  ensureAudio();
  const result = handleKeyDown(state, input, event.code);
  if (result === 'kick') playKick();
  if (result === 'restart') playWhistle(false);
});

window.addEventListener('keyup', (event) => {
  handleKeyUp(input, event.code);
});

window.addEventListener('error', (event) => {
  const el = document.getElementById('selftest-result');
  if (el) el.textContent = `JS ERROR: ${event.message}`;
});

let lastNow = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000 || 0);
  lastNow = now;
  if (!state.frozen) {
    step(state, dt, input);
    // Sound on transitions the loop can see.
    if (state.phase === 'goal' && lastPhase !== 'goal') playCheer();
    if (state.phase === 'fulltime' && lastPhase !== 'fulltime') playWhistle(true);
    if (state.score.red + state.score.blue !== lastScore) playCheer();
    lastPhase = state.phase;
    lastScore = state.score.red + state.score.blue;
  }
  drawFrame(ctx, state);
  window.requestAnimationFrame(loop);
}
window.requestAnimationFrame(loop);

// Self-test: run the scripted match chain and report PASS/FAIL in the DOM.
if (params.get('selftest') === '1') {
  window.addEventListener('load', () => {
    setTimeout(() => {
      const result = runSelfTest();
      writeSelfTestResult(result);
    }, 50);
  });
}

// Expose the state for the headless screenshot driver (debugging only).
window.__kampungCup = { state };
