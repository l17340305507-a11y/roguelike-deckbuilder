// The creatures of the drowned observatory and what they intend to do.
//
// A move is one telegraphed intention:
//   { kind:'attack', amount, hits }   strike the tidecaller
//   { kind:'block', amount }          raise a shell of block
//   { kind:'buff', strength }         grow stronger
//   { kind:'debuff', weak/vuln/poison } curse the tidecaller
//   { kind:'attackDebuff', amount, weak } bite and curse at once
// Weights steer how often each move is chosen; the same buff never
// repeats three turns running, so intents stay readable and fair.

export const ENEMIES = {
  gloomEel: {
    name: 'Gloom Eel', hp: [24, 30], art: 'eel', scale: 1, tint: '#3fa7a0',
    moves: [
      { kind: 'attack', amount: 7, weight: 5 },
      { kind: 'attack', amount: 4, hits: 2, weight: 3 },
      { kind: 'debuff', weak: 1, weight: 2 },
    ],
  },
  barnacleBrute: {
    name: 'Barnacle Brute', hp: [38, 46], art: 'brute', scale: 1.12, tint: '#8a7f5c',
    moves: [
      { kind: 'attack', amount: 10, weight: 4 },
      { kind: 'block', amount: 9, weight: 3 },
      { kind: 'buff', strength: 2, weight: 2 },
    ],
  },
  lanternWisp: {
    name: 'Lantern Wisp', hp: [18, 23], art: 'wisp', scale: 0.86, tint: '#ffd166',
    moves: [
      { kind: 'attack', amount: 6, weight: 4 },
      { kind: 'debuff', vuln: 1, weight: 3 },
      { kind: 'buff', strength: 1, weight: 2 },
    ],
  },
  reefStalker: {
    name: 'Reef Stalker', hp: [30, 37], art: 'crab', scale: 1.02, tint: '#e07a5f',
    moves: [
      { kind: 'attack', amount: 8, weight: 4 },
      { kind: 'attackDebuff', amount: 5, weak: 1, weight: 3 },
      { kind: 'block', amount: 7, weight: 2 },
    ],
  },
  choirJelly: {
    name: 'Choir Jelly', hp: [26, 33], art: 'jelly', scale: 1, tint: '#c39bd3',
    moves: [
      { kind: 'attack', amount: 5, hits: 2, weight: 4 },
      { kind: 'debuff', poison: 2, weight: 3 },
      { kind: 'buff', strength: 1, weight: 2 },
    ],
  },
  pearlLeech: {
    name: 'Pearl Leech', hp: [22, 28], art: 'leech', scale: 0.94, tint: '#f2d5e0',
    moves: [
      { kind: 'attack', amount: 6, weight: 5 },
      { kind: 'debuff', poison: 3, weight: 3 },
      { kind: 'block', amount: 6, weight: 2 },
    ],
  },
  sunkenKnight: {
    name: 'Sunken Knight', hp: [44, 54], art: 'knight', scale: 1.1, tint: '#7d8ca3',
    moves: [
      { kind: 'attack', amount: 11, weight: 4 },
      { kind: 'attack', amount: 6, hits: 2, weight: 3 },
      { kind: 'block', amount: 11, weight: 3 },
      { kind: 'buff', strength: 2, weight: 1 },
    ],
  },
  stormHarpy: {
    name: 'Storm Harpy', hp: [34, 42], art: 'harpy', scale: 1.04, tint: '#6fb7ff',
    moves: [
      { kind: 'attack', amount: 9, weight: 4 },
      { kind: 'attackDebuff', amount: 6, vuln: 1, weight: 3 },
      { kind: 'buff', strength: 2, weight: 2 },
    ],
  },
  // ---- elites ----
  abyssDuelist: {
    name: 'Abyssal Duelist', hp: [78, 88], art: 'duelist', scale: 1.22, tint: '#4ecdc4', elite: true,
    moves: [
      { kind: 'attack', amount: 13, weight: 4 },
      { kind: 'attack', amount: 7, hits: 3, weight: 3 },
      { kind: 'block', amount: 14, weight: 2 },
      { kind: 'buff', strength: 2, weight: 2 },
    ],
  },
  motherBarnacle: {
    name: 'Mother Barnacle', hp: [92, 104], art: 'mother', scale: 1.3, tint: '#a3b18a', elite: true,
    moves: [
      { kind: 'attack', amount: 12, weight: 4 },
      { kind: 'debuff', poison: 3, weak: 1, weight: 3 },
      { kind: 'block', amount: 16, weight: 3 },
      { kind: 'buff', strength: 2, weight: 1 },
    ],
  },
  // ---- the boss who ends the run ----
  drownedCrown: {
    name: 'Vesskar, the Drowned Crown', hp: [148, 148], art: 'crown', scale: 1.3, tint: '#ffc857', boss: true,
    moves: [
      { kind: 'attack', amount: 14, weight: 4 },
      { kind: 'attack', amount: 7, hits: 3, weight: 3 },
      { kind: 'attackDebuff', amount: 10, weak: 1, vuln: 1, weight: 3 },
      { kind: 'block', amount: 18, weight: 2 },
      { kind: 'buff', strength: 3, weight: 2 },
    ],
  },
};

