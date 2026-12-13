// Turn-based card combat for Tidebound Sigils.
//
// The player draws a hand, spends Energy on cards, and reads each
// enemy's telegraphed intent before ending the turn. Block absorbs
// damage and fades each round; Weak and Vulnerable bend damage by a
// quarter and a half; Brine-rot ticks down at the start of a turn.
// This module is pure logic plus an fx log the renderer animates, so
// whole runs can be simulated headlessly for balance testing.

import { CARDS, cardDef, needsTarget } from './cards.js';
import { ENEMIES, encounterFor } from './enemies.js';
import { enterNode, gainRelic, makeEvent, makeReward, makeShop, newRun, randomRelic, reachableNodes } from './state.js';

export const HAND_LIMIT = 10;
export const BASE_ENERGY = 3;
export const BASE_DRAW = 5;

/** Start a fight in a battle/elite/boss room. */
export function startCombat(run, roomType) {
  const ids = encounterFor(run.floor, roomType, run.rng);
  const enemies = ids.map((id, index) => spawnEnemy(run, id, index));
  const combat = {
    roomType,
    enemies,
    hand: [],
    drawPile: run.rng.shuffle(run.deck.slice()),
    discard: [],
    exhaust: [],
    energy: BASE_ENERGY,
    turn: 0,
    playerBlock: 0,
    strength: 0,
    weak: 0,
    vuln: 0,
    poison: 0,
    powers: { plated: 0, thorns: 0, storm: 0, barnacles: 0 },
    log: [],
    fx: [],
    over: false,
    won: false,
  };
  run.combat = combat;
  run.stats.fights += 1;
  if (roomType === 'elite') run.stats.elites += 1;

  if (run.relics.includes('stormPearl')) combat.strength += 1;
  if (run.relics.includes('tideShell')) combat.playerBlock += 7;
  if (run.relics.includes('barnacleCharm')) combat.powers.thorns += 2;
  if (run.relics.includes('venomVial')) for (const enemy of enemies) enemy.poison += 2;
  log(combat, `${enemies.map((e) => e.name).join(' and ')} ${enemies.length > 1 ? 'bar' : 'bars'} the way!`);
  beginPlayerTurn(run);
  return combat;
}

export function spawnEnemy(run, id, index) {
  const def = ENEMIES[id];
  const hp = run.rng.int(def.hp[0], def.hp[1]) + (def.boss || def.elite ? 0 : Math.floor(run.floor * 1.2));
  const enemy = {
    uid: `${id}-${index}-${run.floor}`,
    kind: id,
    name: def.name,
    hp,
    maxHp: hp,
    block: 0,
    strength: 0,
    weak: 0,
    vuln: 0,
    poison: 0,
    intent: null,
    lastMoves: [],
    flash: 0,
    lunge: 0,
    dead: false,
  };
  chooseIntent(run, enemy);
  return enemy;
}

/** Roll the enemy's next telegraphed move. */
export function chooseIntent(run, enemy) {
  const moves = ENEMIES[enemy.kind].moves;
  const recent = enemy.lastMoves.slice(-2);
  const pool = moves.filter((move) => !(recent.length === 2 && recent.every((k) => k === move.kind)
    && (move.kind === 'buff' || move.kind === 'block' || move.kind === 'debuff')));
  enemy.intent = run.rng.weighted((pool.length ? pool : moves).map((move) => [move, move.weight]));
  return enemy.intent;
}

function log(combat, text) {
  combat.log.push(text);
  if (combat.log.length > 6) combat.log.shift();
}

function fx(combat, event) {
  combat.fx.push({ at: 0, ...event });
}

/** Living enemies, in display order. */
export function livingEnemies(combat) {
  return combat.enemies.filter((enemy) => !enemy.dead);
}

/** Draw cards, reshuffling the discard pile when the deck runs out. */
export function drawCards(run, count) {
  const combat = run.combat;
  for (let i = 0; i < count; i += 1) {
    if (combat.hand.length >= HAND_LIMIT) return;
    if (combat.drawPile.length === 0) {
      if (combat.discard.length === 0) return;
      combat.drawPile = run.rng.shuffle(combat.discard.splice(0));
      log(combat, 'The discard pile is shuffled back into the deck.');
    }
    combat.hand.push(combat.drawPile.pop());
  }
}

