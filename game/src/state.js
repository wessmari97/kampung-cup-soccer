// Kampung Cup — match state and rules. One job: own the match (score,
// clock, pass chain, stamina, possession, AI) and advance it one step at a
// time. Rendering and input live elsewhere.
import { PITCH, GOAL, MATCH_SECONDS, FORMATION, TEXT } from './config.js';
import { dist, clamp, moveToward, stepBall, clampPlayer, separatePlayers, nearestToBall } from './physics.js';

const BASE_SPEED = 215;
const SPRINT_MULT = 1.55;
const TIRED_MULT = 0.78;
const CARRY_MULT = 0.92;
const PASS_SPEED = 560;
const SHOT_SPEED = 660;
const SUPER_SPEED = 980;

function makePlayers() {
  const players = [];
  for (const team of ['red', 'blue']) {
    for (const slot of FORMATION[team]) {
      players.push({
        team,
        role: slot.role,
        num: slot.num,
        x: slot.x,
        y: slot.y,
        home: { x: slot.x, y: slot.y },
        vx: 0,
        vy: 0,
        stamina: 100,
        sprinting: false,
        controlled: false,
        dive: 0, // 0..1 dive animation for goalkeepers
        tackleCd: 0,
        thinkCd: Math.random() * 0.4,
        celebrate: false,
      });
    }
  }
  return players;
}

export function createFreshState() {
  const state = {
    phase: 'play', // 'play' | 'goal' | 'fulltime'
    score: { red: 0, blue: 0 },
    clock: MATCH_SECONDS,
    chain: 0,
    chainTeam: null,
    ball: {
      x: PITCH.x + PITCH.w / 2,
      y: PITCH.y + PITCH.h / 2,
      vx: 0,
      vy: 0,
      trail: [],
      superShot: false,
      curve: 0,
      owner: null, // player object or null
      passTeam: null, // team that kicked the current loose pass
      passFrom: null,
      passTarget: null, // intended receiver of a pass (null for shots)
      kickX: null, // where the ball was last kicked from
      kickY: null,
    },
    players: makePlayers(),
    controlledIdx: 1, // red #7
    actionText: TEXT.kickoff,
    actionUntil: 0,
    banner: null, // { title, sub, until }
    crowd: 0.25,
    confetti: [],
    animT: 0,
    frozen: false,
    goalFlash: 0,
    stats: { passes: 0, shots: 0, goals: 0 },
    lastTouchTeam: 'red',
    goalTimer: 0,
  };
  state.players[state.controlledIdx].controlled = true;
  state.ball.owner = state.players[1]; // red #7 kicks off with the ball
  state.actionUntil = 4;
  return state;
}

