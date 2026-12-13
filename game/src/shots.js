// Screenshot scenes for Tidebound Sigils, reached with ?shot=cover,
// ?shot=map, ?shot=boss or ?shot=reward (plus &seed=N). Each scene
// builds a real run through the game's own rules — map generation,
// combat setup, intents, rewards — then poses it mid-action, so the
// frame is exactly what a player sees and the same seed always
// renders the same picture.

import { makeCard } from './cards.js';
import { spawnEnemy, startCombat } from './combat.js';
import { enterNode, gainRelic, makeReward, reachableNodes } from './state.js';

/** Give the staged run a mid-descent deck, relics and potions. */
function equipRun(run) {
  const extras = ['harpoonArc', 'reefBulwark', 'brineNeedle', 'tridentWaltz', 'maelstrom',
    'galeSigil', 'venomBloom', 'secondWind', 'lanternFlare', 'ironKelp'];
  for (const id of extras) run.deck.push(makeCard(id));
  run.deck[0].up = true;
  run.deck[4].up = true;
  gainRelic(run, 'brassLantern');
  gainRelic(run, 'stormPearl');
  gainRelic(run, 'tideShell');
  gainRelic(run, 'coralHeart');
  run.potions = ['mend', 'surge', 'venom'];
  run.gold = 186;
}

/** Walk the map down a real path so visited rooms and links show. */
function walkMap(run, floors) {
  for (let i = 0; i < floors; i += 1) {
    const options = reachableNodes(run);
    const preferred = options.find((node) => node.type === 'elite')
      || options.find((node) => node.type === 'treasure')
      || options[options.length - 1];
    enterNode(run, preferred);
  }
}

/** Preset sparkles and damage numbers, frozen mid-burst. */
function stageFx(game, spots) {
  game.floaters = spots.map(([x, y, label, color, size]) => ({ x, y, text: label, color, size, life: 1.1 }));
  game.particles = [];
  spots.forEach(([x, y], spotIndex) => {
    for (let i = 0; i < 18; i += 1) {
      const angle = (i / 18) * Math.PI * 2 + spotIndex;
      const dist = 16 + ((i * 37) % 44);
      game.particles.push({
        x: x + Math.cos(angle) * dist,
        y: y + 18 + Math.sin(angle) * dist * 0.7,
        vx: 0, vy: 0,
        r: 2 + (i % 4),
        life: 0.95,
        color: i % 3 ? '#ffc857' : '#aef3e2',
      });
    }
  });
}

/** Cover: a three-foe battle under the game's title ribbon. */
function stageCover(game) {
  const run = game.run;
  equipRun(run);
  walkMap(run, 6);
  run.hp = 58;
  startCombat(run, 'battle');
  const combat = run.combat;
  combat.enemies = [
    spawnEnemy(run, 'sunkenKnight', 0),
    spawnEnemy(run, 'choirJelly', 1),
    spawnEnemy(run, 'lanternWisp', 2),
  ];
  const [knight, jelly, wisp] = combat.enemies;
  knight.hp = knight.maxHp - 17;
  knight.intent = { kind: 'attack', amount: 11, weight: 1 };
  knight.vuln = 2;
  jelly.hp = jelly.maxHp - 9;
  jelly.intent = { kind: 'attack', amount: 5, hits: 2, weight: 1 };
  jelly.poison = 4;
  wisp.intent = { kind: 'buff', strength: 1, weight: 1 };
  combat.turn = 3;
  combat.energy = 3;
  combat.playerBlock = 9;
  combat.strength = 2;
  combat.hand = [
    makeCard('brineNeedle'), makeCard('tridentWaltz', true), makeCard('maelstrom'),
    makeCard('reefBulwark'), makeCard('galeSigil'),
  ];
  combat.drawPile = run.deck.slice(0, 11);
  combat.discard = run.deck.slice(11, 15);
  combat.log = ['Sunken Knight strikes!', 'You play Lantern Flare.', 'Choir Jelly is rotting with Brine-rot.'];
  combat.fx = [];
  game.screen = 'combat';
  game.shotTitle = true;
  game.hover = { x: 848, y: 700 };
  stageFx(game, [[596, 372, '-13', '#ffd166', 38], [938, 392, '-6', '#b8e986', 30]]);
}

/** Map: mid-descent, path travelled, next rooms glowing. */
function stageMap(game) {
  const run = game.run;
  equipRun(run);
  walkMap(run, 6);
  run.hp = 54;
  run.stats.fights = 5;
  run.stats.rooms = 6;
  game.screen = 'map';
  game.message = 'Choose the next room.';
  game.hover = { x: -100, y: -100 };
}

/** Boss: Vesskar at half health, rare cards in hand. */
function stageBoss(game) {
  const run = game.run;
  equipRun(run);
  run.deck.push(makeCard('leviathanCall'), makeCard('crownStorms', true), makeCard('eclipseSigil'));
  walkMap(run, 12);
  const bossNode = run.map[12][0];
  enterNode(run, bossNode);
  run.hp = 41;
  startCombat(run, 'boss');
  const combat = run.combat;
  const [boss, wisp] = combat.enemies;
  boss.hp = 84;
  boss.strength = 2;
  boss.intent = { kind: 'attack', amount: 7, hits: 3, weight: 1 };
  boss.poison = 3;
  wisp.maxHp = 23;
  wisp.hp = 12;
  wisp.intent = { kind: 'debuff', vuln: 1, weight: 1 };
  combat.turn = 6;
  combat.energy = 2;
  combat.playerBlock = 12;
  combat.strength = 3;
  combat.powers.plated = 3;
  combat.hand = [
    makeCard('leviathanCall'), makeCard('crownStorms', true), makeCard('eclipseSigil'),
    makeCard('abyssArmor'), makeCard('riptideDance'),
  ];
  combat.drawPile = run.deck.slice(0, 9);
  combat.discard = run.deck.slice(9, 16);
  combat.log = ['Vesskar, the Drowned Crown grows stronger.', 'You play Venom Bloom.', 'The crown glows with old gold.'];
  combat.fx = [];
  game.screen = 'combat';
  game.hover = { x: 848, y: 700 };
  stageFx(game, [[648, 318, '-18', '#ffd166', 42]]);
}

/** Reward: elite spoils and a choice of three shining cards. */
function stageReward(game) {
  const run = game.run;
  equipRun(run);
  walkMap(run, 7);
  run.hp = 47;
  run.reward = makeReward(run, 'elite');
  run.reward.cards = ['tempestEngine', 'tridentWaltz', 'heartOfPearl'];
  run.reward.gold = 58;
  run.reward.relic = 'moonDial';
  run.reward.potion = 'might';
  gainRelic(run, 'moonDial');
  game.screen = 'reward';
  game.hover = { x: 640, y: 380 };
}

/** Pose the named scene on the game state. */
export function stageShot(name, game) {
  if (name === 'map') stageMap(game);
  else if (name === 'boss') stageBoss(game);
  else if (name === 'reward') stageReward(game);
  else stageCover(game);
}
