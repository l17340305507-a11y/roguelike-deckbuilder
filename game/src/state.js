// Run state for Tidebound Sigils: the branching room map, the
// tidecaller's deck/relics/potions, and everything a room offers
// (card rewards, shops, rests, events and treasure).

import { Rng } from './rng.js';
import { CARDS, POTIONS, RELICS, REWARD_POOL, STARTER_DECK, makeCard } from './cards.js';

export const MAP_FLOORS = 12; // floors 0..11, then the boss on floor 12
export const ROOM_INFO = {
  battle: { icon: 'sword', label: 'Battle', color: '#ff9e6d' },
  elite: { icon: 'skull', label: 'Elite', color: '#ff6d8a' },
  rest: { icon: 'flame', label: 'Rest', color: '#7fd4c1' },
  shop: { icon: 'coin', label: 'Shop', color: '#ffd166' },
  event: { icon: 'question', label: 'Event', color: '#c39bd3' },
  treasure: { icon: 'chest', label: 'Treasure', color: '#ffc857' },
  boss: { icon: 'crown', label: 'BOSS', color: '#ff5d5d' },
};

/** A fresh run: full health, starter deck, one potion, a new map. */
export function newRun(seed) {
  const rng = new Rng(seed);
  const run = {
    seed: String(seed),
    rng,
    hp: 80,
    maxHp: 80,
    gold: 60,
    deck: STARTER_DECK.map((id) => makeCard(id)),
    relics: [],
    potions: ['mend', null, null],
    map: generateMap(rng),
    floor: -1,
    currentNode: null,
    combat: null,
    reward: null,
    shop: null,
    event: null,
    finished: false,
    won: false,
    stats: { fights: 0, elites: 0, cardsPlayed: 0, damageDealt: 0, goldEarned: 0, rooms: 0 },
  };
  return run;
}

/**
 * The room map: twelve floors of branching rooms rising to the boss.
 * Each room links to one or two rooms on the floor above, and every
 * room above is reachable from somewhere below, so no path dead-ends.
 */
export function generateMap(rng) {
  const floors = [];
  for (let floor = 0; floor < MAP_FLOORS; floor += 1) {
    const count = floor === 0 ? 3 : rng.weighted([[3, 5], [4, 5]]);
    const nodes = [];
    for (let col = 0; col < count; col += 1) {
      nodes.push({
        id: `f${floor}c${col}`,
        floor,
        col,
        x: count === 1 ? 0.5 : 0.12 + (0.76 * col) / (count - 1) + rng.range(-0.03, 0.03),
        type: roomTypeFor(floor, rng),
        next: [],
        visited: false,
      });
    }
    floors.push(nodes);
  }
  // Guarantee a rest on the last floor before the boss and a treasure midway.
  floors[MAP_FLOORS - 1][rng.int(0, floors[MAP_FLOORS - 1].length - 1)].type = 'rest';
  floors[5][rng.int(0, floors[5].length - 1)].type = 'treasure';
  const boss = { id: 'boss', floor: MAP_FLOORS, col: 0, x: 0.5, type: 'boss', next: [], visited: false };
  floors.push([boss]);

  for (let floor = 0; floor < floors.length - 1; floor += 1) {
    const here = floors[floor];
    const above = floors[floor + 1];
    for (const node of here) {
      const sorted = above.slice().sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next.push(sorted[0].id);
      if (sorted[1] && rng.chance(0.55)) node.next.push(sorted[1].id);
    }
    // Any room above nobody can reach gets a link from its nearest neighbour.
    for (const target of above) {
      if (!here.some((node) => node.next.includes(target.id))) {
        const nearest = here.slice().sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
        nearest.next.push(target.id);
      }
    }
  }
  return floors;
}

function roomTypeFor(floor, rng) {
  if (floor === 0) return 'battle';
  if (floor === 1) return rng.weighted([['battle', 7], ['event', 2], ['shop', 1]]);
  const pairs = [['battle', 46], ['event', 14], ['rest', 12], ['shop', 10], ['treasure', 4]];
  if (floor >= 3) pairs.push(['elite', 14]);
  return rng.weighted(pairs);
}

