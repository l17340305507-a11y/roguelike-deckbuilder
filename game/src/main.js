// Tidebound Sigils — a roguelike deckbuilder beneath the drowned
// observatory. This module owns the game state, dispatches clicks
// and keys to the rules, turns combat events into animation and
// sound, and runs the render loop.

import { Sfx } from './audio.js';
import { CARDS, POTIONS, RELICS, cardDef, makeCard, needsTarget } from './cards.js';
import { endTurn, livingEnemies, playCard, startCombat, usePotion } from './combat.js';
import { attachInput, fitCanvas, hitAt } from './input.js';
import { drawGame, fighterLayout } from './render.js';
import { stageShot } from './shots.js';
import { enterNode, gainRelic, makeEvent, makeReward, makeShop, newRun, randomRelic } from './state.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = params.get('seed') || String(Math.floor(100000 + Math.random() * 900000));

const game = {
  screen: 'title',
  run: newRun(seed),
  hover: { x: -100, y: -100 },
  hoverCard: -1,
  hits: [],
  selected: null,
  overlay: null,
  message: '',
  floaters: [],
  particles: [],
  banner: null,
  shake: 0,
  playerLunge: 0,
  shot: Boolean(shotName),
  shotTitle: false,
  pickerMode: null,
  pickerTitle: '',
  pickerSubtitle: '',
  pickerReturn: 'map',
  treasureRelic: null,
};
const sfx = new Sfx();

if (shotName) stageShot(shotName, game);

/** Burst of sparks/foam at a point. */
function burst(x, y, color, count = 16, speed = 190) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = speed * (0.3 + Math.random() * 0.9);
    game.particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 60,
      r: 2 + Math.random() * 3.6,
      life: 0.7 + Math.random() * 0.5,
      color,
    });
  }
}

function floater(x, y, textValue, color, size = 30) {
  game.floaters.push({ x, y, text: textValue, color, size, life: 1.15 });
}

/** Turn queued combat events into animation, numbers and sound. */
function consumeFx() {
  const combat = game.run.combat;
  if (!combat) return;
  const layout = fighterLayout(combat);
  const enemySpot = (uid) => layout.enemies.find((spot) => spot.enemy.uid === uid);
  for (const event of combat.fx.splice(0)) {
    if (event.type === 'hit') {
      const spot = enemySpot(event.target);
      if (spot) {
        const y = spot.y - spot.s * 0.55;
        if (event.amount > 0) floater(spot.x, y, `-${event.amount}`, event.source === 'poison' ? '#b8e986' : '#ffd166', event.amount >= 14 ? 40 : 30);
        else floater(spot.x, y, 'BLOCKED', '#a8d8ff', 20);
        burst(spot.x, y + 16, event.source === 'poison' ? '#b8e986' : '#ffc857', event.amount >= 14 ? 26 : 15);
      }
      sfx.play(event.amount >= 14 ? 'bigHit' : 'hit');
      if (event.amount >= 14) game.shake = Math.max(game.shake, 0.55);
    } else if (event.type === 'playerHit') {
      const p = layout.player;
      if (event.amount > 0) {
        floater(p.x, p.y - 150, `-${event.amount}`, '#ff8c8c', event.amount >= 12 ? 38 : 29);
        burst(p.x, p.y - 120, '#ff8c8c', 14);
        game.shake = Math.max(game.shake, 0.45);
        sfx.play('hurt');
      } else if (event.blocked > 0) {
        floater(p.x, p.y - 150, 'BLOCKED', '#a8d8ff', 20);
        sfx.play('block');
      }
    } else if (event.type === 'death') {
      const spot = enemySpot(event.target);
      if (spot) burst(spot.x, spot.y - spot.s * 0.45, '#aef3e2', 42, 260);
      sfx.play('death');
    } else if (event.type === 'playCard') {
      game.playerLunge = 1;
      const def = CARDS[event.cardId];
      sfx.play(def.type === 'power' ? 'power' : 'card');
    } else if (event.type === 'potion') {
      sfx.play('potion');
      floater(layout.player.x, layout.player.y - 190, POTIONS[event.potion].name, POTIONS[event.potion].color, 21);
    } else if (event.type === 'banner') {
      game.banner = { text: event.text, life: 1.1 };
    }
  }
}

/** After a fight resolves, move to rewards or the run summary. */
function afterCombat() {
  const run = game.run;
  const combat = run.combat;
  if (!combat || !combat.over) return;
  game.selected = null;
  if (combat.won) {
    sfx.play('victory');
    run.reward = makeReward(run, combat.roomType);
    run.gold += run.reward.gold;
    run.stats.goldEarned += run.reward.gold;
    if (run.reward.relic) gainRelic(run, run.reward.relic);
    if (run.reward.potion) {
      const slot = run.potions.indexOf(null);
      if (slot >= 0) run.potions[slot] = run.reward.potion;
      else run.reward.potion = null;
    }
    if (combat.roomType === 'boss') {
      run.finished = true;
      run.won = true;
    }
    window.setTimeout(() => { game.screen = 'reward'; }, 1250);
  } else {
    sfx.play('defeat');
    window.setTimeout(() => { game.screen = 'end'; }, 1400);
  }
}

