// Rendering for Tidebound Sigils: title, room map, card combat,
// rewards, shops, rests, events and the run summary, all on one
// 1280x800 canvas stage. While drawing, each screen registers its
// clickable regions on game.hits for the input layer to dispatch.

import { VIEW, drawBackground, drawCardArt, drawCreature, drawIcon, drawShadow, rr } from './art.js';
import { CARDS, POTIONS, RARITY_COLORS, RELICS, cardDef, cardName, cardText, needsTarget } from './cards.js';
import { ENEMIES, intentLabel, intentText } from './enemies.js';
import { ROOM_INFO, nodeById, reachableNodes } from './state.js';
import { incomingDamage, livingEnemies } from './combat.js';

export const FONT_TITLE = 'Georgia, "Times New Roman", serif';
export const FONT_BODY = '"Segoe UI", system-ui, -apple-system, sans-serif';

const INK = '#eaf6f8';
const DIM = '#9fc3cf';
const GOLD = '#ffc857';
const TEAL = '#7fd4c1';

/** Register a clickable region for this frame. */
function hit(game, x, y, w, h, action, data = null, tip = null) {
  game.hits.push({ x, y, w, h, action, data, tip });
}

function text(ctx, str, x, y, { size = 16, color = INK, font = FONT_BODY, weight = 400, align = 'left', alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.restore();
}

function shadowText(ctx, str, x, y, opts = {}) {
  text(ctx, str, x + 2, y + 3, { ...opts, color: 'rgba(0,0,0,0.55)' });
  text(ctx, str, x, y, opts);
}

/** Word-wrap a string to a pixel width; returns lines. */
export function wrapLines(ctx, str, maxWidth, font) {
  ctx.save();
  ctx.font = font;
  const words = String(str).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  ctx.restore();
  return lines;
}

/** Translucent deep-sea panel with a gold hairline. */
export function panel(ctx, x, y, w, h, { fill = 'rgba(6,32,48,0.82)', stroke = 'rgba(255,200,87,0.45)', radius = 14 } = {}) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  rr(ctx, x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, radius);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

/** A button that registers its own hit region; returns hover state. */
function button(game, ctx, x, y, w, h, label, action, data = null, { primary = false, size = 19, disabled = false } = {}) {
  const hovered = !disabled && game.hover.x >= x && game.hover.x <= x + w && game.hover.y >= y && game.hover.y <= y + h;
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (disabled) { grad.addColorStop(0, '#33505e'); grad.addColorStop(1, '#223842'); }
  else if (primary) { grad.addColorStop(0, hovered ? '#ffd98a' : '#ffc857'); grad.addColorStop(1, hovered ? '#f2a541' : '#dd8f2e'); }
  else { grad.addColorStop(0, hovered ? '#1d5a72' : '#14455c'); grad.addColorStop(1, hovered ? '#123c50' : '#0d3045'); }
  ctx.save();
  ctx.shadowColor = primary && !disabled ? 'rgba(255,180,60,0.45)' : 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = hovered ? 20 : 10;
  ctx.shadowOffsetY = 4;
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 12);
  ctx.strokeStyle = primary ? 'rgba(255,240,200,0.9)' : 'rgba(127,212,193,0.55)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, {
    size, weight: 700, align: 'center',
    color: disabled ? '#7d99a6' : primary ? '#3a2405' : INK,
  });
  if (!disabled) hit(game, x, y, w, h, action, data);
  return hovered;
}

/** Health bar with numeric readout. */
function hpBar(ctx, x, y, w, hp, maxHp, { h = 16, label = true } = {}) {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(10,20,28,0.85)';
  ctx.fill();
  const frac = Math.max(0, Math.min(1, hp / maxHp));
  if (frac > 0) {
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, frac < 0.3 ? '#ff5d5d' : '#ff8c69');
    grad.addColorStop(1, frac < 0.3 ? '#d63a3a' : '#e85d4c');
    rr(ctx, x + 2, y + 2, Math.max(6, (w - 4) * frac), h - 4, (h - 4) / 2);
    ctx.fillStyle = grad;
    ctx.fill();
  }
  rr(ctx, x, y, w, h, h / 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  if (label) {
    text(ctx, `${hp} / ${maxHp}`, x + w / 2, y + h / 2 + 0.5, { size: 12.5, weight: 700, align: 'center' });
  }
}

/** Small status chip: icon + stacks. */
function statusChip(ctx, x, y, icon, value, color, tip, game) {
  rr(ctx, x, y, 46, 26, 13);
  ctx.fillStyle = 'rgba(6,28,42,0.88)';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  drawIcon(ctx, icon, x + 14, y + 13, 17, color);
  text(ctx, `${value}`, x + 32, y + 13.5, { size: 14, weight: 800, align: 'center', color });
  if (game && tip) hit(game, x, y, 46, 26, 'none', null, tip);
  return 50;
}

/** Top HUD: health, gold, depth, relics, potions, deck button. */
function drawHud(game, ctx, t) {
  const run = game.run;
  panel(ctx, 0, -14, VIEW.width, 66, { radius: 14, fill: 'rgba(4,24,38,0.88)' });
  drawIcon(ctx, 'heart', 34, 19, 26, '#ff8c9e');
  hpBar(ctx, 54, 10, 168, run.hp, run.maxHp, { h: 19 });
  drawIcon(ctx, 'coin', 252, 19, 25, GOLD);
  text(ctx, `${run.gold}`, 272, 20, { size: 19, weight: 800, color: GOLD });
  const depth = run.floor < 0 ? 'The Descent' : run.floor >= 12 ? 'THE BOSS' : `Depth ${run.floor + 1} / 13`;
  text(ctx, depth, 348, 20, { size: 16, weight: 700, color: DIM });

  // Relics row.
  let rx = 486;
  for (const id of run.relics) {
    const relic = RELICS[id];
    ctx.beginPath();
    ctx.arc(rx + 15, 19, 15, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20,70,92,0.9)';
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    drawIcon(ctx, relic.icon, rx + 15, 19, 19, GOLD);
    hit(game, rx, 4, 30, 30, 'none', null, `${relic.name} — ${relic.text}`);
    rx += 36;
  }
  if (!run.relics.length) text(ctx, 'No relics yet', rx + 4, 20, { size: 13.5, color: DIM, alpha: 0.75 });

  // Potion belt.
  let px = 952;
  run.potions.forEach((id, slot) => {
    ctx.beginPath();
    ctx.arc(px + 16, 19, 16, 0, Math.PI * 2);
    ctx.fillStyle = id ? 'rgba(20,70,92,0.95)' : 'rgba(10,32,46,0.7)';
    ctx.fill();
    ctx.strokeStyle = id ? POTIONS[id].color : 'rgba(140,180,195,0.4)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    if (id) {
      drawIcon(ctx, POTIONS[id].icon, px + 16, 19, 20, POTIONS[id].color);
      hit(game, px, 3, 32, 32, 'potion', slot, `${POTIONS[id].name} — ${POTIONS[id].text} Click to use.`);
    }
    px += 40;
  });

  // Deck button: the deck is always one click (or D) away.
  const deckHover = game.hover.x >= 1086 && game.hover.x <= 1258 && game.hover.y >= 6 && game.hover.y <= 40;
  rr(ctx, 1086, 6, 172, 34, 10);
  ctx.fillStyle = deckHover ? '#1d5a72' : '#10394f';
  ctx.fill();
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  drawIcon(ctx, 'deck', 1110, 23, 22, TEAL);
  text(ctx, `DECK  ${run.deck.length}`, 1130, 24, { size: 16.5, weight: 800 });
  hit(game, 1086, 6, 172, 34, 'deck', null, 'View your deck (D)');
  void t;
}