/** Every node on the map, flattened. */
export function allNodes(run) {
  return run.map.flat();
}

/** Look a node up by id. */
export function nodeById(run, id) {
  return allNodes(run).find((node) => node.id === id) || null;
}

/** Rooms the player may enter next: floor 0 at first, then linked rooms. */
export function reachableNodes(run) {
  if (!run.currentNode) return run.map[0].slice();
  const current = nodeById(run, run.currentNode);
  if (!current) return [];
  return current.next.map((id) => nodeById(run, id)).filter(Boolean);
}

/** Move into a room; returns its type so the caller can open the screen. */
export function enterNode(run, node) {
  node.visited = true;
  run.currentNode = node.id;
  run.floor = node.floor;
  run.stats.rooms += 1;
  return node.type;
}

/** Add a relic, applying any one-off effect it carries. */
export function gainRelic(run, id) {
  if (!id || run.relics.includes(id)) return false;
  run.relics.push(id);
  if (id === 'bloodKelp') {
    run.maxHp += 12;
    run.hp += 12;
  }
  return true;
}

/** A relic the run does not own yet, or null when the shelf is empty. */
export function randomRelic(run) {
  const left = Object.keys(RELICS).filter((id) => !run.relics.includes(id));
  return left.length ? run.rng.pick(left) : null;
}

/** Roll one reward card id; elites and the boss skew rarer. */
export function rollRewardCard(run, roomType) {
  const roll = run.rng.next();
  const rareAt = roomType === 'elite' ? 0.82 : roomType === 'boss' ? 0.6 : 0.94;
  const uncommonAt = roomType === 'elite' ? 0.45 : 0.68;
  const rarity = roll >= rareAt ? 'rare' : roll >= uncommonAt ? 'uncommon' : 'common';
  return run.rng.pick(REWARD_POOL[rarity]);
}

/**
 * What a won fight pays out: gold, a choice of three cards, and after
 * an elite a relic; sometimes a potion washes up too.
 */
export function makeReward(run, roomType) {
  const base = roomType === 'boss' ? 120 : roomType === 'elite' ? run.rng.int(45, 65) : run.rng.int(16, 30);
  const gold = Math.round(base * (run.relics.includes('gildedHook') ? 1.3 : 1));
  const cards = [];
  while (cards.length < 3) {
    const id = rollRewardCard(run, roomType);
    if (!cards.includes(id)) cards.push(id);
  }
  return {
    gold,
    cards,
    relic: roomType === 'elite' || roomType === 'boss' ? randomRelic(run) : null,
    potion: run.rng.chance(0.35) ? run.rng.pick(Object.keys(POTIONS)) : null,
    roomType,
  };
}

/** Stock a shop: five cards, a relic, two potions and a card-removal. */
export function makeShop(run) {
  const discount = run.relics.includes('luckyDoubloon') ? 0.75 : 1;
  const price = (n) => Math.max(5, Math.round(n * discount));
  const cardIds = [];
  while (cardIds.length < 5) {
    const id = rollRewardCard(run, 'shop');
    if (!cardIds.includes(id)) cardIds.push(id);
  }
  return {
    cards: cardIds.map((id) => ({
      id,
      sold: false,
      price: price(CARDS[id].rarity === 'rare' ? 150 : CARDS[id].rarity === 'uncommon' ? 95 : 55),
    })),
    relic: randomRelic(run),
    relicPrice: price(160),
    relicSold: false,
    potions: run.rng.sample(Object.keys(POTIONS), 2).map((id) => ({ id, sold: false, price: price(45) })),
    removePrice: price(75),
    removed: false,
  };
}