function tryPlayCard(index, targetIndex = 0) {
  const combat = game.run.combat;
  const card = combat.hand[index];
  if (!card) return;
  if (playCard(game.run, index, targetIndex)) {
    game.selected = null;
    consumeFx();
    afterCombat();
  } else {
    sfx.play('error');
    const def = cardDef(card);
    floater(640, 470, `Needs ${def.cost} Energy`, '#ff9e9e', 24);
  }
}

/** Enter a room from the map and open its screen. */
function enterRoom(nodeId) {
  const run = game.run;
  const node = run.map.flat().find((entry) => entry.id === nodeId);
  if (!node) return;
  const type = enterNode(run, node);
  game.message = '';
  game.selected = null;
  sfx.play('click');
  if (type === 'battle' || type === 'elite' || type === 'boss') {
    startCombat(run, type);
    game.screen = 'combat';
    consumeFx();
  } else if (type === 'rest') {
    game.screen = 'rest';
  } else if (type === 'shop') {
    run.shop = makeShop(run);
    game.screen = 'shop';
  } else if (type === 'event') {
    run.event = makeEvent(run);
    game.screen = 'event';
  } else if (type === 'treasure') {
    game.treasureRelic = randomRelic(run);
    if (game.treasureRelic) gainRelic(run, game.treasureRelic);
    run.gold += 40;
    run.stats.goldEarned += 40;
    game.screen = 'treasure';
    sfx.play('coin');
  }
}

function finishReward() {
  game.run.reward = null;
  if (game.run.won) {
    game.screen = 'end';
  } else {
    game.screen = 'map';
    game.message = 'Choose the next room.';
  }
}

function openPicker(mode, title, subtitle, returnScreen) {
  game.pickerMode = mode;
  game.pickerTitle = title;
  game.pickerSubtitle = subtitle;
  game.pickerReturn = returnScreen;
  game.screen = 'picker';
}

/** Dispatch a clicked region. */
function dispatch(region) {
  const run = game.run;
  const { action, data } = region;
  switch (action) {
    case 'none': break;
    case 'start':
      game.screen = 'map';
      game.message = 'Choose your first room.';
      sfx.play('power');
      break;
    case 'help': game.overlay = 'help'; sfx.play('click'); break;
    case 'deck': game.overlay = game.overlay === 'deck' ? null : 'deck'; sfx.play('card'); break;
    case 'closeOverlay': game.overlay = null; sfx.play('click'); break;
    case 'node': enterRoom(data); break;
    case 'card': {
      const combat = run.combat;
      const card = combat.hand[data];
      if (!card) break;
      if (game.selected === data) { game.selected = null; break; }
      const def = cardDef(card);
      if (def.cost > combat.energy) { tryPlayCard(data); break; }
      if (needsTarget(def) && livingEnemies(combat).length > 1) {
        game.selected = data;
        sfx.play('card');
      } else {
        tryPlayCard(data, 0);
      }
      break;
    }
    case 'enemy':
      if (game.selected !== null) tryPlayCard(game.selected, data);
      break;
    case 'endTurn':
      game.selected = null;
      if (endTurn(run)) {
        sfx.play('turn');
        consumeFx();
        afterCombat();
      }
      break;
    case 'potion': {
      const id = run.potions[data];
      if (id && usePotion(run, data)) {
        consumeFx();
        if (!run.combat || game.screen !== 'combat') sfx.play('potion');
        game.message = `${POTIONS[id].name} used.`;
      } else if (id) {
        sfx.play('error');
        game.message = 'That potion can only be used in combat.';
      }
      break;
    }
    case 'rewardCard':
      run.deck.push(makeCard(data));
      sfx.play('power');
      game.message = `${CARDS[data].name} added to your deck.`;
      finishReward();
      break;
    case 'rewardSkip':
      sfx.play('click');
      finishReward();
      break;
    case 'restHeal': {
      const heal = Math.round(run.maxHp * 0.3);
      run.hp = Math.min(run.maxHp, run.hp + heal);
      game.screen = 'map';
      game.message = `Rested. Healed ${heal} HP.`;
      sfx.play('potion');
      break;
    }
    case 'restUpgrade':
      openPicker('upgrade', 'Upgrade a card', 'The lantern-light makes one sigil stronger, forever.', 'rest');
      break;
    case 'pickerBack':
      game.screen = game.pickerReturn;
      break;
    case 'pickerCard': {
      const card = run.deck[data];
      if (!card) break;
      if (game.pickerMode === 'upgrade') {
        card.up = true;
        game.screen = 'map';
        game.message = `${CARDS[card.id].name} upgraded.`;
        sfx.play('power');
      } else if (game.pickerMode === 'remove') {
        run.gold -= run.shop.removePrice;
        run.shop.removed = true;
        run.deck.splice(data, 1);
        game.screen = 'shop';
        game.message = `${CARDS[card.id].name} removed from your deck.`;
        sfx.play('coin');
      }
      break;
    }
    case 'shopCard': {
      const offer = run.shop.cards[data];
      if (run.gold < offer.price) { sfx.play('error'); game.message = 'Not enough gold.'; break; }
      run.gold -= offer.price;
      offer.sold = true;
      run.deck.push(makeCard(offer.id));
      game.message = `${CARDS[offer.id].name} added to your deck.`;
      sfx.play('coin');
      break;
    }
    case 'shopRelic': {
      const shop = run.shop;
      if (run.gold < shop.relicPrice) { sfx.play('error'); game.message = 'Not enough gold.'; break; }
      run.gold -= shop.relicPrice;
      shop.relicSold = true;
      gainRelic(run, shop.relic);
      game.message = `${RELICS[shop.relic].name} claimed.`;
      sfx.play('power');
      break;
    }
    case 'shopPotion': {
      const offer = run.shop.potions[data];
      const slot = run.potions.indexOf(null);
      if (slot < 0) { sfx.play('error'); game.message = 'Your potion belt is full.'; break; }
      if (run.gold < offer.price) { sfx.play('error'); game.message = 'Not enough gold.'; break; }
      run.gold -= offer.price;
      offer.sold = true;
      run.potions[slot] = offer.id;
      game.message = `${POTIONS[offer.id].name} tucked into your belt.`;
      sfx.play('coin');
      break;
    }
    case 'shopRemove':
      if (run.gold < run.shop.removePrice) { sfx.play('error'); game.message = 'Not enough gold.'; break; }
      openPicker('remove', 'Remove a card', 'The ferryman feeds one sigil to the tide. Choose wisely.', 'shop');
      break;
    case 'eventChoice': {
      const event = run.event;
      event.resolved = event.choices[data].apply(run);
      sfx.play('power');
      break;
    }
    case 'leaveRoom':
      game.screen = 'map';
      game.message = 'Choose the next room.';
      sfx.play('click');
      break;
    case 'restart': {
      const freshSeed = String(Math.floor(100000 + Math.random() * 900000));
      game.run = newRun(freshSeed);
      game.screen = 'map';
      game.message = 'A new descent begins. Choose your first room.';
      game.selected = null;
      game.overlay = null;
      sfx.play('power');
      break;
    }
    default: break;
  }
}