const EARLY = ['gloomEel', 'lanternWisp', 'pearlLeech', 'reefStalker'];
const MID = ['barnacleBrute', 'choirJelly', 'reefStalker', 'stormHarpy', 'gloomEel'];
const LATE = ['sunkenKnight', 'stormHarpy', 'choirJelly', 'barnacleBrute'];
const ELITES = ['abyssDuelist', 'motherBarnacle'];

/** The enemy ids waiting in a room, scaled by how deep the run has gone. */
export function encounterFor(floor, roomType, rng) {
  if (roomType === 'boss') return ['drownedCrown', 'lanternWisp'];
  if (roomType === 'elite') {
    const elite = rng.pick(ELITES);
    return floor >= 8 && rng.chance(0.6) ? [elite, rng.pick(MID)] : [elite];
  }
  const pool = floor <= 2 ? EARLY : floor <= 6 ? MID : LATE;
  if (floor === 0) return [rng.pick(EARLY)];
  const count = rng.weighted([[1, 3], [2, 6], [3, 2]]);
  const group = [];
  for (let i = 0; i < count; i += 1) group.push(rng.pick(pool));
  // Three sturdy foes at once is a wall, not a fight: cap the total bulk.
  const bulk = group.reduce((sum, id) => sum + ENEMIES[id].hp[1], 0);
  if (bulk > 105) group.pop();
  return group;
}

/** Short label and icon key for a telegraphed intent. */
export function intentLabel(move, strength = 0) {
  if (!move) return { icon: 'question', text: '?' };
  if (move.kind === 'attack' || move.kind === 'attackDebuff') {
    const per = move.amount + strength;
    return { icon: 'sword', text: move.hits > 1 ? `${per}×${move.hits}` : `${per}` };
  }
  if (move.kind === 'block') return { icon: 'shield', text: `${move.amount}` };
  if (move.kind === 'buff') return { icon: 'up', text: `+${move.strength}` };
  return { icon: 'skull', text: 'Curse' };
}

/** One-line explanation of an intent, shown on hover. */
export function intentText(enemy) {
  const move = enemy.intent;
  if (!move) return '';
  const name = enemy.name;
  if (move.kind === 'attack') {
    const per = move.amount + enemy.strength;
    return move.hits > 1
      ? `${name} intends to attack for ${per} damage ${move.hits} times.`
      : `${name} intends to attack for ${per} damage.`;
  }
  if (move.kind === 'attackDebuff') return `${name} intends to attack for ${move.amount + enemy.strength} and curse you.`;
  if (move.kind === 'block') return `${name} intends to gain ${move.amount} Block.`;
  if (move.kind === 'buff') return `${name} intends to gain ${move.strength} Strength.`;
  return `${name} intends to curse you with a debuff.`;
}