/** Damage after Strength, Weak and Vulnerable are applied. */
export function modifiedDamage(base, attackerStrength, attackerWeak, defenderVuln) {
  let dmg = base + attackerStrength;
  if (attackerWeak > 0) dmg = Math.floor(dmg * 0.75);
  if (defenderVuln > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

/** Deal damage to an enemy; returns the HP actually lost. */
export function damageEnemy(run, enemy, amount, source = 'card') {
  const combat = run.combat;
  if (enemy.dead || amount <= 0) return 0;
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const lost = amount - blocked;
  enemy.hp -= lost;
  enemy.flash = 1;
  run.stats.damageDealt += lost;
  fx(combat, { type: 'hit', target: enemy.uid, amount: lost, blocked, source });
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    enemy.dead = true;
    enemy.intent = null;
    log(combat, `${enemy.name} dissolves into foam!`);
    fx(combat, { type: 'death', target: enemy.uid });
    checkVictory(run);
  }
  return lost;
}

/** Deal damage to the player through block; returns HP lost. */
export function damagePlayer(run, amount, source = 'enemy') {
  const combat = run.combat;
  if (amount <= 0 || run.hp <= 0) return 0;
  const blocked = Math.min(combat.playerBlock, amount);
  combat.playerBlock -= blocked;
  const lost = amount - blocked;
  run.hp -= lost;
  fx(combat, { type: 'playerHit', amount: lost, blocked, source });
  if (run.hp <= 0) {
    run.hp = 0;
    combat.over = true;
    combat.won = false;
    run.finished = true;
    run.won = false;
    log(combat, 'The tide takes you...');
  }
  return lost;
}

function checkVictory(run) {
  const combat = run.combat;
  if (!combat.over && livingEnemies(combat).length === 0) {
    combat.over = true;
    combat.won = true;
    if (run.relics.includes('coralHeart')) run.hp = Math.min(run.maxHp, run.hp + 3);
    log(combat, 'Victory! The way deeper is open.');
  }
}

/**
 * Play the card at `handIndex`, aimed at `targetIndex` among living
 * enemies when the card needs a target. Returns false when the play
 * is illegal (not enough energy, fight over, no target).
 */
export function playCard(run, handIndex, targetIndex = 0) {
  const combat = run.combat;
  if (!combat || combat.over) return false;
  const card = combat.hand[handIndex];
  if (!card) return false;
  const def = cardDef(card);
  if (def.cost > combat.energy) return false;
  const living = livingEnemies(combat);
  const target = living[Math.min(targetIndex, living.length - 1)];
  if (needsTarget(def) && !target) return false;

  combat.energy -= def.cost;
  combat.hand.splice(handIndex, 1);
  run.stats.cardsPlayed += 1;
  fx(combat, { type: 'playCard', cardId: card.id, up: card.up });
  log(combat, `You play ${def.name}${card.up ? '+' : ''}.`);

  if (def.selfDmg) damagePlayer(run, def.selfDmg, 'self');
  const targets = def.all ? living.slice() : target ? [target] : [];
  if (def.dmg !== undefined) {
    const hits = def.hits || 1;
    for (let hit = 0; hit < hits; hit += 1) {
      for (const enemy of targets) {
        if (!enemy.dead) {
          damageEnemy(run, enemy, modifiedDamage(def.dmg, combat.strength, combat.weak, enemy.vuln));
        }
      }
    }
  }
  for (const enemy of targets) {
    if (enemy.dead) continue;
    if (def.poison) enemy.poison += def.poison;
    if (def.weak) enemy.weak += def.weak;
    if (def.vuln) enemy.vuln += def.vuln;
  }
  if (def.block) combat.playerBlock += def.block;
  if (def.strength) combat.strength += def.strength;
  if (def.plated) combat.powers.plated += def.plated;
  if (def.thorns) combat.powers.thorns += def.thorns;
  if (def.storm) combat.powers.storm += def.storm;
  if (def.barnacles) combat.powers.barnacles += def.barnacles;
  if (def.heal) run.hp = Math.min(run.maxHp, run.hp + def.heal);
  if (def.energy) combat.energy += def.energy;
  if (def.draw) drawCards(run, def.draw);

  if (combat.powers.barnacles > 0 && livingEnemies(combat).length) {
    damageEnemy(run, run.rng.pick(livingEnemies(combat)), combat.powers.barnacles, 'barnacles');
  }

  if (def.type === 'power' || def.exhaust) combat.exhaust.push(card);
  else combat.discard.push(card);
  checkVictory(run);
  return true;
}

/** Drink the potion in a belt slot. Returns false when unusable. */
export function usePotion(run, slot) {
  const combat = run.combat;
  const id = run.potions[slot];
  if (!id) return false;
  if (id === 'mend') {
    run.hp = Math.min(run.maxHp, run.hp + 12);
  } else {
    if (!combat || combat.over) return false;
    if (id === 'surge') combat.energy += 2;
    if (id === 'might') combat.strength += 2;
    if (id === 'aegis') combat.playerBlock += 12;
    if (id === 'venom') for (const enemy of livingEnemies(combat)) enemy.poison += 6;
    if (id === 'insight') drawCards(run, 3);
  }
  run.potions[slot] = null;
  if (combat) fx(combat, { type: 'potion', potion: id });
  return true;
}

/** Start-of-turn upkeep: rot ticks, block fades, fresh hand and energy. */
export function beginPlayerTurn(run) {
  const combat = run.combat;
  combat.turn += 1;
  if (combat.poison > 0) {
    damagePlayer(run, combat.poison, 'poison');
    combat.poison = Math.max(0, combat.poison - 1);
    if (combat.over) return;
  }
  const keep = run.relics.includes('anchorStone') ? Math.floor(combat.playerBlock / 2) : 0;
  combat.playerBlock = combat.turn === 1 ? combat.playerBlock : keep;
  combat.energy = BASE_ENERGY + combat.powers.storm;
  if (combat.turn === 1 && run.relics.includes('brassLantern')) combat.energy += 1;
  if (combat.turn % 3 === 0 && run.relics.includes('moonDial')) combat.energy += 1;
  if (combat.weak > 0) combat.weak -= 1;
  if (combat.vuln > 0) combat.vuln -= 1;
  const bonus = combat.turn === 1 && run.relics.includes('deepLens') ? 2 : 0;
  drawCards(run, BASE_DRAW + bonus);
  fx(combat, { type: 'banner', text: `Turn ${combat.turn}` });
}

/**
 * End the player's turn: discard the hand, then every living enemy
 * acts on its intent and telegraphs the next one.
 */
export function endTurn(run) {
  const combat = run.combat;
  if (!combat || combat.over) return false;
  if (combat.powers.plated > 0) combat.playerBlock += combat.powers.plated;
  const kept = [];
  for (const card of combat.hand) {
    if (cardDef(card).retain) kept.push(card);
    else combat.discard.push(card);
  }
  combat.hand = kept;

  for (const enemy of livingEnemies(combat)) {
    if (combat.over) break;
    if (enemy.poison > 0) {
      damageEnemy(run, enemy, enemy.poison, 'poison');
      enemy.poison = Math.max(0, enemy.poison - 1);
      if (enemy.dead) continue;
    }
    enemy.block = 0;
    const move = enemy.intent;
    enemy.lastMoves.push(move.kind);
    enemy.lunge = 1;
    if (move.kind === 'attack' || move.kind === 'attackDebuff') {
      const hits = move.hits || 1;
      for (let hit = 0; hit < hits; hit += 1) {
        damagePlayer(run, modifiedDamage(move.amount, enemy.strength, enemy.weak, combat.vuln));
        if (combat.powers.thorns > 0 && !enemy.dead) damageEnemy(run, enemy, combat.powers.thorns, 'thorns');
        if (combat.over) break;
      }
      if (move.weak) combat.weak += move.weak;
      if (move.vuln) combat.vuln += move.vuln;
      log(combat, `${enemy.name} strikes!`);
    } else if (move.kind === 'block') {
      enemy.block += move.amount;
      log(combat, `${enemy.name} hardens its shell.`);
    } else if (move.kind === 'buff') {
      enemy.strength += move.strength;
      log(combat, `${enemy.name} grows stronger.`);
    } else if (move.kind === 'debuff') {
      if (move.weak) combat.weak += move.weak;
      if (move.vuln) combat.vuln += move.vuln;
      if (move.poison) combat.poison += move.poison;
      log(combat, `${enemy.name} curses you.`);
    }
    if (enemy.weak > 0) enemy.weak -= 1;
    if (enemy.vuln > 0) enemy.vuln -= 1;
    if (!enemy.dead) chooseIntent(run, enemy);
  }
  checkVictory(run);
  if (!combat.over) beginPlayerTurn(run);
  return true;
}

/** Total damage the living enemies threaten next turn. */
export function incomingDamage(run) {
  const combat = run.combat;
  let total = 0;
  for (const enemy of livingEnemies(combat)) {
    const move = enemy.intent;
    if (move && (move.kind === 'attack' || move.kind === 'attackDebuff')) {
      total += modifiedDamage(move.amount, enemy.strength, enemy.weak, combat.vuln) * (move.hits || 1);
    }
  }
  return total;
}

// ---------------------------------------------------------------------
// A greedy autopilot. It stages the screenshot scenes through the real
// rules and plays whole runs headlessly so balance can be measured.
// ---------------------------------------------------------------------

/** Rough value of playing a card right now; higher plays first. */
function cardValue(run, card) {
  const def = cardDef(card);
  const incoming = incomingDamage(run);
  let value = 0;
  if (def.dmg !== undefined) value += def.dmg * (def.hits || 1) * (def.all ? 1.7 : 1);
  if (def.block) value += def.block * (incoming > run.combat.playerBlock ? 1.15 : 0.45);
  if (def.poison) value += def.poison * 1.6;
  if (def.weak) value += 5;
  if (def.vuln) value += 5;
  if (def.strength) value += 9;
  if (def.plated || def.thorns || def.storm || def.barnacles) value += 10;
  if (def.draw) value += def.draw * 4;
  if (def.energy) value += 6;
  if (def.heal) value += run.hp < run.maxHp - 8 ? def.heal : 1;
  if (def.selfDmg) value -= def.selfDmg;
  return value - def.cost * 2;
}

/** Play one whole combat with the autopilot; returns true on victory. */
export function autoplayCombat(run) {
  const combat = run.combat;
  let guard = 0;
  while (!combat.over && guard < 200) {
    guard += 1;
    if (run.hp <= 18 && run.potions.includes('mend')) usePotion(run, run.potions.indexOf('mend'));
    let played = true;
    let inner = 0;
    while (played && !combat.over && inner < 30) {
      inner += 1;
      played = false;
      const order = combat.hand
        .map((card, index) => ({ card, index, value: cardValue(run, card) }))
        .filter((entry) => cardDef(entry.card).cost <= combat.energy && entry.value > 0)
        .sort((a, b) => b.value - a.value);
      if (order.length) {
        const living = livingEnemies(combat);
        const target = living.indexOf(living.slice().sort((a, b) => a.hp - b.hp)[0]);
        played = playCard(run, order[0].index, Math.max(0, target));
      }
    }
    if (!combat.over) endTurn(run);
  }
  return combat.won;
}

/** Which reachable room the autopilot prefers. */
function chooseRoom(run) {
  const options = reachableNodes(run);
  const score = (node) => {
    if (node.type === 'boss') return 50;
    if (node.type === 'rest') return run.hp < run.maxHp * 0.55 ? 90 : 30;
    if (node.type === 'elite') return run.hp > run.maxHp * 0.6 && run.deck.length >= 13 ? 70 : 5;
    if (node.type === 'treasure') return 80;
    if (node.type === 'shop') return run.gold >= 90 ? 65 : 25;
    if (node.type === 'event') return 45;
    return 55;
  };
  return options.slice().sort((a, b) => score(b) - score(a))[0];
}

/**
 * Simulate a complete run with the autopilot: map choices, fights,
 * rewards, shops, rests and events, until the boss falls or the
 * tidecaller does. Used by the headless balance test.
 */
export function simulateRun(seed) {
  const run = newRun(seed);
  let guard = 0;
  while (!run.finished && guard < 60) {
    guard += 1;
    const node = chooseRoom(run);
    if (!node) break;
    const type = enterNode(run, node);
    if (type === 'battle' || type === 'elite' || type === 'boss') {
      startCombat(run, type);
      const won = autoplayCombat(run);
      if (!won) break;
      const reward = makeReward(run, type);
      run.gold += reward.gold;
      run.stats.goldEarned += reward.gold;
      if (reward.relic) gainRelic(run, reward.relic);
      if (reward.potion) {
        const slot = run.potions.indexOf(null);
        if (slot >= 0) run.potions[slot] = reward.potion;
      }
      const best = reward.cards.slice().sort((a, b) => {
        const rank = { rare: 3, uncommon: 2, common: 1 };
        return rank[CARDS[b].rarity] - rank[CARDS[a].rarity];
      })[0];
      if (best && run.deck.length < 26) run.deck.push({ uid: -guard, id: best, up: false });
      if (type === 'boss') {
        run.finished = true;
        run.won = true;
      }
    } else if (type === 'rest') {
      if (run.hp < run.maxHp * 0.6) run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.3));
      else {
        const plain = run.deck.filter((card) => !card.up);
        if (plain.length) run.rng.pick(plain).up = true;
        else run.hp = Math.min(run.maxHp, run.hp + 10);
      }
    } else if (type === 'shop') {
      const shop = makeShop(run);
      for (const offer of shop.cards) {
        if (run.gold >= offer.price && CARDS[offer.id].rarity !== 'common') {
          run.gold -= offer.price;
          run.deck.push({ uid: -1000 - guard, id: offer.id, up: false });
          break;
        }
      }
      if (shop.relic && run.gold >= shop.relicPrice) {
        run.gold -= shop.relicPrice;
        gainRelic(run, shop.relic);
      }
    } else if (type === 'treasure') {
      const relic = randomRelic(run);
      if (relic) gainRelic(run, relic);
      run.gold += 40;
    } else if (type === 'event') {
      const event = makeEvent(run);
      event.choices[0].apply(run);
    }
    if (run.hp <= 0) {
      run.finished = true;
      run.won = false;
    }
  }
  return run;
}