export const EVENTS = [
  {
    id: 'sunkenShrine',
    title: 'The Sunken Shrine',
    text: 'A shrine of black coral hums with a tide-song. Offerings of old gold glitter in its bowl, and the water around it feels strangely kind.',
    choices: [
      { label: 'Pray at the shrine', detail: 'Heal 14 HP', apply: (run) => { run.hp = Math.min(run.maxHp, run.hp + 14); return 'Warmth spreads through you. Healed 14 HP.'; } },
      { label: 'Take the offerings', detail: 'Gain 70 gold, lose 6 HP', apply: (run) => { run.gold += 70; run.hp = Math.max(1, run.hp - 6); return 'The song turns sour, but your purse is heavy. +70 gold, -6 HP.'; } },
      { label: 'Leave it be', detail: 'Nothing happens', apply: () => 'You swim on, unhurried.' },
    ],
  },
  {
    id: 'drownedLibrary',
    title: 'The Drowned Library',
    text: 'Waterlogged tomes drift between shelves of bone. One sigil-page still glows, legible and hungry to be learned.',
    choices: [
      { label: 'Study the glowing page', detail: 'Add a random uncommon card', apply: (run) => { const id = run.rng.pick(REWARD_POOL.uncommon); run.deck.push(makeCard(id)); return `You learn ${CARDS[id].name}. It joins your deck.`; } },
      { label: 'Rest among the shelves', detail: 'Heal 10 HP', apply: (run) => { run.hp = Math.min(run.maxHp, run.hp + 10); return 'Quiet, for once. Healed 10 HP.'; } },
      { label: 'Burn the page for light', detail: 'Gain 40 gold', apply: (run) => { run.gold += 40; return 'It burns blue and long. +40 gold from salvaged gilt.'; } },
    ],
  },
  {
    id: 'mirrorPool',
    title: 'The Mirror Pool',
    text: 'Your reflection in the still pool is holding a card you do not own, and smiling a half-second before you do.',
    choices: [
      { label: 'Trade reflections', detail: 'Upgrade a random card', apply: (run) => { const plain = run.deck.filter((c) => !c.up); if (!plain.length) return 'Your reflection shrugs. Nothing to upgrade.'; const card = run.rng.pick(plain); card.up = true; return `${CARDS[card.id].name} is upgraded.`; } },
      { label: 'Shatter the pool', detail: 'Lose 5 HP, gain a relic', apply: (run) => { run.hp = Math.max(1, run.hp - 5); const id = randomRelic(run); if (id) gainRelic(run, id); return id ? `Shards everywhere. You claim the ${RELICS[id].name}. -5 HP.` : 'Only shards. -5 HP.'; } },
      { label: 'Walk away', detail: 'Nothing happens', apply: () => 'The reflection waves goodbye first.' },
    ],
  },
  {
    id: 'wreckedBell',
    title: 'The Wrecked Bell',
    text: 'A ship bell the size of a house rests in the silt. Something valuable is wedged in its throat, past a curtain of stinging anemones.',
    choices: [
      { label: 'Reach in bare-handed', detail: 'Lose 8 HP, gain 90 gold', apply: (run) => { run.hp = Math.max(1, run.hp - 8); run.gold += 90; return 'It stings like fire. Worth it. +90 gold, -8 HP.'; } },
      { label: 'Ring it once', detail: 'Gain a potion, heal 6 HP', apply: (run) => { const slot = run.potions.indexOf(null); const id = run.rng.pick(Object.keys(POTIONS)); if (slot >= 0) run.potions[slot] = id; run.hp = Math.min(run.maxHp, run.hp + 6); return `The toll rolls through the deep. ${slot >= 0 ? `You gain a ${POTIONS[id].name}.` : 'Your belt is full.'} Healed 6 HP.`; } },
      { label: 'Leave the bell silent', detail: 'Nothing happens', apply: () => 'Some bells are better un-rung.' },
    ],
  },
];

/** Pick an event for this room. */
export function makeEvent(run) {
  const event = run.rng.pick(EVENTS);
  return { ...event, resolved: null };
}