/**
 * Draw one card. (x, y) is the top-left; w/h its size. Options:
 * hover/selected lift and glow, dim for unplayable, price tag.
 */
export function drawCard(game, ctx, card, x, y, w, h, { t = 0, selected = false, dim = false, price = null, affordable = true } = {}) {
  const def = cardDef(card);
  const rarity = RARITY_COLORS[def.rarity];
  ctx.save();
  if (selected) {
    ctx.shadowColor = 'rgba(255,200,87,0.95)';
    ctx.shadowBlur = 30;
  } else {
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
  }
  const body = ctx.createLinearGradient(x, y, x, y + h);
  body.addColorStop(0, '#16425c');
  body.addColorStop(0.5, '#0d3049');
  body.addColorStop(1, '#082238');
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 12);
  ctx.strokeStyle = rarity;
  ctx.lineWidth = selected ? 3.4 : 2.2;
  ctx.stroke();
  rr(ctx, x + 4, y + 4, w - 8, h - 8, 9);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Name plate.
  const nameSize = w > 150 ? 16.5 : 13.5;
  text(ctx, cardName(card), x + w / 2, y + 19, { size: nameSize, weight: 800, align: 'center', font: FONT_TITLE });
  // Picture window.
  drawCardArt(ctx, def.art, x + 10, y + 32, w - 20, h * 0.4, t);
  // Type ribbon.
  const typeLabel = def.type.toUpperCase();
  const ribbonW = 74;
  rr(ctx, x + w / 2 - ribbonW / 2, y + 32 + h * 0.4 - 11, ribbonW, 22, 11);
  ctx.fillStyle = def.type === 'attack' ? '#a63d2e' : def.type === 'power' ? '#6d4a9e' : '#1d6e5e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, typeLabel, x + w / 2, y + 32 + h * 0.4 + 0.5, { size: 11.5, weight: 800, align: 'center' });
  // Rules text.
  const bodySize = w > 150 ? 14.5 : 12;
  const lines = wrapLines(ctx, cardText(def), w - 22, `500 ${bodySize}px ${FONT_BODY}`);
  lines.slice(0, 5).forEach((line, i) => {
    text(ctx, line, x + w / 2, y + 52 + h * 0.4 + i * (bodySize + 3.5), { size: bodySize, weight: 500, align: 'center' });
  });
  // Cost orb.
  const orbX = x + 4;
  const orbY = y + 4;
  const orb = ctx.createRadialGradient(orbX + 13, orbY + 11, 2, orbX + 16, orbY + 16, 19);
  orb.addColorStop(0, '#fff3cf');
  orb.addColorStop(0.55, '#ffc857');
  orb.addColorStop(1, '#c97e1e');
  ctx.beginPath();
  ctx.arc(orbX + 16, orbY + 16, 17, 0, Math.PI * 2);
  ctx.fillStyle = orb;
  ctx.fill();
  ctx.strokeStyle = '#7a4d0d';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `${def.cost}`, orbX + 16, orbY + 17, { size: 19, weight: 900, align: 'center', color: '#3a2405' });
  // Rarity gem.
  ctx.save();
  ctx.translate(x + w - 17, y + 17);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = rarity;
  ctx.fillRect(-5, -5, 10, 10);
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.strokeRect(-5, -5, 10, 10);
  ctx.restore();

  if (price !== null) {
    rr(ctx, x + w / 2 - 44, y + h - 17, 88, 30, 15);
    ctx.fillStyle = affordable ? 'rgba(58,36,5,0.92)' : 'rgba(60,20,20,0.92)';
    ctx.fill();
    ctx.strokeStyle = affordable ? GOLD : '#ff8c8c';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    drawIcon(ctx, 'coin', x + w / 2 - 26, y + h - 2, 19, GOLD);
    text(ctx, `${price}`, x + w / 2 + 8, y + h - 1, { size: 17, weight: 800, align: 'center', color: affordable ? GOLD : '#ff8c8c' });
  }
  if (dim) {
    rr(ctx, x, y, w, h, 12);
    ctx.fillStyle = 'rgba(4,14,22,0.58)';
    ctx.fill();
  }
  void game;
}

/** Title screen: the observatory, its keeper, and the way down. */
function drawTitle(game, ctx, t) {
  drawBackground(ctx, t, 'deep');
  // The boss looms right, the tidecaller stands left.
  drawShadow(ctx, 1010, 648, 150);
  drawCreature(ctx, 'crown', 1046, 648, 302, t, ENEMIES.drownedCrown.tint);
  drawShadow(ctx, 228, 652, 105);
  drawCreature(ctx, 'player', 228, 652, 300, t);
  drawCreature(ctx, 'jelly', 352, 268, 104, t, ENEMIES.choirJelly.tint);
  drawCreature(ctx, 'wisp', 918, 232, 92, t, ENEMIES.lanternWisp.tint);

  // A fan of signature cards along the bottom centre.
  const fan = ['leviathanCall', 'maelstrom', 'crownStorms', 'tridentWaltz', 'eclipseSigil'];
  fan.forEach((id, i) => {
    ctx.save();
    const cx = 640 + (i - 2) * 118;
    const cy = 694 + Math.abs(i - 2) * 12;
    ctx.translate(cx, cy);
    ctx.rotate((i - 2) * 0.14);
    drawCard(game, ctx, { id, up: i === 2 }, -66, -96, 132, 188, { t });
    ctx.restore();
  });

  shadowText(ctx, 'TIDEBOUND', 640, 128, { size: 92, weight: 900, align: 'center', font: FONT_TITLE, color: '#eafcff' });
  shadowText(ctx, 'S I G I L S', 640, 196, { size: 54, weight: 700, align: 'center', font: FONT_TITLE, color: GOLD });
  text(ctx, 'A roguelike deckbuilder beneath the drowned observatory', 640, 240, { size: 20, align: 'center', color: DIM, font: FONT_TITLE });
  // Ornamental rule.
  ctx.strokeStyle = 'rgba(255,200,87,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(430, 262);
  ctx.lineTo(600, 262);
  ctx.moveTo(680, 262);
  ctx.lineTo(850, 262);
  ctx.stroke();
  ctx.save();
  ctx.translate(640, 262);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = GOLD;
  ctx.fillRect(-6, -6, 12, 12);
  ctx.restore();

  button(game, ctx, 500, 300, 280, 62, '⚔  BEGIN THE DESCENT', 'start', null, { primary: true, size: 21 });
  button(game, ctx, 540, 378, 200, 50, 'How to Play', 'help', null, { size: 18 });
  text(ctx, 'Chart a path of rooms · Build your deck · Slay Vesskar, the Drowned Crown', 640, 462,
    { size: 16.5, align: 'center', color: DIM });
  text(ctx, `Seed ${game.run.seed}   ·   Mouse + keys 1–9, Enter, D, M`, 640, 494, { size: 14, align: 'center', color: DIM, alpha: 0.8 });
}

