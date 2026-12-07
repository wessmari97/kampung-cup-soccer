// Kampung Cup: Super Shot Soccer — layout, palette, and all on-screen text.
// One job: the single source of truth for sizes, colours, and wording so the
// renderer and the screenshot autopilot can never disagree about a label.
export const VIEW = { width: 1280, height: 800 };

// Top HUD bar (0..72), crowd stands (76..108 and 664..696), pitch, bottom bar.
export const HUD = { height: 72 };
export const BOTTOM = { y: 700, height: 100 };
export const PITCH = { x: 40, y: 112, w: 1200, h: 548 };
export const GOAL = { mouth: 140, depth: 20, post: 6 };
export const MATCH_SECONDS = 120;
export const PLAYER_R = 16;
export const BALL_R = 9;

export const COLORS = {
  hud: '#0b2239',
  hudEdge: '#ffd23f',
  pitchA: '#2fae4e',
  pitchB: '#28a047',
  line: '#ffffff',
  red: '#e63946',
  redDark: '#9d1c26',
  blue: '#2563eb',
  blueDark: '#173a8a',
  gold: '#ffd23f',
  goldDark: '#b8860b',
  ball: '#ffffff',
  text: '#ffffff',
  muted: '#bcd6e8',
  crowd: ['#f4d35e', '#ee964b', '#f95738', '#7bd389', '#8ecae6', '#ffafcc', '#c77dff', '#ffffff'],
};

export const TEXT = {
  title: 'KAMPUNG CUP',
  subtitle: 'STREET SOCCER 3v3',
  goalLine: 'GOAL: UNGGUL SAAT FULL TIME = MENANG',
  rules: '1 REBUT BOLA    2 UMPAN ×3 → SUPER SHOT    3 CETAK GOL SEBELUM 0:00',
  controls: 'WASD / PANAH GERAK  •  SPACE UMPAN / TEMBAK  •  SHIFT SPRINT  •  KLIK UMPAN / TEMBAK',
  twist: 'THE TWIST: 3 PASSES = SUPER SHOT',
  chainLabel: 'PASS CHAIN',
  chainReady: 'SUPER SHOT READY!',
  stamina: 'STAMINA',
  kickoff: 'KICK-OFF! REBUT BOLA — RANGKAI 3 UMPAN!',
  pass1: 'PASS! CHAIN 1/3',
  pass2: 'PASS! CHAIN 2/3 — SATU LAGI!',
  pass3: 'PASS! CHAIN 3/3 — SUPER SHOT SIAP!',
  superShot: 'SUPER SHOT!',
  superShotSub: 'BOLA EMAS MELUNCUR — KIPER TAK MUNGKIN MENANGKAPNYA!',
  goalRed: 'GOAL! MERAH CETAK GOL!',
  goalBlue: 'GOL BIRU — BALAS SEGERA!',
  fullTimeWin: 'FULL TIME — YOU WIN 2-1',
  fullTimeSub: 'MERAH 2 — 1 BIRU  •  MAIN LAGI? TEKAN R',
  fullTimeAction: 'FULL TIME! KAMPUNG CUP JUARA: MERAH!',
  tired: 'STAMINA HABIS — JANGAN SPRINT TERUS!',
  shootHint: 'SPACE = TEMBAK KE GAWANG!',
  youAre: 'KAMU',
  redName: 'MERAH',
  blueName: 'BIRU',
  timeLabel: 'WAKTU',
  playAgain: 'TEKAN R UNTUK MAIN LAGI',
};

// Kick-off formation: red attacks right, blue attacks left. Numbers are
// shirt numbers; the controlled player is always a red outfielder.
export const FORMATION = {
  red: [
    { role: 'gk', num: 1, x: 92, y: 386 },
    { role: 'out', num: 7, x: 330, y: 290 },
    { role: 'out', num: 9, x: 330, y: 482 },
  ],
  blue: [
    { role: 'gk', num: 1, x: 1188, y: 386 },
    { role: 'out', num: 8, x: 950, y: 290 },
    { role: 'out', num: 10, x: 950, y: 482 },
  ],
};

export function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
