// The card pool, relics and potions of Tidebound Sigils.
//
// Cards are pure data. Combat reads the effect fields:
//   dmg/hits   damage per hit and how many hits (targeted unless all:true)
//   block      block gained          draw    cards drawn
//   energy     energy gained         heal    health restored
//   selfDmg    health paid          weak/vuln/poison  status applied
//   strength   permanent strength    plated/thorns/storm/barnacles  powers
//   exhaust    removed for the fight retain  stays in hand at end of turn
// `up` holds the fields an upgraded copy overrides.

export const RARITY_COLORS = {
  starter: '#9fb7c9',
  common: '#7fd4c1',
  uncommon: '#6fb7ff',
  rare: '#ffc857',
};

export const CARDS = {
  // ---- starter deck ----
  tideSlash: { name: 'Tide Slash', cost: 1, type: 'attack', rarity: 'starter', art: 'slash', dmg: 6, up: { dmg: 9 } },
  shellGuard: { name: 'Shell Guard', cost: 1, type: 'skill', rarity: 'starter', art: 'shell', block: 6, up: { block: 9 } },
  ripCurrent: { name: 'Rip Current', cost: 1, type: 'attack', rarity: 'starter', art: 'current', dmg: 4, draw: 1, up: { dmg: 7 } },
  deepBreath: { name: 'Deep Breath', cost: 1, type: 'skill', rarity: 'starter', art: 'breath', block: 4, energy: 1, exhaust: true, up: { block: 7 } },

  // ---- common ----
  coralJab: { name: 'Coral Jab', cost: 0, type: 'attack', rarity: 'common', art: 'coral', dmg: 4, up: { dmg: 6 } },
  harpoonArc: { name: 'Harpoon Arc', cost: 1, type: 'attack', rarity: 'common', art: 'harpoon', dmg: 9, up: { dmg: 12 } },
  reefBulwark: { name: 'Reef Bulwark', cost: 1, type: 'skill', rarity: 'common', art: 'reef', block: 9, up: { block: 12 } },
  ebbFlow: { name: 'Ebb and Flow', cost: 1, type: 'skill', rarity: 'common', art: 'ebb', block: 5, draw: 1, up: { block: 8 } },
  brineNeedle: { name: 'Brine Needle', cost: 1, type: 'attack', rarity: 'common', art: 'needle', dmg: 3, poison: 3, up: { dmg: 5, poison: 4 } },
  saltWard: { name: 'Salt Ward', cost: 0, type: 'skill', rarity: 'common', art: 'salt', block: 4, up: { block: 6 } },
  undertow: { name: 'Undertow', cost: 1, type: 'attack', rarity: 'common', art: 'undertow', dmg: 7, weak: 1, up: { dmg: 9, weak: 2 } },
  lanternFlare: { name: 'Lantern Flare', cost: 1, type: 'attack', rarity: 'common', art: 'flare', dmg: 3, vuln: 2, up: { dmg: 5, vuln: 3 } },
  kelpSnare: { name: 'Kelp Snare', cost: 1, type: 'skill', rarity: 'common', art: 'kelp', weak: 2, block: 3, up: { weak: 3, block: 5 } },
  foamStep: { name: 'Foam Step', cost: 0, type: 'skill', rarity: 'common', art: 'foam', draw: 1, exhaust: true, up: { draw: 2 } },

  // ---- uncommon ----
  tridentWaltz: { name: 'Trident Waltz', cost: 2, type: 'attack', rarity: 'uncommon', art: 'trident', dmg: 5, hits: 3, up: { dmg: 7 } },
  maelstrom: { name: 'Maelstrom', cost: 2, type: 'attack', rarity: 'uncommon', art: 'maelstrom', dmg: 10, all: true, up: { dmg: 13 } },
  abyssArmor: { name: 'Abyssal Armor', cost: 2, type: 'skill', rarity: 'uncommon', art: 'armor', block: 14, up: { block: 18 } },
  secondWind: { name: 'Second Wind', cost: 1, type: 'skill', rarity: 'uncommon', art: 'wind', draw: 2, up: { draw: 3 } },
  bloodtide: { name: 'Bloodtide', cost: 1, type: 'attack', rarity: 'uncommon', art: 'blood', dmg: 15, selfDmg: 3, up: { dmg: 19 } },
  venomBloom: { name: 'Venom Bloom', cost: 1, type: 'skill', rarity: 'uncommon', art: 'venom', poison: 4, all: true, up: { poison: 6 } },
  riptideDance: { name: 'Riptide Dance', cost: 1, type: 'attack', rarity: 'uncommon', art: 'dance', dmg: 6, energy: 1, up: { dmg: 9 } },
  ironKelp: { name: 'Iron Kelp', cost: 1, type: 'power', rarity: 'uncommon', art: 'ironkelp', plated: 3, up: { plated: 4 } },
  mirrorScales: { name: 'Mirror Scales', cost: 1, type: 'power', rarity: 'uncommon', art: 'mirror', thorns: 3, block: 4, up: { thorns: 4, block: 6 } },
  starcurrent: { name: 'Starcurrent', cost: 0, type: 'skill', rarity: 'uncommon', art: 'star', draw: 2, exhaust: true, up: { cost: 0, draw: 2, retain: true } },
  galeSigil: { name: 'Gale Sigil', cost: 1, type: 'power', rarity: 'uncommon', art: 'gale', strength: 2, up: { strength: 3 } },
  pearlMend: { name: 'Pearl Mend', cost: 1, type: 'skill', rarity: 'uncommon', art: 'pearl', heal: 6, exhaust: true, up: { heal: 9 } },

  // ---- rare ----
  leviathanCall: { name: 'Leviathan Call', cost: 3, type: 'attack', rarity: 'rare', art: 'leviathan', dmg: 25, up: { dmg: 32 } },
  eclipseSigil: { name: 'Eclipse Sigil', cost: 2, type: 'attack', rarity: 'rare', art: 'eclipse', dmg: 12, all: true, weak: 1, up: { dmg: 16, weak: 2 } },
  crownStorms: { name: 'Crown of Storms', cost: 2, type: 'power', rarity: 'rare', art: 'crown', strength: 2, draw: 1, up: { strength: 3, draw: 2 } },
  tempestEngine: { name: 'Tempest Engine', cost: 2, type: 'power', rarity: 'rare', art: 'engine', storm: 1, up: { cost: 1 } },
  thousandBarnacles: { name: 'Thousand Barnacles', cost: 1, type: 'power', rarity: 'rare', art: 'barnacles', barnacles: 3, up: { barnacles: 4 } },
  heartOfPearl: { name: 'Heart of Pearl', cost: 2, type: 'skill', rarity: 'rare', art: 'heart', heal: 10, block: 8, exhaust: true, up: { heal: 14, block: 10 } },
  finalWave: { name: 'The Final Wave', cost: 3, type: 'attack', rarity: 'rare', art: 'wave', dmg: 18, all: true, vuln: 1, up: { dmg: 23 } },
};

