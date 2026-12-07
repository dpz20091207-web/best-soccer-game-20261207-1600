// config.js — pitch geometry, team identities, formations and tuning constants.
export const VIEW = { width: 1280, height: 720 };
export const PITCH = { x: 118, y: 128, width: 1044, height: 500 };
export const GOAL = { mouth: 118, depth: 36, postRadius: 5, barHeight: 46 };
export const BALL_RADIUS = 9;
export const PLAYER_RADIUS = 13;

export const TEAMS = [
  {
    id: 'harbor', name: 'Harbor Lights', short: 'HAR', attackDir: 1,
    shirt: '#0fb5c9', shirtDark: '#07879b', stripe: '#ffffff', shorts: '#0b2a4a',
    socks: '#ffffff', keeper: '#ffd23f', banner: '#0b3b57',
  },
  {
    id: 'neon', name: 'Neon Rovers', short: 'NEO', attackDir: -1,
    shirt: '#f43f5e', shirtDark: '#be123c', stripe: '#1f2430', shorts: '#1f2430',
    socks: '#f43f5e', keeper: '#7c3aed', banner: '#3b0a24',
  },
];

// 7-a-side shape in pitch fractions, x measured from each team's own goal.
export const FORMATION = [
  { role: 'GK', fx: 0.035, fy: 0.50, number: 1 },
  { role: 'DF', fx: 0.20, fy: 0.24, number: 4 },
  { role: 'DF', fx: 0.17, fy: 0.52, number: 5 },
  { role: 'DF', fx: 0.20, fy: 0.78, number: 6 },
  { role: 'MF', fx: 0.40, fy: 0.34, number: 8 },
  { role: 'MF', fx: 0.40, fy: 0.68, number: 10 },
  { role: 'FW', fx: 0.58, fy: 0.50, number: 9 },
];

export const PLAYER_NAMES = [
  ['Moss', 'Pell', 'Ivo', 'Rune', 'Tamsin', 'Okafor', 'Vale'],
  ['Sable', 'Kite', 'Marlowe', 'Juno', 'Ferro', 'Alba', 'Dusk'],
];

export const SKIN_TONES = ['#f2c79b', '#d99e6a', '#a96b3f', '#7c4a2d', '#e8b48a', '#8d5a36', '#c98a5a'];
export const HAIR_TONES = ['#201812', '#3a2617', '#6b4423', '#111111', '#8a6a3b', '#2b2b2b', '#4a2f1d'];

export const TUNING = {
  walkSpeed: 168,
  sprintSpeed: 252,
  aiSpeed: 176,
  ballFriction: 0.62,
  passSpeed: 520,
  shotSpeed: 640,
  gravity: 900,
  staminaDrain: 0.24,
  staminaRegen: 0.13,
};

export function pitchPoint(fx, fy) {
  return { x: PITCH.x + fx * PITCH.width, y: PITCH.y + fy * PITCH.height };
}

export function homeSpot(teamIndex, slot) {
  const dir = TEAMS[teamIndex].attackDir;
  const fx = dir === 1 ? slot.fx : 1 - slot.fx;
  return pitchPoint(fx, slot.fy);
}

export function goalMouth(teamIndex) {
  // The goal a team defends: Harbor on the left, Neon on the right.
  const x = TEAMS[teamIndex].attackDir === 1 ? PITCH.x : PITCH.x + PITCH.width;
  return { x, y: PITCH.y + PITCH.height / 2 };
}

export function attackingGoal(teamIndex) {
  return goalMouth(1 - teamIndex);
}

export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function seededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