export function pitchCentre() {
  return { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
}

function goalCentre(team) {
  // The goal the given team attacks.
  const cy = PITCH.y + PITCH.h / 2;
  return team === 'red'
    ? { x: PITCH.x + PITCH.w + 6, y: cy }
    : { x: PITCH.x - 6, y: cy };
}

function setAction(state, text, seconds = 2.6) {
  state.actionText = text;
  state.actionUntil = state.animT + seconds;
}

function setBanner(state, title, sub, seconds = 2.4) {
  state.banner = { title, sub, until: state.animT + seconds };
}

function spawnConfetti(state, n, x0, x1) {
  const colours = ['#ffd23f', '#e63946', '#2563eb', '#ffffff', '#7bd389'];
  for (let i = 0; i < n; i++) {
    state.confetti.push({
      x: x0 + Math.random() * (x1 - x0),
      y: PITCH.y + 20 + Math.random() * 120,
      vx: (Math.random() - 0.5) * 60,
      vy: 40 + Math.random() * 90,
      size: 4 + Math.random() * 6,
      colour: colours[i % colours.length],
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 6,
    });
  }
}

function resetPositions(state, kickoffTeam) {
  state.players = makePlayers();
  const centre = pitchCentre();
  state.ball.x = centre.x;
  state.ball.y = centre.y;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.trail = [];
  state.ball.superShot = false;
  state.ball.passTeam = null;
  state.ball.passFrom = null;
  state.ball.passTarget = null;
  state.ball.kickX = null;
  state.ball.kickY = null;
  const kicker = kickoffTeam === 'red' ? 1 : 4;
  state.ball.owner = state.players[kicker];
  state.controlledIdx = kickoffTeam === 'red' ? 1 : 1;
  state.players[1].controlled = true;
  state.chain = 0;
  state.chainTeam = null;
}

function breakChain(state) {
  if (state.chain > 0) state.chain = 0;
  state.chainTeam = null;
}

// Give the ball to a player. Opponent possession breaks the pass chain.
export function givePossession(state, player) {
  const ball = state.ball;
  if (ball.owner === player) return;
  if (ball.owner && ball.owner.team !== player.team) {
    // A steal mid-pass breaks the chain.
  }
  if (ball.passTeam && player.team !== ball.passTeam) breakChain(state);
  ball.owner = player;
  ball.vx = 0;
  ball.vy = 0;
  ball.trail = [];
  ball.superShot = false;
  ball.passTeam = null;
  ball.passFrom = null;
  ball.passTarget = null;
  ball.kickX = null;
  ball.kickY = null;
  state.lastTouchTeam = player.team;
  if (player.team === 'red') {
    // Control follows the red player nearest the ball.
    state.players[state.controlledIdx].controlled = false;
    state.controlledIdx = state.players.indexOf(player);
    player.controlled = true;
  }
}

// Pick the best pass target: the teammate furthest upfield who is not
// tightly marked, preferring the one in front of the passer.
export function pickPassTarget(state, passer) {
  const mates = state.players.filter((p) => p.team === passer.team && p !== passer);
  const dir = passer.team === 'red' ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const ahead = (mate.x - passer.x) * dir;
    let marked = 0;
    for (const opp of state.players) {
      if (opp.team !== passer.team && dist(opp.x, opp.y, mate.x, mate.y) < 90) marked++;
    }
    const score = ahead - marked * 120 - dist(passer.x, passer.y, mate.x, mate.y) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Kick the ball toward a teammate. Completing the pass (the receiver
// trapping it) grows the chain; a super shot is armed at 3 in a row.
export function doPass(state, passer) {
  if (!passer) return false;
  const target = pickPassTarget(state, passer);
  if (!target || state.ball.owner !== passer) return false;
  const ball = state.ball;
  const lead = 0.28; // lead the receiver a little
  const tx = target.x + (target.x - passer.x) * lead * 0.3;
  const ty = target.y + (target.y - passer.y) * lead * 0.3;
  const d = dist(passer.x, passer.y, tx, ty);
  ball.vx = ((tx - passer.x) / d) * PASS_SPEED;
  ball.vy = ((ty - passer.y) / d) * PASS_SPEED;
  ball.owner = null;
  ball.passTeam = passer.team;
  ball.passFrom = passer;
  ball.passTarget = target;
  ball.kickX = passer.x;
  ball.kickY = passer.y;
  state.stats.passes++;
  return true;
}

// Shoot at the opposing goal. At chain 3 the shot is a SUPER SHOT: faster,
// golden, bending, and the keeper can barely reach it.
export function doShoot(state, shooter) {
  if (!shooter || state.ball.owner !== shooter) return false;
  const ball = state.ball;
  const goal = goalCentre(shooter.team);
  const isSuper = state.chain >= 3 && state.chainTeam === shooter.team;
  const aimY = goal.y + (Math.random() - 0.5) * (GOAL.mouth - 50);
  const dx = goal.x - shooter.x;
  const dy = aimY - shooter.y;
  const d = Math.hypot(dx, dy);
  const speed = isSuper ? SUPER_SPEED : SHOT_SPEED * (0.75 + shooter.stamina / 400);
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.superShot = isSuper;
  ball.curve = isSuper ? (Math.random() - 0.5) * 260 : 0;
  ball.owner = null;
  ball.passTeam = shooter.team;
  ball.passFrom = shooter;
  ball.passTarget = null;
  ball.kickX = shooter.x;
  ball.kickY = shooter.y;
  state.stats.shots++;
  if (isSuper) {
    state.chain = 0;
    state.chainTeam = null;
    state.crowd = Math.min(1, state.crowd + 0.45);
    setBanner(state, TEXT.superShot, TEXT.superShotSub, 1.6);
    setAction(state, TEXT.superShot, 1.6);
  }
  return true;
}

function onGoal(state, scoringTeam) {
  state.score[scoringTeam]++;
  state.stats.goals++;
  state.phase = 'goal';
  state.goalTimer = 2.4;
  state.goalFlash = 1;
  state.crowd = 1;
  state.chain = 0;
  state.chainTeam = null;
  state.ball.superShot = false;
  spawnConfetti(state, 90, PITCH.x + 100, PITCH.x + PITCH.w - 100);
  if (scoringTeam === 'red') {
    setBanner(state, TEXT.goalRed, 'MERAH ' + state.score.red + ' — ' + state.score.blue + ' BIRU', 2.4);
    setAction(state, TEXT.goalRed, 2.4);
  } else {
    setBanner(state, TEXT.goalBlue, 'MERAH ' + state.score.red + ' — ' + state.score.blue + ' BIRU', 2.4);
    setAction(state, TEXT.goalBlue, 2.4);
  }
}

function endMatch(state) {
  state.phase = 'fulltime';
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.owner = null;
  const won = state.score.red > state.score.blue;
  const drew = state.score.red === state.score.blue;
  for (const p of state.players) p.celebrate = p.team === 'red' && won;
  state.crowd = 1;
  spawnConfetti(state, 160, PITCH.x + 40, PITCH.x + PITCH.w - 40);
  const title = won
    ? 'FULL TIME — YOU WIN ' + state.score.red + '-' + state.score.blue
    : drew
      ? 'FULL TIME — DRAW ' + state.score.red + '-' + state.score.blue
      : 'FULL TIME — BIRU WIN ' + state.score.blue + '-' + state.score.red;
  setBanner(state, title, 'MERAH ' + state.score.red + ' — ' + state.score.blue + ' BIRU  •  ' + TEXT.playAgain, 999);
  setAction(state, won ? TEXT.fullTimeAction : title, 999);
}

export function playAgain(state) {
  const fresh = createFreshState();
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
}

// --- AI -----------------------------------------------------------------

function aiThink(state, p, dt) {
  const ball = state.ball;
  const dir = p.team === 'red' ? 1 : -1;
  const ownGoal = goalCentre(p.team === 'red' ? 'blue' : 'red');
  const defendGoal = goalCentre(p.team);
  const cy = PITCH.y + PITCH.h / 2;
  p.thinkCd -= dt;

  // Goalkeeper: hold the line, track the ball, dive at fast shots.
  if (p.role === 'gk') {
    const ballComing = ball.owner === null && Math.hypot(ball.vx, ball.vy) > 380 &&
      Math.sign(ball.vx) === -dir;
    const targetX = p.home.x + dir * 14;
    let targetY = clamp(ball.y, cy - GOAL.mouth / 2 + 10, cy + GOAL.mouth / 2 - 10);
    if (ballComing) {
      // Dive toward the ball's line.
      targetY = clamp(ball.y, cy - GOAL.mouth / 2, cy + GOAL.mouth / 2);
      p.dive = Math.min(1, p.dive + dt * 6);
      moveToward(p, targetX + dir * 10, targetY, 430, dt);
    } else {
      p.dive = Math.max(0, p.dive - dt * 3);
      moveToward(p, targetX, targetY, 190, dt);
    }
    clampPlayer(p);
    return;
  }

  const hasBall = ball.owner === p;
  const teamHasBall = ball.owner && ball.owner.team === p.team;
  const loose = ball.owner === null;

  if (hasBall) {
    // Dribble upfield; pass if a defender closes in, shoot when close.
    const goalDist = dist(p.x, p.y, ownGoal.x, ownGoal.y);
    let nearestOpp = Infinity;
    for (const opp of state.players) {
      if (opp.team !== p.team) nearestOpp = Math.min(nearestOpp, dist(opp.x, opp.y, p.x, p.y));
    }
    if (goalDist < 300 && p.thinkCd <= 0) {
      doShoot(state, p);
      p.thinkCd = 1.2;
      return;
    }
    if (nearestOpp < 70 && p.thinkCd <= 0) {
      doPass(state, p);
      p.thinkCd = 1.0;
      return;
    }
    moveToward(p, ownGoal.x - dir * 60, clamp(p.y + (cy - p.y) * 0.2, PITCH.y + 60, PITCH.y + PITCH.h - 60), BASE_SPEED * CARRY_MULT, dt);
    clampPlayer(p);
    return;
  }

  if (teamHasBall) {
    // Support run: push upfield and spread out.
    const tx = clamp(p.home.x + dir * 190, PITCH.x + 60, PITCH.x + PITCH.w - 60);
    const ty = p.home.y + (p.num === 7 || p.num === 8 ? -70 : 70) * 0 + (p.home.y - cy) * 0.4;
    moveToward(p, tx, ty, BASE_SPEED * 0.8, dt);
    clampPlayer(p);
    return;
  }

  // Defending or loose ball: nearest presses, the other covers goal-side.
  const mates = state.players.filter((q) => q.team === p.team && q.role !== 'gk');
  const nearest = mates.reduce((a, b) =>
    dist(a.x, a.y, ball.x, ball.y) < dist(b.x, b.y, ball.x, ball.y) ? a : b);
  if (nearest === p) {
    moveToward(p, ball.x, ball.y, BASE_SPEED * 1.02, dt);
  } else {
    const tx = ball.x - dir * 130;
    const ty = clamp(ball.y + (p.home.y - ball.y) * 0.4, PITCH.y + 60, PITCH.y + PITCH.h - 60);
    moveToward(p, tx, ty, BASE_SPEED * 0.85, dt);
  }
  clampPlayer(p);
}

// --- main step ------------------------------------------------------------

export function step(state, dt, input) {
  state.animT += dt;
  if (state.phase === 'fulltime') {
    updateConfetti(state, dt);
    state.crowd = Math.min(1, state.crowd + dt * 0.2);
    return;
  }

  // Clock runs only while the ball is live.
  if (state.phase === 'play') {
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      endMatch(state);
      return;
    }
  }

  if (state.phase === 'goal') {
    state.goalTimer -= dt;
    state.goalFlash = Math.max(0, state.goalFlash - dt * 0.8);
    updateConfetti(state, dt);
    if (state.goalTimer <= 0) {
      state.phase = 'play';
      state.banner = null;
      resetPositions(state, state.score.red > state.score.blue ? 'blue' : 'red');
      setAction(state, TEXT.kickoff, 2.5);
    }
    return;
  }

  const ball = state.ball;

  // Controlled red player follows the input.
  const controlled = state.players[state.controlledIdx];
  if (controlled && ball.owner !== controlled) {
    let mx = 0;
    let my = 0;
    if (input) {
      if (input.left) mx -= 1;
      if (input.right) mx += 1;
      if (input.up) my -= 1;
      if (input.down) my += 1;
    }
    const len = Math.hypot(mx, my) || 1;
    const wantSprint = !!(input && input.sprint) && (mx !== 0 || my !== 0);
    controlled.sprinting = wantSprint && controlled.stamina > 1;
    let speed = BASE_SPEED;
    if (controlled.sprinting) speed *= SPRINT_MULT;
    if (controlled.stamina < 15) speed *= TIRED_MULT;
    controlled.x += (mx / len) * speed * dt;
    controlled.y += (my / len) * speed * dt;
    clampPlayer(controlled);
    if (controlled.sprinting) {
      controlled.stamina = Math.max(0, controlled.stamina - 30 * dt);
      if (controlled.stamina <= 0) setAction(state, TEXT.tired, 1.4);
    } else {
      controlled.stamina = Math.min(100, controlled.stamina + 15 * dt);
    }
  } else if (controlled) {
    // Ball carrier: dribble with the input, slightly slower.
    let mx = 0;
    let my = 0;
    if (input) {
      if (input.left) mx -= 1;
      if (input.right) mx += 1;
      if (input.up) my -= 1;
      if (input.down) my += 1;
    }
    const len = Math.hypot(mx, my) || 1;
    const wantSprint = !!(input && input.sprint) && (mx !== 0 || my !== 0);
    controlled.sprinting = wantSprint && controlled.stamina > 1;
    let speed = BASE_SPEED * CARRY_MULT;
    if (controlled.sprinting) speed *= SPRINT_MULT;
    if (controlled.stamina < 15) speed *= TIRED_MULT;
    controlled.x += (mx / len) * speed * dt;
    controlled.y += (my / len) * speed * dt;
    clampPlayer(controlled);
    if (controlled.sprinting) controlled.stamina = Math.max(0, controlled.stamina - 30 * dt);
    else controlled.stamina = Math.min(100, controlled.stamina + 15 * dt);
  }

  // AI runs for everyone except the controlled player.
  for (const p of state.players) {
    if (p === controlled) continue;
    aiThink(state, p, dt);
  }

  // Ball: carried, flying, or loose.
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + (o.team === 'red' ? 27 : -27);
    ball.y = o.y + 8;
    ball.trail = [];
    // Tackle: an opponent close to the carrier can win it (cooldown-gated).
    for (const opp of state.players) {
      if (opp.team === o.team || opp.role === 'gk') continue;
      opp.tackleCd -= dt;
      if (opp.tackleCd <= 0 && dist(opp.x, opp.y, ball.x, ball.y) < 26) {
        opp.tackleCd = 1.4;
        givePossession(state, opp);
        setAction(state, 'DIREBUT! RANGKAI ULANG UMPANMU!', 1.8);
        break;
      }
    }
  } else {
    const result = stepBall(ball, dt);
    if (result === 'goal-red') onGoal(state, 'red');
    else if (result === 'goal-blue') onGoal(state, 'blue');
    else {
      // A super shot bends past everyone until it slows down.
      const speed = Math.hypot(ball.vx, ball.vy);
      if (ball.superShot && speed < 300) ball.superShot = false;
      // Who may trap a loose ball:
      // - the intended receiver of a pass, anywhere along its flight;
      // - anyone, once the ball has travelled 130px from the kick and
      //   slowed below a bullet (a real interception on the passing lane);
      // - a shot with no receiver: only a diving goalkeeper may stop it.
      // The passer can never re-trap their own kick at their feet, and a
      // presser standing on the passer cannot steal a pass as it leaves.
      const kickedDist = ball.kickX === null
        ? Infinity
        : dist(ball.x, ball.y, ball.kickX, ball.kickY);
      let catcher = null;
      if (ball.superShot) {
        catcher = null;
      } else if (ball.passTarget && dist(ball.x, ball.y, ball.passTarget.x, ball.passTarget.y) < 34) {
        catcher = ball.passTarget;
      } else if (kickedDist > 130 && speed < 420) {
        catcher = nearestToBall(state.players, ball, 30);
      } else if (ball.passTarget === null && speed > 420) {
        const keepers = state.players.filter((p) => p.role === 'gk');
        catcher = nearestToBall(keepers, ball, 26);
      }
      if (catcher) {
        const wasPass = ball.passTeam !== null;
        const passTeam = ball.passTeam;
        givePossession(state, catcher);
        if (wasPass && passTeam === catcher.team) {
          state.chain++;
          state.chainTeam = catcher.team;
          if (state.chain === 1) setAction(state, TEXT.pass1, 1.8);
          else if (state.chain === 2) setAction(state, TEXT.pass2, 1.8);
          else if (state.chain >= 3) {
            state.chain = 3;
            setAction(state, TEXT.pass3, 2.2);
            setBanner(state, TEXT.chainReady, 'TEMBAK SEKARANG — SPACE / KLIK GAWANG!', 1.8);
          }
          state.crowd = Math.min(1, state.crowd + 0.12);
        }
      }
    }
  }

  separatePlayers(state.players);
  for (const p of state.players) clampPlayer(p);
  state.goalFlash = Math.max(0, state.goalFlash - dt * 0.5);
  state.crowd = Math.max(0.2, state.crowd - dt * 0.01);
  updateConfetti(state, dt);
  if (state.banner && state.animT > state.banner.until) state.banner = null;
}

function updateConfetti(state, dt) {
  for (const c of state.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 60 * dt;
    c.rot += c.vr * dt;
  }
  state.confetti = state.confetti.filter((c) => c.y < PITCH.y + PITCH.h + 40);
}

// The controlled player acts: pass to a mate, or shoot when close to goal
// or when the super shot is armed. Returns what happened.
export function actWithBall(state) {
  const controlled = state.players[state.controlledIdx];
  if (state.ball.owner !== controlled) return 'none';
  const goal = goalCentre('red');
  const goalDist = dist(controlled.x, controlled.y, goal.x, goal.y);
  const superReady = state.chain >= 3 && state.chainTeam === 'red';
  if (superReady || goalDist < 330) {
    doShoot(state, controlled);
    return superReady ? 'super-shot' : 'shoot';
  }
  doPass(state, controlled);
  return 'pass';
}

// Click: pass toward the click, or shoot if the click is near the goal.
export function actAtPoint(state, x, y) {
  const controlled = state.players[state.controlledIdx];
  if (state.ball.owner !== controlled) return 'none';
  const goal = goalCentre('red');
  if (dist(x, y, goal.x, goal.y) < 190 || state.chain >= 3) {
    doShoot(state, controlled);
    return 'shoot';
  }
  // Pass toward the click: pick the teammate nearest that point.
  const mates = state.players.filter((p) => p.team === 'red' && p !== controlled);
  let best = mates[0];
  let bestD = Infinity;
  for (const m of mates) {
    const d = dist(m.x, m.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = m;
    }
  }
  const ball = state.ball;
  const d = dist(controlled.x, controlled.y, best.x, best.y);
  ball.vx = ((best.x - controlled.x) / d) * PASS_SPEED;
  ball.vy = ((best.y - controlled.y) / d) * PASS_SPEED;
  ball.owner = null;
  ball.passTeam = 'red';
  ball.passFrom = controlled;
  ball.passTarget = best;
  ball.kickX = controlled.x;
  ball.kickY = controlled.y;
  state.stats.passes++;
  return 'pass';
}