export const STARTER_DECK = [
  'tideSlash', 'tideSlash', 'tideSlash', 'tideSlash',
  'shellGuard', 'shellGuard', 'shellGuard', 'shellGuard',
  'ripCurrent', 'deepBreath',
];

let nextUid = 1;

/** A physical card instance in a deck or pile. */
export function makeCard(id, upgraded = false) {
  return { uid: nextUid++, id, up: upgraded };
}

/** The resolved definition of a card instance (upgrades applied). */
export function cardDef(card) {
  const base = CARDS[card.id];
  if (!card.up || !base.up) return base;
  return { ...base, ...base.up };
}

/** Display name, with a + on upgraded copies. */
export function cardName(card) {
  return CARDS[card.id].name + (card.up ? '+' : '');
}

/** Whether the card needs the player to pick an enemy. */
export function needsTarget(def) {
  return !def.all && (def.dmg !== undefined || def.poison !== undefined
    || def.weak !== undefined || def.vuln !== undefined);
}

/** Human-readable rules text built from the effect fields. */
export function cardText(def) {
  const parts = [];
  if (def.selfDmg) parts.push(`Lose ${def.selfDmg} HP.`);
  if (def.dmg !== undefined) {
    const hits = def.hits && def.hits > 1 ? ` ${def.hits} times` : '';
    parts.push(`Deal ${def.dmg} damage${hits}${def.all ? ' to ALL enemies' : ''}.`);
  }
  if (def.block) parts.push(`Gain ${def.block} Block.`);
  if (def.poison) parts.push(`Apply ${def.poison} Brine-rot${def.all ? ' to ALL enemies' : ''}.`);
  if (def.weak) parts.push(`Apply ${def.weak} Weak${def.all ? ' to ALL enemies' : ''}.`);
  if (def.vuln) parts.push(`Apply ${def.vuln} Vulnerable${def.all ? ' to ALL enemies' : ''}.`);
  if (def.strength) parts.push(`Gain ${def.strength} Strength.`);
  if (def.plated) parts.push(`At end of turn, gain ${def.plated} Block.`);
  if (def.thorns) parts.push(`Attackers take ${def.thorns} damage.`);
  if (def.storm) parts.push(`Gain ${def.storm} extra Energy each turn.`);
  if (def.barnacles) parts.push(`When you play a card, deal ${def.barnacles} damage to a random enemy.`);
  if (def.draw) parts.push(`Draw ${def.draw} card${def.draw > 1 ? 's' : ''}.`);
  if (def.energy) parts.push(`Gain ${def.energy} Energy.`);
  if (def.heal) parts.push(`Heal ${def.heal} HP.`);
  if (def.retain) parts.push('Retain.');
  if (def.exhaust) parts.push('Exhaust.');
  return parts.join(' ');
}