/** Keyboard controls: numbers, end turn, deck, mute, cancel. */
function onKey(key) {
  if (key === 'Escape') {
    if (game.overlay) game.overlay = null;
    else game.selected = null;
    return;
  }
  if (key === 'd' || key === 'D') {
    game.overlay = game.overlay === 'deck' ? null : 'deck';
    return;
  }
  if (key === 'm' || key === 'M') {
    const muted = sfx.toggleMute();
    game.message = muted ? 'Sound muted.' : 'Sound on.';
    return;
  }
  if (game.overlay) return;
  if (game.screen === 'title' && (key === 'Enter' || key === ' ')) {
    dispatch({ action: 'start', data: null });
    return;
  }
  if (game.screen !== 'combat') return;
  if (key >= '1' && key <= '9') {
    const index = Number(key) - 1;
    if (game.run.combat.hand[index]) dispatch({ action: 'card', data: index });
  } else if (key === 'Enter' || key === ' ') {
    dispatch({ action: 'endTurn', data: null });
  }
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
fitCanvas(canvas);
attachInput(canvas, {
  onMove: (point) => { game.hover = point; },
  onClick: (point) => {
    game.hover = point;
    const region = hitAt(game.hits, point);
    if (region) dispatch(region);
    else if (game.screen === 'combat') game.selected = null;
  },
  onKey,
  onAnyGesture: () => sfx.unlock(),
});

const status = document.getElementById('status');
let lastTime = performance.now();
let lastScreen = '';

/** Advance animation state by dt seconds. */
function update(dt) {
  for (const floater of game.floaters) {
    floater.y -= 46 * dt;
    floater.life -= dt;
  }
  game.floaters = game.floaters.filter((floater) => floater.life > 0);
  for (const particle of game.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 260 * dt;
    particle.vx *= 0.985;
    particle.life -= dt;
  }
  game.particles = game.particles.filter((particle) => particle.life > 0);
  if (game.banner) {
    game.banner.life -= dt;
    if (game.banner.life <= 0) game.banner = null;
  }
  game.shake = Math.max(0, game.shake - dt * 1.8);
  game.playerLunge = Math.max(0, game.playerLunge - dt * 3.2);
  const combat = game.run.combat;
  if (combat) {
    for (const enemy of combat.enemies) {
      enemy.flash = Math.max(0, enemy.flash - dt * 3.4);
      enemy.lunge = Math.max(0, enemy.lunge - dt * 2.6);
    }
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!game.shot) update(dt);
  drawGame(game, ctx, game.shot ? 2.35 : now / 1000);
  if (game.screen !== lastScreen) {
    lastScreen = game.screen;
    if (status) status.textContent = `Tidebound Sigils: ${game.screen} screen. Health ${game.run.hp} of ${game.run.maxHp}.`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