/** The branching room map that ends at the boss. */
function drawMap(game, ctx, t) {
  const run = game.run;
  drawBackground(ctx, t, 'calm');
  drawHud(game, ctx, t);
  shadowText(ctx, 'Chart your descent', 640, 84, { size: 34, weight: 800, align: 'center', font: FONT_TITLE });
  text(ctx, 'Choose a glowing room. Every path ends at the Drowned Crown.', 640, 114, { size: 16, align: 'center', color: DIM });

  const mapX = (node) => 300 + node.x * 680;
  const mapY = (node) => 722 - node.floor * 42.5;
  const reachable = new Set(reachableNodes(run).map((node) => node.id));
  const current = run.currentNode ? nodeById(run, run.currentNode) : null;

  // Paths first, under the nodes.
  for (const floor of run.map) {
    for (const node of floor) {
      for (const nextId of node.next) {
        const target = nodeById(run, nextId);
        const active = current && current.id === node.id && reachable.has(nextId);
        const travelled = node.visited && target.visited;
        ctx.strokeStyle = active ? 'rgba(255,200,87,0.95)' : travelled ? 'rgba(127,212,193,0.75)' : 'rgba(150,200,215,0.34)';
        ctx.lineWidth = active ? 4 : travelled ? 3.4 : 2.2;
        ctx.setLineDash(active ? [9, 7] : []);
        if (active) ctx.lineDashOffset = -t * 26;
        ctx.beginPath();
        ctx.moveTo(mapX(node), mapY(node));
        ctx.quadraticCurveTo((mapX(node) + mapX(target)) / 2, (mapY(node) + mapY(target)) / 2 - 8, mapX(target), mapY(target));
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  // Depth markers down the left edge.
  for (let floor = 0; floor <= 12; floor += 1) {
    const y = 722 - floor * 42.5;
    text(ctx, floor === 12 ? 'BOSS' : `${floor + 1}`, 266, y, { size: 13, weight: 700, align: 'right', color: floor === 12 ? '#ff8c8c' : DIM, alpha: 0.85 });
  }

  // Room nodes.
  for (const floor of run.map) {
    for (const node of floor) {
      const x = mapX(node);
      const y = mapY(node);
      const info = ROOM_INFO[node.type];
      const isBoss = node.type === 'boss';
      const r = isBoss ? 34 : 21;
      const canEnter = reachable.has(node.id);
      const isCurrent = current && current.id === node.id;
      if (canEnter) {
        const pulse = 1 + Math.sin(t * 3.4) * 0.14;
        ctx.beginPath();
        ctx.arc(x, y, r * 1.55 * pulse, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,200,87,0.20)';
        ctx.fill();
      }
      const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, 2, x, y, r * 1.25);
      grad.addColorStop(0, canEnter || isCurrent ? '#2a6a86' : '#173d52');
      grad.addColorStop(1, '#081e30');
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = isCurrent ? TEAL : canEnter ? GOLD : node.visited ? 'rgba(127,212,193,0.8)' : 'rgba(150,200,215,0.55)';
      ctx.lineWidth = canEnter || isCurrent ? 3.2 : 2;
      ctx.stroke();
      drawIcon(ctx, info.icon, x, y, isBoss ? 40 : 26, node.visited && !isCurrent ? 'rgba(190,220,228,0.75)' : info.color);
      if (node.visited && !isCurrent) {
        text(ctx, '✓', x + r - 3, y - r + 4, { size: 16, weight: 900, align: 'center', color: TEAL });
      }
      if (isCurrent) {
        ctx.beginPath();
        ctx.arc(x, y, r + 7 + Math.sin(t * 3) * 2, 0, Math.PI * 2);
        ctx.strokeStyle = TEAL;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      const label = isBoss ? 'VESSKAR · BOSS' : info.label;
      if (canEnter || isBoss || isCurrent) {
        text(ctx, label, x, isBoss ? y - r - 14 : y + r + 13, { size: isBoss ? 15 : 12.5, weight: 800, align: 'center', color: isBoss ? '#ff9e9e' : GOLD });
      }
      if (canEnter) hit(game, x - r - 6, y - r - 6, (r + 6) * 2, (r + 6) * 2, 'node', node.id,
        `${info.label} — Depth ${node.floor + 1}. Click to enter.`);
      else hit(game, x - r, y - r, r * 2, r * 2, 'none', null, `${info.label} — Depth ${node.floor + 1}`);
    }
  }

  // Legend panel.
  panel(ctx, 26, 150, 196, 308);
  text(ctx, 'ROOMS', 124, 176, { size: 16, weight: 800, align: 'center', color: GOLD, font: FONT_TITLE });
  Object.entries(ROOM_INFO).forEach(([type, info], i) => {
    const y = 208 + i * 35;
    drawIcon(ctx, info.icon, 56, y, 24, info.color);
    text(ctx, info.label, 78, y + 1, { size: 15.5, weight: 600 });
    void type;
  });
  panel(ctx, 26, 476, 196, 196);
  text(ctx, 'YOUR DECK', 124, 500, { size: 15, weight: 800, align: 'center', color: GOLD, font: FONT_TITLE });
  text(ctx, `${run.deck.length} cards`, 124, 530, { size: 21, weight: 800, align: 'center' });
  text(ctx, `${run.relics.length} relics · ${run.potions.filter(Boolean).length} potions`, 124, 558, { size: 13.5, align: 'center', color: DIM });
  text(ctx, `Fights won: ${run.stats.fights}`, 124, 584, { size: 13.5, align: 'center', color: DIM });
  button(game, ctx, 48, 606, 152, 44, 'View Deck (D)', 'deck', null, { size: 15.5 });

  if (game.message) {
    panel(ctx, 420, 742, 440, 42, { fill: 'rgba(6,32,48,0.9)' });
    text(ctx, game.message, 640, 764, { size: 15, align: 'center', color: TEAL });
  }
}

/** Stage positions of the fighters, shared with the effects layer. */
export function fighterLayout(combat) {
  const living = combat.enemies;
  const spots = {
    1: [{ x: 880, s: 262 }],
    2: [{ x: 742, s: 224 }, { x: 1024, s: 224 }],
    3: [{ x: 620, s: 196 }, { x: 830, s: 210 }, { x: 1012, s: 196 }],
  }[Math.min(3, Math.max(1, living.length))];
  return {
    player: { x: 238, y: 542, s: 238 },
    enemies: living.map((enemy, i) => ({ enemy, x: spots[i].x, y: 542, s: Math.min(302, spots[i].s * (ENEMIES[enemy.kind].scale || 1)) })),
  };
}

/** Intent bubble above an enemy: icon, amount, colour by danger. */
function drawIntent(game, ctx, enemy, x, y, t) {
  const label = intentLabel(enemy.intent, enemy.strength);
  const kind = enemy.intent ? enemy.intent.kind : 'debuff';
  const colors = { attack: '#ff6d5d', attackDebuff: '#ff8c69', block: '#6fb7ff', buff: '#ffd166', debuff: '#c39bd3' };
  const color = colors[kind] || '#c39bd3';
  const w = label.text.length > 3 ? 96 : 78;
  const bobY = y + Math.sin(t * 2.6 + x * 0.02) * 3;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  rr(ctx, x - w / 2, bobY - 21, w, 42, 21);
  ctx.fillStyle = 'rgba(8,26,40,0.94)';
  ctx.fill();
  ctx.restore();
  rr(ctx, x - w / 2, bobY - 21, w, 42, 21);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Little tail pointing at the enemy.
  ctx.fillStyle = 'rgba(8,26,40,0.94)';
  ctx.beginPath();
  ctx.moveTo(x - 8, bobY + 19);
  ctx.lineTo(x + 8, bobY + 19);
  ctx.lineTo(x, bobY + 31);
  ctx.closePath();
  ctx.fill();
  drawIcon(ctx, label.icon, x - w / 2 + 22, bobY, 26, color);
  text(ctx, label.text, x + 13, bobY + 1, { size: 21, weight: 900, align: 'center', color });
  hit(game, x - w / 2, bobY - 21, w, 42, 'none', null, intentText(enemy));
}

/** Status chips for a fighter (strength, weak, vulnerable, rot). */
function drawStatuses(game, ctx, fighter, x, y, isPlayer = false) {
  let cx = x;
  if (fighter.strength) cx += statusChip(ctx, cx, y, 'sword', fighter.strength, '#ffb26d', `Strength ${fighter.strength}: attacks deal +${fighter.strength} damage.`, game);
  if (fighter.weak) cx += statusChip(ctx, cx, y, 'wave', fighter.weak, '#9fc3cf', `Weak ${fighter.weak}: attacks deal 25% less damage.`, game);
  if (fighter.vuln) cx += statusChip(ctx, cx, y, 'eye', fighter.vuln, '#ff9eb5', `Vulnerable ${fighter.vuln}: takes 50% more attack damage.`, game);
  if (fighter.poison) cx += statusChip(ctx, cx, y, 'venom', fighter.poison, '#b8e986', `Brine-rot ${fighter.poison}: takes ${fighter.poison} damage at turn start, then fades.`, game);
  if (isPlayer) {
    const powers = fighter.powers;
    if (powers.plated) cx += statusChip(ctx, cx, y, 'shield', powers.plated, TEAL, `Iron Kelp: gain ${powers.plated} Block at end of turn.`, game);
    if (powers.thorns) cx += statusChip(ctx, cx, y, 'barnacles', powers.thorns, '#d8cdb0', `Thorns ${powers.thorns}: attackers take ${powers.thorns} damage.`, game);
    if (powers.storm) cx += statusChip(ctx, cx, y, 'bolt', powers.storm, GOLD, `Tempest Engine: +${powers.storm} Energy each turn.`, game);
    if (powers.barnacles) cx += statusChip(ctx, cx, y, 'barnacles', powers.barnacles, '#aef3e2', `Thousand Barnacles: playing a card deals ${powers.barnacles} to a random enemy.`, game);
  }
  return cx - x;
}

/** Block badge beside a health bar. */
function blockBadge(ctx, x, y, block) {
  if (block <= 0) return;
  ctx.beginPath();
  ctx.arc(x, y, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#14455c';
  ctx.fill();
  ctx.strokeStyle = '#6fb7ff';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  drawIcon(ctx, 'shield', x, y - 1, 19, '#a8d8ff');
  text(ctx, `${block}`, x, y + 22, { size: 14, weight: 900, align: 'center', color: '#a8d8ff' });
}

/** The combat screen: fighters, intents, energy, hand and piles. */
function drawCombat(game, ctx, t) {
  const run = game.run;
  const combat = run.combat;
  const isBoss = combat.roomType === 'boss';
  drawBackground(ctx, t, isBoss ? 'boss' : 'deep');
  drawHud(game, ctx, t);
  const layout = fighterLayout(combat);

  // Room banner.
  const roomLabel = isBoss ? '☠  VESSKAR, THE DROWNED CROWN  ☠'
    : combat.roomType === 'elite' ? '⚔  ELITE ENCOUNTER' : `⚔  Depth ${run.floor + 1} — Battle`;
  if (!game.shotTitle) shadowText(ctx, roomLabel, 640, 78, { size: isBoss ? 27 : 23, weight: 800, align: 'center', font: FONT_TITLE, color: isBoss ? '#ffb3ab' : INK });
  if (!game.shotTitle) text(ctx, `Turn ${combat.turn}`, 640, 104, { size: 15, weight: 700, align: 'center', color: DIM });

  // Combat log, top-left.
  if (!game.shotTitle) panel(ctx, 18, 66, 300, 108, { fill: 'rgba(4,24,38,0.66)' });
  (game.shotTitle ? [] : combat.log.slice(-4)).forEach((line, i) => {
    const lines = wrapLines(ctx, line, 276, `500 13.5px ${FONT_BODY}`);
    text(ctx, lines[0] + (lines.length > 1 ? '…' : ''), 32, 88 + i * 23, { size: 13.5, color: i === combat.log.slice(-4).length - 1 ? INK : DIM });
  });

  // Incoming damage warning.
  const incoming = incomingDamage(run);
  if (incoming > 0 && !combat.over) {
    const lethal = incoming > run.hp + combat.playerBlock;
    panel(ctx, 1032, 66, 230, 46, { fill: lethal ? 'rgba(80,16,16,0.88)' : 'rgba(6,32,48,0.8)', stroke: lethal ? '#ff6d5d' : 'rgba(255,157,107,0.6)' });
    drawIcon(ctx, 'sword', 1062, 89, 24, '#ff9e6d');
    text(ctx, `Incoming ${incoming}`, 1084, 90, { size: 17, weight: 800, color: lethal ? '#ffb3ab' : '#ffcf9e' });
  }

  // Player.
  const p = layout.player;
  const playerLunge = game.playerLunge > 0 ? Math.sin(game.playerLunge * Math.PI) * 34 : 0;
  drawShadow(ctx, p.x, p.y + 8, 92);
  drawCreature(ctx, 'player', p.x + playerLunge, p.y, p.s, t);
  shadowText(ctx, 'The Tidecaller', p.x, p.y + 30, { size: 17, weight: 800, align: 'center', font: FONT_TITLE });
  hpBar(ctx, p.x - 82, p.y + 44, 164, run.hp, run.maxHp, { h: 18 });
  blockBadge(ctx, p.x - 104, p.y + 52, combat.playerBlock);
  drawStatuses(game, ctx, combat, p.x - 82, p.y + 68, true);

  // Enemies.
  const selectedDef = game.selected !== null && combat.hand[game.selected] ? cardDef(combat.hand[game.selected]) : null;
  const targeting = selectedDef && needsTarget(selectedDef);
  layout.enemies.forEach(({ enemy, x, y, s }, index) => {
    if (enemy.dead) return;
    const lunge = enemy.lunge > 0 ? -Math.sin(enemy.lunge * Math.PI) * 40 : 0;
    drawShadow(ctx, x, y + 8, s * 0.36);
    if (targeting) {
      const pulse = 1 + Math.sin(t * 5) * 0.05;
      ctx.beginPath();
      ctx.ellipse(x, y - s * 0.42, s * 0.42 * pulse, s * 0.52 * pulse, 0, 0, Math.PI * 2);
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3.4;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -t * 40;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawCreature(ctx, ENEMIES[enemy.kind].art, x + lunge, y, s, t, ENEMIES[enemy.kind].tint);
    if (enemy.flash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.75, enemy.flash);
      const flash = ctx.createRadialGradient(x, y - s * 0.45, 4, x, y - s * 0.45, s * 0.55);
      flash.addColorStop(0, 'rgba(255,255,255,0.95)');
      flash.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = flash;
      ctx.beginPath();
      ctx.ellipse(x, y - s * 0.45, s * 0.42, s * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawIntent(game, ctx, enemy, x, y - s - (ENEMIES[enemy.kind].boss ? 64 : 34), t);
    shadowText(ctx, enemy.name, x, y + 30, { size: ENEMIES[enemy.kind].boss ? 18 : 16.5, weight: 800, align: 'center', font: FONT_TITLE });
    hpBar(ctx, x - 82, y + 44, 164, enemy.hp, enemy.maxHp, { h: 18 });
    blockBadge(ctx, x - 104, y + 52, enemy.block);
    drawStatuses(game, ctx, enemy, x - 82, y + 68);
    const livingIndex = livingEnemies(combat).indexOf(enemy);
    hit(game, x - s * 0.4, y - s - 6, s * 0.8, s + 6, 'enemy', livingIndex, intentText(enemy));
    void index;
  });

  // Energy orb.
  const orbX = 104;
  const orbY = 706;
  const orbGlow = ctx.createRadialGradient(orbX, orbY, 6, orbX, orbY, 78);
  orbGlow.addColorStop(0, 'rgba(255,200,87,0.5)');
  orbGlow.addColorStop(1, 'rgba(255,200,87,0)');
  ctx.fillStyle = orbGlow;
  ctx.beginPath();
  ctx.arc(orbX, orbY, 78, 0, Math.PI * 2);
  ctx.fill();
  const orb = ctx.createRadialGradient(orbX - 14, orbY - 16, 6, orbX, orbY, 54);
  orb.addColorStop(0, '#fff3cf');
  orb.addColorStop(0.5, '#ffc857');
  orb.addColorStop(1, '#c97e1e');
  ctx.beginPath();
  ctx.arc(orbX, orbY, 50, 0, Math.PI * 2);
  ctx.fillStyle = orb;
  ctx.fill();
  ctx.strokeStyle = '#7a4d0d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(orbX, orbY, 41, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(122,77,13,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, `${combat.energy}/${3 + combat.powers.storm}`, orbX, orbY - 4, { size: 31, weight: 900, align: 'center', color: '#3a2405' });
  text(ctx, 'ENERGY', orbX, orbY + 24, { size: 12.5, weight: 900, align: 'center', color: '#6b4308' });
  hit(game, orbX - 52, orbY - 52, 104, 104, 'none', null, `Energy ${combat.energy}: spend it on cards. Refills each turn.`);

  // Draw and discard piles.
  drawPile(game, ctx, 196, 688, combat.drawPile.length, 'DRAW PILE', TEAL, `Draw pile: ${combat.drawPile.length} cards. Your deck has ${run.deck.length}.`);
  drawPile(game, ctx, 1128, 688, combat.discard.length, 'DISCARD', '#9fc3cf', `Discard pile: ${combat.discard.length} cards. Reshuffled when the draw pile empties.`);
  if (combat.exhaust.length) {
    text(ctx, `Exhausted: ${combat.exhaust.length}`, 1128, 782, { size: 13, align: 'center', color: DIM });
  }

  // End turn.
  if (!combat.over) {
    button(game, ctx, 1078, 536, 164, 58, 'END TURN  ⏎', 'endTurn', null, { primary: true, size: 20 });
  }

  // The hand: fanned cards along the bottom.
  drawHand(game, ctx, t);

  if (targeting) {
    panel(ctx, 470, 128, 340, 44, { fill: 'rgba(58,36,5,0.9)', stroke: GOLD });
    text(ctx, `Choose a target for ${cardName(combat.hand[game.selected])}`, 640, 151, { size: 16.5, weight: 800, align: 'center', color: '#ffe9a8' });
  }
  if (game.shotTitle) drawCoverTitle(ctx);
}

/** A face-down pile with its count and label. */
function drawPile(game, ctx, cx, cy, count, label, color, tip) {
  for (let i = 2; i >= 0; i -= 1) {
    rr(ctx, cx - 34 + i * 3, cy - 48 - i * 3, 68, 96, 8);
    ctx.fillStyle = i === 0 ? '#123c50' : '#0d3045';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  drawIcon(ctx, 'wave', cx, cy - 16, 34, color);
  ctx.beginPath();
  ctx.arc(cx + 30, cy + 40, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#081e30';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `${count}`, cx + 30, cy + 41, { size: 16, weight: 900, align: 'center', color });
  text(ctx, label, cx, cy + 66, { size: 12.5, weight: 800, align: 'center', color });
  hit(game, cx - 40, cy - 56, 80, 112, 'none', null, tip);
}

/** Hand layout: positions for each card in the fan. */
export function handLayout(count) {
  const cardW = 150;
  const cardH = 212;
  const spread = Math.min(104, count > 1 ? 640 / (count - 1) : 104);
  const startX = 640 - (spread * (count - 1)) / 2;
  return Array.from({ length: count }, (_, i) => {
    const centre = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
    return {
      x: startX + i * spread - cardW / 2,
      y: 800 - cardH + 26 + Math.abs(centre) * 20,
      w: cardW,
      h: cardH,
      rot: centre * 0.07,
    };
  });
}

function drawHand(game, ctx, t) {
  const combat = game.run.combat;
  const layout = handLayout(combat.hand.length);
  // Which card is hovered (topmost wins, so scan from the right).
  let hovered = -1;
  for (let i = layout.length - 1; i >= 0; i -= 1) {
    const r = layout[i];
    if (game.hover.x >= r.x && game.hover.x <= r.x + r.w && game.hover.y >= r.y - 40 && game.hover.y <= 800) {
      hovered = i;
      break;
    }
  }
  game.hoverCard = hovered;
  const order = layout.map((_, i) => i).sort((a, b) => (a === hovered || a === game.selected ? 1 : 0) - (b === hovered || b === game.selected ? 1 : 0));
  for (const i of order) {
    const card = combat.hand[i];
    const def = cardDef(card);
    const r = layout[i];
    const lifted = i === hovered || i === game.selected;
    const lift = i === game.selected ? 58 : i === hovered ? 44 : 0;
    ctx.save();
    ctx.translate(r.x + r.w / 2, r.y + r.h / 2 - lift);
    ctx.rotate(lifted ? 0 : r.rot);
    const scale = lifted ? 1.14 : 1;
    ctx.scale(scale, scale);
    drawCard(game, ctx, card, -r.w / 2, -r.h / 2, r.w, r.h, {
      t, selected: i === game.selected, dim: def.cost > combat.energy,
    });
    ctx.restore();
    // Keyboard number badge.
    ctx.beginPath();
    ctx.arc(r.x + 14, r.y + r.h - 12 - lift, 12, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8,30,46,0.92)';
    ctx.fill();
    ctx.strokeStyle = TEAL;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    text(ctx, `${i + 1}`, r.x + 14, r.y + r.h - 11 - lift, { size: 13, weight: 900, align: 'center', color: TEAL });
    hit(game, r.x, r.y - lift, r.w, r.h, 'card', i,
      def.cost > combat.energy ? `Needs ${def.cost} Energy — you have ${combat.energy}.` : null);
  }
}

/** Big title ribbon used on the cover screenshot scene. */
function drawCoverTitle(ctx) {
  const grad = ctx.createLinearGradient(0, 52, 0, 168);
  grad.addColorStop(0, 'rgba(3,16,28,0)');
  grad.addColorStop(0.5, 'rgba(3,16,28,0.72)');
  grad.addColorStop(1, 'rgba(3,16,28,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(240, 52, 800, 116);
  shadowText(ctx, 'TIDEBOUND SIGILS', 640, 104, { size: 58, weight: 900, align: 'center', font: FONT_TITLE, color: '#eafcff' });
  text(ctx, 'A ROGUELIKE DECKBUILDER BENEATH THE DROWNED OBSERVATORY', 640, 142,
    { size: 15.5, weight: 700, align: 'center', color: GOLD });
}

/** Screen heading with subtitle, shared by the room screens. */
function heading(ctx, title, subtitle, color = INK) {
  shadowText(ctx, title, 640, 96, { size: 40, weight: 900, align: 'center', font: FONT_TITLE, color });
  if (subtitle) text(ctx, subtitle, 640, 132, { size: 17, align: 'center', color: DIM });
}

/** Victory rewards: gold, relic, potion and a choice of three cards. */
function drawReward(game, ctx, t) {
  const run = game.run;
  const reward = run.reward;
  drawBackground(ctx, t, 'calm');
  drawHud(game, ctx, t);
  drawShadow(ctx, 170, 640, 84);
  drawCreature(ctx, 'player', 170, 640, 216, t);
  drawCreature(ctx, 'wisp', 1116, 300, 120, t, ENEMIES.lanternWisp.tint);
  heading(ctx, reward.roomType === 'boss' ? 'THE CROWN IS YOURS' : 'VICTORY',
    reward.roomType === 'elite' ? 'The elite dissolves. Choose a card for your deck.'
      : 'The way deeper is open. Choose a card for your deck.',
    reward.roomType === 'boss' ? GOLD : INK);

  // Spoils already claimed.
  const spoils = [`+${reward.gold} gold`];
  if (reward.relic) spoils.push(`${RELICS[reward.relic].name} (relic)`);
  if (reward.potion) spoils.push(POTIONS[reward.potion].name);
  panel(ctx, 390, 152, 500, 48, { fill: 'rgba(58,36,5,0.82)', stroke: GOLD });
  drawIcon(ctx, 'coin', 428, 176, 26, GOLD);
  text(ctx, spoils.join('   ·   '), 652, 177, { size: 17.5, weight: 800, align: 'center', color: '#ffe9a8' });

  reward.cards.forEach((id, i) => {
    const x = 640 + (i - 1) * 262 - 105;
    const y = 232;
    const hovered = game.hover.x >= x && game.hover.x <= x + 210 && game.hover.y >= y && game.hover.y <= y + 296;
    ctx.save();
    if (hovered) {
      ctx.translate(x + 105, y + 148);
      ctx.scale(1.06, 1.06);
      ctx.translate(-x - 105, -y - 148);
    }
    drawCard(game, ctx, { id, up: false }, x, y, 210, 296, { t, selected: hovered });
    ctx.restore();
    text(ctx, CARDS[id].rarity.toUpperCase(), x + 105, y + 322, {
      size: 14, weight: 900, align: 'center', color: RARITY_COLORS[CARDS[id].rarity],
    });
    hit(game, x, y, 210, 296, 'rewardCard', id);
  });
  button(game, ctx, 545, 592, 190, 54, 'Skip card', 'rewardSkip', null, { size: 18 });
  text(ctx, `Deck: ${run.deck.length} cards`, 640, 676, { size: 15, align: 'center', color: DIM });
}

/** Rest room: heal, or upgrade a card at the lantern. */
function drawRest(game, ctx, t) {
  const run = game.run;
  drawBackground(ctx, t, 'calm');
  drawHud(game, ctx, t);
  heading(ctx, 'A Quiet Hollow', 'Rest by the lantern-light, or hone a sigil for the descent ahead.');
  // Campfire of lanterns.
  const glow = ctx.createRadialGradient(640, 430, 10, 640, 430, 260);
  glow.addColorStop(0, 'rgba(255,190,90,0.5)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(360, 170, 560, 520);
  drawShadow(ctx, 470, 560, 84);
  drawCreature(ctx, 'player', 470, 560, 208, t);
  drawCreature(ctx, 'wisp', 640, 470, 128, t, ENEMIES.lanternWisp.tint);
  drawCreature(ctx, 'jelly', 828, 420, 128, t, ENEMIES.choirJelly.tint);
  const heal = Math.round(run.maxHp * 0.3);
  panel(ctx, 300, 596, 680, 118);
  button(game, ctx, 332, 622, 300, 66, `♥  Rest — heal ${heal} HP`, 'restHeal', null, { primary: true, size: 19 });
  button(game, ctx, 652, 622, 300, 66, '⚒  Upgrade a card', 'restUpgrade', null, { size: 19 });
  text(ctx, `Health ${run.hp} / ${run.maxHp}`, 640, 576, { size: 16, weight: 700, align: 'center', color: DIM });
}

/** Card picker used for upgrades and shop removals. */
function drawCardPicker(game, ctx, t) {
  const run = game.run;
  drawBackground(ctx, t, 'calm');
  drawHud(game, ctx, t);
  heading(ctx, game.pickerTitle || 'Choose a card', game.pickerSubtitle || '');
  const cards = run.deck;
  const cols = Math.min(6, Math.max(1, cards.length));
  const rows = Math.ceil(cards.length / cols);
  const cardW = rows > 3 ? 128 : 158;
  const cardH = cardW * 1.42;
  const gapX = cardW + 16;
  const gapY = cardH + 14;
  const startX = 640 - (gapX * (cols - 1)) / 2 - cardW / 2;
  const startY = rows > 3 ? 158 : 196;
  cards.forEach((card, i) => {
    const x = startX + (i % cols) * gapX;
    const y = startY + Math.floor(i / cols) * gapY;
    const eligible = game.pickerMode !== 'upgrade' || !card.up;
    drawCard(game, ctx, card, x, y, cardW, cardH, { t, dim: !eligible });
    if (eligible) hit(game, x, y, cardW, cardH, 'pickerCard', i);
  });
  button(game, ctx, 565, 730, 150, 48, 'Back', 'pickerBack', null, { size: 17 });
}

/** Shop: cards, a relic, potions and card removal for gold. */
function drawShop(game, ctx, t) {
  const run = game.run;
  const shop = run.shop;
  drawBackground(ctx, t, 'calm');
  drawHud(game, ctx, t);
  heading(ctx, "The Ferryman's Stall", '"Gold for sigils, traveller. The tide waits for no one."');
  drawCreature(ctx, 'duelist', 150, 600, 210, t, ENEMIES.abyssDuelist.tint);
  drawCreature(ctx, 'wisp', 1136, 268, 104, t, ENEMIES.lanternWisp.tint);

  shop.cards.forEach((offer, i) => {
    const x = 300 + i * 176;
    const y = 196;
    if (offer.sold) {
      panel(ctx, x, y, 160, 226, { fill: 'rgba(6,28,42,0.6)' });
      text(ctx, 'SOLD', x + 80, y + 113, { size: 24, weight: 900, align: 'center', color: DIM, font: FONT_TITLE });
    } else {
      drawCard(game, ctx, { id: offer.id, up: false }, x, y, 160, 226, {
        t, price: offer.price, affordable: run.gold >= offer.price,
      });
      hit(game, x, y, 160, 240, 'shopCard', i);
    }
  });

  // Relic, potions and removal along the counter.
  panel(ctx, 282, 466, 716, 168);
  let cx = 330;
  if (shop.relic && !shop.relicSold) {
    const relic = RELICS[shop.relic];
    ctx.beginPath();
    ctx.arc(cx + 34, 522, 34, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20,70,92,0.95)';
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    drawIcon(ctx, relic.icon, cx + 34, 522, 42, GOLD);
    text(ctx, relic.name, cx + 34, 578, { size: 15, weight: 800, align: 'center' });
    text(ctx, `${shop.relicPrice} gold`, cx + 34, 602, { size: 15, weight: 800, align: 'center', color: run.gold >= shop.relicPrice ? GOLD : '#ff8c8c' });
    hit(game, cx - 6, 478, 92, 140, 'shopRelic', null, `${relic.name} — ${relic.text}`);
  } else {
    text(ctx, 'Relic sold', cx + 34, 540, { size: 16, weight: 700, align: 'center', color: DIM });
  }
  cx += 150;
  shop.potions.forEach((offer, i) => {
    if (offer.sold) {
      text(ctx, 'Sold', cx + 34, 540, { size: 16, weight: 700, align: 'center', color: DIM });
    } else {
      const potion = POTIONS[offer.id];
      ctx.beginPath();
      ctx.arc(cx + 34, 522, 32, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(20,70,92,0.95)';
      ctx.fill();
      ctx.strokeStyle = potion.color;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      drawIcon(ctx, potion.icon, cx + 34, 522, 38, potion.color);
      text(ctx, potion.name, cx + 34, 578, { size: 14, weight: 800, align: 'center' });
      text(ctx, `${offer.price} gold`, cx + 34, 602, { size: 15, weight: 800, align: 'center', color: run.gold >= offer.price ? GOLD : '#ff8c8c' });
      hit(game, cx - 4, 480, 84, 138, 'shopPotion', i, `${potion.name} — ${potion.text}`);
    }
    cx += 150;
  });
  // Card removal service.
  drawIcon(ctx, 'deck', cx + 34, 516, 52, '#ff9eb5');
  text(ctx, 'Remove a card', cx + 34, 578, { size: 15, weight: 800, align: 'center' });
  text(ctx, shop.removed ? 'Done' : `${shop.removePrice} gold`, cx + 34, 602,
    { size: 15, weight: 800, align: 'center', color: shop.removed ? DIM : run.gold >= shop.removePrice ? GOLD : '#ff8c8c' });
  if (!shop.removed) hit(game, cx - 8, 478, 92, 140, 'shopRemove', null, 'Remove one card from your deck, forever.');

  button(game, ctx, 545, 668, 190, 56, 'Leave shop', 'leaveRoom', null, { primary: true, size: 19 });
  if (game.message) text(ctx, game.message, 640, 752, { size: 15.5, align: 'center', color: TEAL });
}

/** Event room: a strange encounter with choices. */
function drawEvent(game, ctx, t) {
  const event = game.run.event;
  drawBackground(ctx, t, 'deep');
  drawHud(game, ctx, t);
  drawCreature(ctx, 'jelly', 212, 430, 190, t, ENEMIES.choirJelly.tint);
  drawShadow(ctx, 1064, 620, 84);
  drawCreature(ctx, 'player', 1064, 620, 206, t);
  heading(ctx, event.title, null, '#e3c8f5');
  panel(ctx, 330, 150, 620, 150);
  wrapLines(ctx, event.text, 560, `500 18px ${FONT_BODY}`).forEach((line, i) => {
    text(ctx, line, 640, 192 + i * 27, { size: 18, align: 'center' });
  });
  if (event.resolved) {
    panel(ctx, 380, 340, 520, 96, { fill: 'rgba(6,40,44,0.9)', stroke: TEAL });
    wrapLines(ctx, event.resolved, 470, `600 17px ${FONT_BODY}`).forEach((line, i) => {
      text(ctx, line, 640, 372 + i * 25, { size: 17, weight: 600, align: 'center', color: '#c8f5e8' });
    });
    button(game, ctx, 545, 480, 190, 56, 'Continue', 'leaveRoom', null, { primary: true, size: 19 });
  } else {
    event.choices.forEach((choice, i) => {
      const y = 336 + i * 92;
      const hovered = game.hover.x >= 390 && game.hover.x <= 890 && game.hover.y >= y && game.hover.y <= y + 76;
      panel(ctx, 390, y, 500, 76, { fill: hovered ? 'rgba(24,80,100,0.94)' : 'rgba(6,32,48,0.88)', stroke: hovered ? GOLD : 'rgba(195,155,211,0.6)' });
      text(ctx, choice.label, 640, y + 27, { size: 19, weight: 800, align: 'center', font: FONT_TITLE });
      text(ctx, choice.detail, 640, y + 54, { size: 15, align: 'center', color: DIM });
      hit(game, 390, y, 500, 76, 'eventChoice', i);
    });
  }
}

/** Treasure room: a relic and gold, freely given. */
function drawTreasure(game, ctx, t) {
  const run = game.run;
  drawBackground(ctx, t, 'calm');
  drawHud(game, ctx, t);
  heading(ctx, 'Sunken Treasure', 'A strongbox from a ship that never surfaced.');
  const glow = ctx.createRadialGradient(640, 420, 10, 640, 420, 300);
  glow.addColorStop(0, 'rgba(255,200,87,0.55)');
  glow.addColorStop(1, 'rgba(255,200,87,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(320, 130, 640, 580);
  drawIcon(ctx, 'chest', 640, 400, 230, GOLD);
  if (game.treasureRelic) {
    const relic = RELICS[game.treasureRelic];
    panel(ctx, 420, 528, 440, 74, { fill: 'rgba(58,36,5,0.88)', stroke: GOLD });
    drawIcon(ctx, relic.icon, 478, 565, 40, GOLD);
    text(ctx, relic.name, 516, 552, { size: 20, weight: 800, font: FONT_TITLE });
    text(ctx, relic.text, 516, 580, { size: 14.5, color: DIM });
  }
  text(ctx, '+40 gold', 640, 502, { size: 19, weight: 800, align: 'center', color: GOLD });
  button(game, ctx, 545, 640, 190, 56, 'Continue', 'leaveRoom', null, { primary: true, size: 19 });
  void run;
}

/** Run summary: victory or the tide's verdict. */
function drawEnd(game, ctx, t) {
  const run = game.run;
  drawBackground(ctx, t, run.won ? 'calm' : 'boss');
  if (run.won) {
    drawShadow(ctx, 640, 470, 130);
    drawCreature(ctx, 'player', 640, 470, 252, t);
    drawCreature(ctx, 'wisp', 420, 300, 110, t, ENEMIES.lanternWisp.tint);
    drawCreature(ctx, 'jelly', 866, 320, 128, t, ENEMIES.choirJelly.tint);
    shadowText(ctx, 'THE TIDE TURNS', 640, 116, { size: 62, weight: 900, align: 'center', font: FONT_TITLE, color: GOLD });
    text(ctx, 'Vesskar sinks, the crown is yours, and the observatory breathes again.', 640, 162, { size: 19, align: 'center', color: INK });
  } else {
    drawShadow(ctx, 640, 500, 170);
    drawCreature(ctx, 'crown', 640, 500, 300, t, ENEMIES.drownedCrown.tint);
    shadowText(ctx, 'THE TIDE TAKES YOU', 640, 116, { size: 58, weight: 900, align: 'center', font: FONT_TITLE, color: '#ffb3ab' });
    text(ctx, `Your lantern gutters out at Depth ${Math.max(1, run.floor + 1)}. The sigils drift on without you.`, 640, 162, { size: 19, align: 'center', color: INK });
  }
  panel(ctx, 440, 512, 400, 150);
  const rows = [
    ['Rooms explored', run.stats.rooms],
    ['Fights won', run.stats.fights],
    ['Elites slain', run.stats.elites],
    ['Cards played', run.stats.cardsPlayed],
    ['Damage dealt', run.stats.damageDealt],
    ['Final deck', `${run.deck.length} cards · ${run.relics.length} relics`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 540 + i * 21;
    text(ctx, label, 478, y, { size: 15, color: DIM });
    text(ctx, `${value}`, 802, y, { size: 15, weight: 800, align: 'right' });
  });
  button(game, ctx, 505, 692, 270, 60, '↻  NEW DESCENT', 'restart', null, { primary: true, size: 20 });
}

/** Deck viewer overlay. */
function drawDeckOverlay(game, ctx, t) {
  const run = game.run;
  ctx.fillStyle = 'rgba(2,10,18,0.82)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  shadowText(ctx, `Your Deck — ${run.deck.length} cards`, 640, 62, { size: 34, weight: 900, align: 'center', font: FONT_TITLE });
  const sorted = run.deck.slice().sort((a, b) => CARDS[a.id].name.localeCompare(CARDS[b.id].name));
  const cols = 7;
  const rows = Math.ceil(sorted.length / cols);
  const cardW = rows > 4 ? 118 : 146;
  const cardH = cardW * 1.42;
  const gapX = cardW + 14;
  const gapY = cardH + 12;
  const startX = 640 - (gapX * (cols - 1)) / 2 - cardW / 2;
  const startY = 104;
  sorted.forEach((card, i) => {
    const x = startX + (i % cols) * gapX;
    const y = startY + Math.floor(i / cols) * gapY;
    drawCard(game, ctx, card, x, y, cardW, cardH, { t });
  });
  button(game, ctx, 565, 726, 150, 50, 'Close (D)', 'closeOverlay', null, { primary: true, size: 17 });
}

/** How-to-play overlay. */
function drawHelpOverlay(game, ctx) {
  ctx.fillStyle = 'rgba(2,10,18,0.82)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 290, 84, 700, 612);
  shadowText(ctx, 'How to Play', 640, 132, { size: 38, weight: 900, align: 'center', font: FONT_TITLE, color: GOLD });
  const lines = [
    ['Chart the descent', 'Pick a glowing room on the map. Battles, elites, rests, shops, events and treasure all lead down to Vesskar, the Drowned Crown. Beat the boss to end the run.'],
    ['Fight with sigils', 'Each turn you draw 5 cards and gain 3 Energy. Click a card to play it; targeted cards then ask for an enemy. Keys 1–9 select cards, Enter ends the turn.'],
    ['Read the intents', 'The bubble over each enemy is its plan: ⚔ attack, 🛡 block, ↑ grow stronger, ☠ curse. Block absorbs damage and fades each round — time yours to theirs.'],
    ['Statuses', 'Weak: attacks deal 25% less. Vulnerable: take 50% more. Brine-rot: damage each turn, then fades. Strength adds to every hit.'],
    ['Build the deck', 'Win fights to draft new cards, rest to heal or upgrade, spend gold in shops, and collect relics and potions. A lean deck beats a bloated one.'],
    ['Keys', '1–9 play/select · Enter/Space end turn · D deck · M mute · Esc cancel/close'],
  ];
  let y = 182;
  for (const [title, body] of lines) {
    text(ctx, title, 348, y, { size: 18, weight: 800, color: TEAL, font: FONT_TITLE });
    y += 26;
    wrapLines(ctx, body, 584, `500 15.5px ${FONT_BODY}`).forEach((line) => {
      text(ctx, line, 348, y, { size: 15.5, color: INK });
      y += 22;
    });
    y += 14;
  }
  button(game, ctx, 550, 622, 180, 52, 'Close', 'closeOverlay', null, { primary: true, size: 18 });
}

/** Floating damage numbers and particles, above everything. */
function drawFx(game, ctx) {
  for (const particle of game.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, particle.life);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const floater of game.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, floater.life * 1.6);
    shadowText(ctx, floater.text, floater.x, floater.y, {
      size: floater.size || 30, weight: 900, align: 'center', font: FONT_TITLE, color: floater.color,
    });
    ctx.restore();
  }
  if (game.banner && game.banner.life > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, game.banner.life * 2);
    shadowText(ctx, game.banner.text, 640, 300, { size: 54, weight: 900, align: 'center', font: FONT_TITLE, color: GOLD });
    ctx.restore();
  }
}

/** Hover tooltip from the topmost hit region that carries one. */
function drawTooltip(game, ctx) {
  for (let i = game.hits.length - 1; i >= 0; i -= 1) {
    const region = game.hits[i];
    if (!region.tip) continue;
    const { x, y } = game.hover;
    if (x < region.x || x > region.x + region.w || y < region.y || y > region.y + region.h) continue;
    const lines = wrapLines(ctx, region.tip, 300, `600 14.5px ${FONT_BODY}`);
    const w = Math.min(324, Math.max(...lines.map((line) => line.length * 7.4)) + 26);
    const h = lines.length * 20 + 18;
    const tx = Math.min(VIEW.width - w - 12, Math.max(12, x + 18));
    const ty = Math.max(58, y - h - 14);
    panel(ctx, tx, ty, w, h, { fill: 'rgba(4,24,38,0.96)', radius: 10 });
    lines.forEach((line, j) => text(ctx, line, tx + 13, ty + 19 + j * 20, { size: 14.5, weight: 600 }));
    return;
  }
}

/** Draw the whole game for this frame and register hit regions. */
export function drawGame(game, ctx, t) {
  game.hits = [];
  ctx.save();
  if (game.shake > 0) {
    const mag = game.shake * 9;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }
  switch (game.screen) {
    case 'title': drawTitle(game, ctx, t); break;
    case 'map': drawMap(game, ctx, t); break;
    case 'combat': drawCombat(game, ctx, t); break;
    case 'reward': drawReward(game, ctx, t); break;
    case 'rest': drawRest(game, ctx, t); break;
    case 'picker': drawCardPicker(game, ctx, t); break;
    case 'shop': drawShop(game, ctx, t); break;
    case 'event': drawEvent(game, ctx, t); break;
    case 'treasure': drawTreasure(game, ctx, t); break;
    case 'end': drawEnd(game, ctx, t); break;
    default: drawTitle(game, ctx, t);
  }
  if (game.overlay === 'deck') drawDeckOverlay(game, ctx, t);
  if (game.overlay === 'help') drawHelpOverlay(game, ctx);
  drawFx(game, ctx);
  ctx.restore();
  if (!game.shot && !game.overlay) drawTooltip(game, ctx);
}