/** Card ids offered as rewards, grouped by rarity. */
export const REWARD_POOL = {
  common: Object.keys(CARDS).filter((id) => CARDS[id].rarity === 'common'),
  uncommon: Object.keys(CARDS).filter((id) => CARDS[id].rarity === 'uncommon'),
  rare: Object.keys(CARDS).filter((id) => CARDS[id].rarity === 'rare'),
};

export const RELICS = {
  brassLantern: { name: 'Brass Lantern', icon: 'lantern', text: 'Gain 1 Energy on the first turn of each fight.' },
  coralHeart: { name: 'Coral Heart', icon: 'heart', text: 'Heal 3 HP after each fight.' },
  stormPearl: { name: 'Storm Pearl', icon: 'pearl', text: 'Start each fight with 1 Strength.' },
  tideShell: { name: 'Tide Shell', icon: 'shell', text: 'Start each fight with 7 Block.' },
  gildedHook: { name: 'Gilded Hook', icon: 'hook', text: 'Gain 30% more gold from fights.' },
  barnacleCharm: { name: 'Barnacle Charm', icon: 'barnacles', text: 'Attackers take 2 damage.' },
  deepLens: { name: 'Deep Lens', icon: 'lens', text: 'Draw 2 extra cards on the first turn.' },
  bloodKelp: { name: 'Blood Kelp', icon: 'kelp', text: 'Gain 12 Max HP.' },
  moonDial: { name: 'Moon Dial', icon: 'moon', text: 'Every 3rd turn, gain 1 Energy.' },
  venomVial: { name: 'Venom Vial', icon: 'venom', text: 'Enemies start each fight with 2 Brine-rot.' },
  anchorStone: { name: 'Anchor Stone', icon: 'anchor', text: 'Keep half your Block between turns.' },
  luckyDoubloon: { name: 'Lucky Doubloon', icon: 'coin', text: 'Shop prices are 25% lower.' },
};

export const POTIONS = {
  mend: { name: 'Mending Draught', icon: 'heart', color: '#ff7d9c', text: 'Heal 12 HP.' },
  surge: { name: 'Surge Phial', icon: 'bolt', color: '#ffd166', text: 'Gain 2 Energy.' },
  might: { name: 'Might Tonic', icon: 'sword', color: '#ff9e6d', text: 'Gain 2 Strength.' },
  aegis: { name: 'Aegis Flask', icon: 'shield', color: '#7fd4c1', text: 'Gain 12 Block.' },
  venom: { name: 'Venom Bomb', icon: 'venom', color: '#b8e986', text: 'Apply 6 Brine-rot to ALL enemies.' },
  insight: { name: 'Insight Elixir', icon: 'eye', color: '#6fb7ff', text: 'Draw 3 cards.' },
};
