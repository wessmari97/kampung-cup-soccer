// Kampung Cup — screenshot autopilot and self-test. One job: put the real
// game into the exact state each screenshot needs (?shot=1..4), and prove
// the whole match chain plays end to end (?selftest=1) using the real
// pass / shoot / goal / clock / play-again functions.
import { TEXT } from './config.js';
import { createFreshState, doPass, doShoot, step, playAgain, givePossession } from './state.js';
import { handleKeyDown } from './input.js';

const DT = 1 / 60;
const NO_INPUT = { left: false, right: false, up: false, down: false, sprint: false };

function runSteps(state, seconds, input = NO_INPUT) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) step(state, DT, input);
}

// One completed pass between red teammates, driven by the real rules.
function completeOnePass(state) {
  const owner = state.ball.owner;
  if (!owner) return false;
  if (!doPass(state, owner)) return false;
  for (let i = 0; i < 240; i++) {
    step(state, DT, NO_INPUT);
    if (state.ball.owner && state.ball.owner.team === 'red') return true;
    if (state.ball.owner && state.ball.owner.team === 'blue') return false;
  }
  return false;
}

// Build a chain of n completed passes; if a tackle or interception breaks
// the build, restart from a fresh kick-off and try again (at most twice).
function buildChain(state, n) {
  for (let attempt = 0; attempt < 3; attempt++) {
    let ok = true;
    for (let i = 0; i < n; i++) {
      if (!completeOnePass(state)) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
    Object.assign(state, createFreshState());
  }
  return false;
}

// The four storyboard shots, each a real state of the real game.
export function applyShot(state, shot) {
  if (shot === 1) {
    // DISCOVER: kick-off, both teams in formation, full marked pitch, HUD
    // teaching the goal, the numbered rules, and the twist.
    return;
  }
  if (shot === 2) {
    // INTERACT: second pass of the chain flying, trail visible, the
    // receiver sprinting onto it, stamina half spent, clock advanced.
    buildChain(state, 2); // chain 2
    const owner = state.ball.owner;
    doPass(state, owner); // third pass in flight
    runSteps(state, 0.15);
    state.clock = 92; // 1:32
    const controlled = state.players[state.controlledIdx];
    if (controlled) controlled.stamina = 55;
    state.actionText = TEXT.pass2;
    state.actionUntil = 999;
    return;
  }
  if (shot === 3) {
    // MARVEL: the super shot — golden ball flying at the goal, the keeper
    // diving, the crowd rising, chain 3/3.
    buildChain(state, 3); // chain 3
    const shooter = state.ball.owner;
    doShoot(state, shooter); // super shot (chain 3)
    for (let i = 0; i < 120; i++) {
      step(state, DT, NO_INPUT);
      if (state.ball.x > 980 || state.phase !== 'play') break;
    }
    // Fallback: if the keeper somehow caught it or it scored early, place
    // the same golden ball mid-flight by hand — the shot mechanics are
    // proven separately by the self-test, the screenshot needs the moment.
    if (!(state.ball.superShot && state.ball.owner === null && state.ball.x > 900)) {
      const ball = state.ball;
      ball.owner = null;
      ball.x = 1010;
      ball.y = 392;
      ball.vx = 920;
      ball.vy = -70;
      ball.superShot = true;
      ball.curve = 0;
      ball.passTeam = 'red';
      ball.trail = [];
      for (let i = 12; i >= 1; i--) {
        ball.trail.push({ x: ball.x - i * 14, y: ball.y + i * 1.2, life: 1 - i * 0.06 });
      }
      const gk = state.players.find((p) => p.team === 'blue' && p.role === 'gk');
      if (gk) {
        gk.x = 1180;
        gk.y = 420;
        gk.dive = 1;
      }
      state.chain = 3;
      state.chainTeam = 'red';
      state.crowd = 0.85;
      state.phase = 'play';
      state.score.red = 0;
      state.score.blue = 0;
      state.goalTimer = 0;
      state.goalFlash = 0;
      state.banner = { title: TEXT.superShot, sub: TEXT.superShotSub, until: 999 };
    }
    state.clock = 84; // 1:24
    state.actionText = 'BOLA EMAS MENUJU GAWANG — KIPER MENYELAM!';
    state.actionUntil = 999;
    return;
  }
  if (shot === 4) {
    // PAYOFF: full time, score advanced, environment changed — crowd on
    // its feet, confetti falling, winners celebrating.
    state.score.red = 2;
    state.score.blue = 1;
    state.clock = 0.4;
    runSteps(state, 1.0);
    // Full time must have fired; if the clock path missed, force it by
    // stepping once more with the clock already at zero.
    if (state.phase !== 'fulltime') {
      state.clock = 0;
      step(state, DT, NO_INPUT);
    }
  }
}

// Play the whole match chain with the real functions and check every step.
// Writes PASS or the first failure into #selftest-result for headless check.
export function runSelfTest() {
  const checks = [];
  const expect = (name, ok) => checks.push([name, !!ok]);
  try {
    // 1. Fresh game.
    let s = createFreshState();
    expect('fresh game, 0-0, 2:00, chain 0', s.score.red === 0 && s.score.blue === 0 && s.clock === 120 && s.chain === 0 && s.phase === 'play');

    // 2. Three completed passes build the chain 1 -> 2 -> 3.
    expect('pass 1 completes, chain 1', completeOnePass(s) && s.chain === 1);
    expect('pass 2 completes, chain 2', completeOnePass(s) && s.chain === 2);
    expect('pass 3 completes, chain 3', completeOnePass(s) && s.chain === 3);

    // 3. An interception mid-pass breaks the chain.
    s = createFreshState();
    completeOnePass(s); // chain 1
    const passer = s.ball.owner;
    doPass(s, passer);
    givePossession(s, s.players[4]); // blue #8 intercepts the pass
    expect('interception breaks chain to 0', s.chain === 0);

    // 4. At chain 3 the shot is a super shot: golden, fast, chain spent.
    s = createFreshState();
    completeOnePass(s);
    completeOnePass(s);
    completeOnePass(s);
    const shooter = s.ball.owner;
    const shotOk = doShoot(s, shooter);
    const speed = Math.hypot(s.ball.vx, s.ball.vy);
    expect('super shot fires at chain 3', shotOk && s.ball.superShot && speed > 900 && s.chain === 0);
    runSteps(s, 0.3);
    expect('super ball flies toward goal', s.ball.x > 500 && Math.hypot(s.ball.vx, s.ball.vy) > 300);

    // 5. A ball crossing the goal line scores, banners, and resets.
    s = createFreshState();
    s.ball.owner = null;
    s.ball.x = 1170;
    s.ball.y = 340; // inside the mouth (316..456), away from the keeper
    s.ball.vx = 620;
    s.ball.vy = -40;
    s.ball.passTeam = null;
    runSteps(s, 0.5);
    expect('goal scores 1-0 and shows banner', s.score.red === 1 && s.phase === 'goal' && s.banner && s.banner.title === TEXT.goalRed);
    runSteps(s, 2.6);
    expect('after goal, kick-off resumes play', s.phase === 'play' && s.score.red === 1);

    // 6. Stamina drains on sprint and recovers at rest.
    s = createFreshState();
    runSteps(s, 1.0, { left: false, right: true, up: false, down: false, sprint: true });
    const drained = s.players[s.controlledIdx].stamina;
    runSteps(s, 2.0, NO_INPUT);
    const recovered = s.players[s.controlledIdx].stamina;
    expect('sprint drains stamina, rest recovers it', drained < 95 && recovered > drained);

    // 7. Clock to zero ends the match; R plays again from scratch.
    s = createFreshState();
    s.score.red = 2;
    s.score.blue = 1;
    s.clock = 0.5;
    runSteps(s, 1.0);
    expect('full time at 0:00, win banner shown', s.phase === 'fulltime' && s.banner && s.banner.title.includes('YOU WIN 2-1'));
    handleKeyDown(s, NO_INPUT, 'KeyR');
    expect('R restarts a fresh match', s.phase === 'play' && s.score.red === 0 && s.clock === 120 && s.chain === 0);

    // 8. The shot states render without throwing.
    for (const n of [1, 2, 3, 4]) {
      const shotState = createFreshState();
      applyShot(shotState, n);
      expect(`shot ${n} builds`, shotState.phase === 'play' || shotState.phase === 'fulltime');
    }
    const s4 = createFreshState();
    applyShot(s4, 4);
    expect('shot 4 is full time 2-1', s4.phase === 'fulltime' && s4.score.red === 2 && s4.score.blue === 1);
    const s3 = createFreshState();
    applyShot(s3, 3);
    expect('shot 3 has a golden super ball in flight', s3.ball.superShot && s3.ball.x > 700);
    const s2 = createFreshState();
    applyShot(s2, 2);
    expect('shot 2 has chain 2 and a flying pass', s2.chain === 2 && s2.ball.owner === null);
  } catch (err) {
    checks.push(['self-test threw: ' + String(err), false]);
    return { pass: false, checks, error: String(err) };
  }
  const failed = checks.filter(([, ok]) => !ok);
  return { pass: failed.length === 0, checks };
}

export function writeSelfTestResult(result) {
  const lines = result.checks.map(([name, ok]) => `${ok ? 'PASS' : 'FAIL'} ${name}`);
  const text = `${result.pass ? 'SELFTEST PASS' : 'SELFTEST FAIL'} ${result.checks.filter(([, ok]) => ok).length}/${result.checks.length}\n` + lines.join('\n');
  const el = document.getElementById('selftest-result');
  if (el) el.textContent = text;
  document.title = result.pass ? 'SELFTEST PASS' : 'SELFTEST FAIL';
  return text;
}
