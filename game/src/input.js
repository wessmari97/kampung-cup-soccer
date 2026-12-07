// Kampung Cup — keyboard and mouse input. One job: translate keys and
// clicks into the movement flags and actions the match step consumes.
import { actWithBall, actAtPoint, playAgain } from './state.js';

export function createInput() {
  return { left: false, right: false, up: false, down: false, sprint: false };
}

const KEYMAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
};

export function handleKeyDown(state, input, code) {
  if (code === 'Space') {
    actWithBall(state);
    return 'kick';
  }
  if (code === 'KeyR' && state.phase === 'fulltime') {
    playAgain(state);
    return 'restart';
  }
  const field = KEYMAP[code];
  if (field) input[field] = true;
  return null;
}

export function handleKeyUp(input, code) {
  const field = KEYMAP[code];
  if (field) input[field] = false;
}

// A click passes toward the click, or shoots when the click is near the
// goal (or the super shot is armed). Returns what happened.
export function handleClick(state, x, y) {
  return actAtPoint(state, x, y);
}
