// Procedural art for Tidebound Sigils: every creature, card picture,
// icon and backdrop is drawn with canvas paths at runtime. No image
// files, no network — the whole drowned observatory is code.

export const VIEW = { width: 1280, height: 800 };

/** Rounded rectangle path. */
export function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/** Deterministic pseudo-random in [0,1) from an integer, for scenery. */
function hash01(n) {
  let x = Math.imul(n ^ 0x9e3779b9, 2654435761);
  x ^= x >>> 13;
  x = Math.imul(x, 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/**
 * The drowned observatory backdrop: abyssal gradient, god-rays through
 * the water, ruined pillars, rising bubbles and a misty floor.
 * `mood` shifts the palette: 'deep' | 'boss' | 'calm'.
 */
export function drawBackground(ctx, t, mood = 'deep') {
  const { width: W, height: H } = VIEW;
  const palettes = {
    deep: ['#04121f', '#07304a', '#0a4a5e'],
    boss: ['#12081f', '#2a1038', '#4a1430'],
    calm: ['#06202b', '#0a4250', '#0f6355'],
  };
  const [top, mid, low] = palettes[mood] || palettes.deep;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, top);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(1, low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // A pale drowned moon, high and far.
  const moon = ctx.createRadialGradient(1050, 105, 8, 1050, 105, 190);
  moon.addColorStop(0, 'rgba(220,245,255,0.85)');
  moon.addColorStop(0.22, 'rgba(160,220,240,0.35)');
  moon.addColorStop(1, 'rgba(120,200,230,0)');
  ctx.fillStyle = moon;
  ctx.fillRect(830, 0, 450, 330);
  ctx.fillStyle = 'rgba(235,250,255,0.9)';
  ctx.beginPath();
  ctx.arc(1050, 105, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,215,230,0.5)';
  ctx.beginPath();
  ctx.arc(1038, 94, 7, 0, Math.PI * 2);
  ctx.arc(1062, 118, 5, 0, Math.PI * 2);
  ctx.fill();

  // God-rays slanting down through the water.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i += 1) {
    const sway = Math.sin(t * 0.24 + i * 1.7) * 26;
    const x = 120 + i * 205 + sway;
    const ray = ctx.createLinearGradient(x, 0, x + 190, H);
    ray.addColorStop(0, 'rgba(140,225,235,0.13)');
    ray.addColorStop(1, 'rgba(140,225,235,0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(x, -10);
    ctx.lineTo(x + 74, -10);
    ctx.lineTo(x + 265, H);
    ctx.lineTo(x + 120, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Ruined pillars and arches in silhouette.
  ctx.fillStyle = 'rgba(3,16,28,0.72)';
  const pillars = [36, 196, 356, 880, 1046, 1196];
  pillars.forEach((x, i) => {
    const w = 54 + hash01(i * 7 + 1) * 30;
    const topY = 150 + hash01(i * 13 + 2) * 190;
    ctx.fillRect(x, topY, w, H - topY);
    ctx.fillRect(x - 9, topY, w + 18, 20);
    ctx.fillRect(x - 9, topY + 44, w + 18, 12);
    if (i % 2 === 0) ctx.fillRect(x - 12, H - 168, w + 24, 22);
  });
  ctx.strokeStyle = 'rgba(3,16,28,0.6)';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.arc(640, 560, 470, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();

  // Distant kelp silhouettes swaying.
  ctx.strokeStyle = 'rgba(6,52,52,0.8)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i += 1) {
    const x = 24 + i * 94 + hash01(i * 31) * 40;
    const h = 130 + hash01(i * 17) * 190;
    const bend = Math.sin(t * 0.8 + i * 2.1) * 17;
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.quadraticCurveTo(x + bend, H - h * 0.6, x + bend * 1.7, H - h);
    ctx.stroke();
  }

  // Rising bubbles and drifting motes.
  for (let i = 0; i < 46; i += 1) {
    const speed = 12 + hash01(i * 3) * 26;
    const x = hash01(i * 101) * W + Math.sin(t * 0.9 + i) * 7;
    const y = H - ((hash01(i * 57) * H + t * speed) % (H + 30));
    const r = 1.4 + hash01(i * 71) * 3.6;
    ctx.strokeStyle = 'rgba(190,240,250,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 60; i += 1) {
    const x = (hash01(i * 211) * W + t * (4 + hash01(i) * 7)) % W;
    const y = hash01(i * 307) * H + Math.sin(t * 0.6 + i * 1.3) * 9;
    ctx.fillStyle = `rgba(170,235,225,${0.1 + hash01(i * 13) * 0.25})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Floor glow and mist where the fighters stand.
  const floor = ctx.createRadialGradient(640, 648, 40, 640, 648, 640);
  floor.addColorStop(0, 'rgba(90,220,205,0.20)');
  floor.addColorStop(1, 'rgba(90,220,205,0)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 470, W, 330);
  ctx.fillStyle = 'rgba(2,12,22,0.55)';
  ctx.beginPath();
  ctx.ellipse(640, 688, 660, 64, 0, 0, Math.PI * 2);
  ctx.fill();

  // Vignette.
  const vig = ctx.createRadialGradient(640, 390, 330, 640, 400, 860);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,10,0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

/** Soft ellipse shadow under a fighter. */
export function drawShadow(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(x, y, w, w * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Glowing eye: bright core, halo, dark pupil slit. */
function eye(ctx, x, y, r, color = '#ffe9a8') {
  const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
  halo.addColorStop(0, color);
  halo.addColorStop(1, 'rgba(255,233,168,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff7dd';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#10202c';
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.34, r * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** A row of sharp teeth along a jaw line. */
function teeth(ctx, x, y, count, size, flip = 1) {
  ctx.fillStyle = '#f4ecd8';
  for (let i = 0; i < count; i += 1) {
    const tx = x + i * size * 1.15;
    ctx.beginPath();
    ctx.moveTo(tx, y);
    ctx.lineTo(tx + size * 0.55, y + size * 1.5 * flip);
    ctx.lineTo(tx + size * 1.1, y);
    ctx.closePath();
    ctx.fill();
  }
}

/** Vertical gradient fill helper for creature bodies. */
function bodyGrad(ctx, y, h, light, dark) {
  const g = ctx.createLinearGradient(0, y - h, 0, y + h * 0.4);
  g.addColorStop(0, light);
  g.addColorStop(1, dark);
  return g;
}

/**
 * Draw a creature by art key. (x, y) is the ground point under it,
 * `s` its height in pixels, `t` the animation clock. The tidecaller
 * is art key 'player'. Enemies face left, toward the player.
 */
export function drawCreature(ctx, art, x, y, s, t, tint = '#7fd4c1') {
  const bob = Math.sin(t * 1.7 + x * 0.01) * s * 0.02;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const u = s / 100; // one design unit
  const painters = { player: paintPlayer, eel: paintEel, brute: paintBrute, wisp: paintWisp,
    crab: paintCrab, jelly: paintJelly, leech: paintLeech, knight: paintKnight,
    harpy: paintHarpy, duelist: paintDuelist, mother: paintMother, crown: paintCrown };
  (painters[art] || paintEel)(ctx, u, t, tint);
  ctx.restore();
}

/** The tidecaller: hooded cloak, coral scarf, brass lantern-staff. */
function paintPlayer(ctx, u, t) {
  const sway = Math.sin(t * 1.7) * 2.2 * u;
  // Cloak: a tall teal bell with a torn, waving hem.
  const cloak = bodyGrad(ctx, 0, 96 * u, '#1b7f8c', '#0a3548');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -96 * u);
  ctx.quadraticCurveTo(24 * u, -88 * u, 27 * u, -52 * u);
  ctx.quadraticCurveTo(31 * u, -20 * u, 34 * u + sway, -2 * u);
  for (let i = 0; i < 5; i += 1) {
    const hx = (34 - i * 15) * u + sway * (1 - i * 0.2);
    ctx.lineTo(hx - 6 * u, (-10 - (i % 2) * 5) * u);
    ctx.lineTo(hx - 13 * u, -2 * u);
  }
  ctx.quadraticCurveTo(-30 * u, -24 * u, -26 * u, -56 * u);
  ctx.quadraticCurveTo(-22 * u, -88 * u, 0, -96 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(127,212,193,0.55)';
  ctx.lineWidth = 1.6 * u;
  ctx.stroke();
  // Gold trim down the front.
  ctx.strokeStyle = 'rgba(255,200,87,0.8)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(3 * u, -70 * u);
  ctx.quadraticCurveTo(7 * u, -40 * u, 5 * u, -12 * u);
  ctx.stroke();
  // Hood and shadowed face with two bright eyes.
  ctx.fillStyle = '#0d4a5e';
  ctx.beginPath();
  ctx.arc(0, -82 * u, 17 * u, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(16 * u, -62 * u, 8 * u, -60 * u);
  ctx.lineTo(-9 * u, -60 * u);
  ctx.quadraticCurveTo(-16 * u, -64 * u, -17 * u, -82 * u);
  ctx.fill();
  ctx.fillStyle = '#04141f';
  ctx.beginPath();
  ctx.ellipse(1 * u, -76 * u, 10.5 * u, 12 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  eye(ctx, -3.4 * u, -78 * u, 1.9 * u, '#aef3e2');
  eye(ctx, 5.6 * u, -78 * u, 1.9 * u, '#aef3e2');
  // Coral scarf streaming behind.
  ctx.fillStyle = '#ff7d6b';
  const wave = Math.sin(t * 2.6) * 4 * u;
  ctx.beginPath();
  ctx.moveTo(-8 * u, -64 * u);
  ctx.quadraticCurveTo(-30 * u, -58 * u + wave, -44 * u, -44 * u + wave);
  ctx.quadraticCurveTo(-30 * u, -44 * u, -14 * u, -50 * u);
  ctx.quadraticCurveTo(-6 * u, -54 * u, -8 * u, -64 * u);
  ctx.fill();
  ctx.fillStyle = '#e85d4c';
  ctx.beginPath();
  ctx.ellipse(2 * u, -62 * u, 11 * u, 5.5 * u, 0.15, 0, Math.PI * 2);
  ctx.fill();
  // Arm reaching to the lantern staff.
  ctx.strokeStyle = '#0d4a5e';
  ctx.lineWidth = 7 * u;
  ctx.beginPath();
  ctx.moveTo(14 * u, -56 * u);
  ctx.quadraticCurveTo(26 * u, -48 * u, 31 * u, -38 * u);
  ctx.stroke();
  // Staff with a glowing brass lantern.
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 3.4 * u;
  ctx.beginPath();
  ctx.moveTo(33 * u, -96 * u);
  ctx.lineTo(30 * u, -2 * u);
  ctx.stroke();
  const flicker = 0.9 + Math.sin(t * 7) * 0.08 + Math.sin(t * 13) * 0.05;
  const glow = ctx.createRadialGradient(33 * u, -84 * u, 2, 33 * u, -84 * u, 44 * u * flicker);
  glow.addColorStop(0, 'rgba(255,214,120,0.75)');
  glow.addColorStop(0.4, 'rgba(255,180,80,0.28)');
  glow.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(33 * u, -84 * u, 44 * u * flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9973f';
  ctx.lineWidth = 2.4 * u;
  rr(ctx, 25 * u, -95 * u, 16 * u, 22 * u, 3 * u);
  ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  rr(ctx, 28 * u, -92 * u, 10 * u, 16 * u, 2 * u);
  ctx.fill();
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath();
  ctx.ellipse(33 * u, -84 * u, 3.2 * u, 5.4 * u * flicker, 0, 0, Math.PI * 2);
  ctx.fill();
  // Sigil cards orbiting the free hand.
  for (let i = 0; i < 3; i += 1) {
    const a = t * 1.4 + (i * Math.PI * 2) / 3;
    const cx = -24 * u + Math.cos(a) * 9 * u;
    const cy = -46 * u + Math.sin(a) * 12 * u;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(a) * 0.5);
    ctx.fillStyle = 'rgba(16,60,80,0.92)';
    rr(ctx, -5 * u, -8 * u, 10 * u, 15 * u, 1.6 * u);
    ctx.fill();
    ctx.strokeStyle = '#ffc857';
    ctx.lineWidth = 1.1 * u;
    ctx.stroke();
    ctx.fillStyle = '#7fd4c1';
    ctx.beginPath();
    ctx.arc(0, -1 * u, 2.4 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Gloom Eel: a serpentine body rearing up, jaws agape. */
function paintEel(ctx, u, t, tint) {
  const sway = Math.sin(t * 2.1) * 4 * u;
  ctx.strokeStyle = bodyGrad(ctx, 0, 90 * u, tint, '#123f3d');
  ctx.lineWidth = 17 * u;
  ctx.beginPath();
  ctx.moveTo(34 * u, -4 * u);
  ctx.quadraticCurveTo(6 * u, -14 * u, 14 * u, -38 * u);
  ctx.quadraticCurveTo(20 * u, -58 * u, 2 * u + sway, -74 * u);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(174,243,226,0.5)';
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.moveTo(30 * u, -10 * u);
  ctx.quadraticCurveTo(8 * u, -18 * u, 15 * u, -40 * u);
  ctx.stroke();
  // Dorsal fin spines.
  ctx.fillStyle = 'rgba(127,212,193,0.65)';
  for (let i = 0; i < 5; i += 1) {
    const fx = (26 - i * 5) * u;
    const fy = (-16 - i * 11) * u;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + 11 * u, fy - 7 * u);
    ctx.lineTo(fx + 3 * u, fy + 4 * u);
    ctx.closePath();
    ctx.fill();
  }
  // Head with open jaw.
  const hx = -4 * u + sway;
  const hy = -78 * u;
  ctx.fillStyle = bodyGrad(ctx, hy, 30 * u, '#57c4b4', '#17504c');
  ctx.beginPath();
  ctx.ellipse(hx, hy, 17 * u, 11 * u, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0a2e33';
  ctx.beginPath();
  ctx.ellipse(hx - 13 * u, hy + 4 * u, 10 * u, 5.4 * u, -0.3, 0, Math.PI * 2);
  ctx.fill();
  teeth(ctx, hx - 21 * u, hy + 1 * u, 4, 2.6 * u, 1);
  teeth(ctx, hx - 20 * u, hy + 9 * u, 4, 2.4 * u, -1);
  eye(ctx, hx + 2 * u, hy - 6 * u, 2.6 * u);
  // Glowing lure.
  ctx.strokeStyle = 'rgba(174,243,226,0.8)';
  ctx.lineWidth = 1.6 * u;
  ctx.beginPath();
  ctx.moveTo(hx + 8 * u, hy - 10 * u);
  ctx.quadraticCurveTo(hx - 4 * u, hy - 24 * u, hx - 16 * u, hy - 18 * u);
  ctx.stroke();
  eye(ctx, hx - 17 * u, hy - 17 * u, 2.4 * u, '#aef3e2');
}

/** Barnacle Brute: a hulking mound of shell and stone. */
function paintBrute(ctx, u, t, tint) {
  const breathe = Math.sin(t * 1.4) * 1.6 * u;
  ctx.fillStyle = bodyGrad(ctx, 0, 88 * u, tint, '#3d3826');
  ctx.beginPath();
  ctx.moveTo(-34 * u, -2 * u);
  ctx.quadraticCurveTo(-40 * u, -52 * u, -18 * u, -74 * u + breathe);
  ctx.quadraticCurveTo(4 * u, -92 * u + breathe, 26 * u, -76 * u);
  ctx.quadraticCurveTo(42 * u, -50 * u, 36 * u, -2 * u);
  ctx.closePath();
  ctx.fill();
  // Barnacle clusters.
  const clusters = [[-22, -58, 9], [8, -78, 11], [24, -48, 8], [-8, -34, 7], [16, -22, 6], [-28, -26, 6]];
  for (const [cx, cy, r] of clusters) {
    ctx.fillStyle = '#cfc4a5';
    ctx.beginPath();
    ctx.arc(cx * u, cy * u, r * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5c5340';
    ctx.beginPath();
    ctx.arc(cx * u, cy * u, r * 0.45 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  // Heavy arms with clawed fists.
  ctx.strokeStyle = '#6d6248';
  ctx.lineWidth = 13 * u;
  ctx.beginPath();
  ctx.moveTo(-30 * u, -52 * u);
  ctx.quadraticCurveTo(-48 * u, -34 * u, -44 * u, -12 * u);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(32 * u, -50 * u);
  ctx.quadraticCurveTo(48 * u, -36 * u, 45 * u, -16 * u);
  ctx.stroke();
  ctx.fillStyle = '#e8dfc8';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(side * (38 + i * 5) * u, -10 * u);
      ctx.lineTo(side * (40 + i * 5) * u, -1 * u);
      ctx.lineTo(side * (44 + i * 5) * u, -10 * u);
      ctx.closePath();
      ctx.fill();
    }
  }
  // One great eye in a rocky brow, and a grinding mouth.
  ctx.fillStyle = '#4a4230';
  ctx.beginPath();
  ctx.ellipse(-6 * u, -66 * u, 15 * u, 9 * u, 0.1, 0, Math.PI * 2);
  ctx.fill();
  eye(ctx, -8 * u, -64 * u, 4.2 * u, '#ffb26d');
  ctx.fillStyle = '#241f14';
  rr(ctx, -22 * u, -46 * u, 30 * u, 8 * u, 3 * u);
  ctx.fill();
  teeth(ctx, -20 * u, -46 * u, 5, 3 * u, 1);
}

/** Lantern Wisp: a caged flame with a mischievous face. */
function paintWisp(ctx, u, t, tint) {
  const hover = Math.sin(t * 2.4) * 5 * u;
  ctx.translate(0, -52 * u + hover);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 58 * u);
  glow.addColorStop(0, 'rgba(255,209,102,0.65)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 58 * u, 0, Math.PI * 2);
  ctx.fill();
  // Flame body.
  const flame = ctx.createLinearGradient(0, -34 * u, 0, 26 * u);
  flame.addColorStop(0, '#fff3cf');
  flame.addColorStop(0.5, tint);
  flame.addColorStop(1, '#ff8c42');
  ctx.fillStyle = flame;
  const lick = Math.sin(t * 6) * 3 * u;
  ctx.beginPath();
  ctx.moveTo(lick, -36 * u);
  ctx.quadraticCurveTo(19 * u, -14 * u, 16 * u, 6 * u);
  ctx.quadraticCurveTo(12 * u, 24 * u, 0, 25 * u);
  ctx.quadraticCurveTo(-14 * u, 23 * u, -16 * u, 4 * u);
  ctx.quadraticCurveTo(-18 * u, -16 * u, lick, -36 * u);
  ctx.fill();
  // Brass cage ribs.
  ctx.strokeStyle = 'rgba(140,95,40,0.9)';
  ctx.lineWidth = 2.4 * u;
  for (const bend of [-15, 0, 15]) {
    ctx.beginPath();
    ctx.moveTo(0, -38 * u);
    ctx.quadraticCurveTo(bend * 1.5 * u, -4 * u, bend * 0.7 * u, 28 * u);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(0, 28 * u, 13 * u, 4 * u, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -41 * u, 5 * u, 0, Math.PI * 2);
  ctx.stroke();
  // Face.
  eye(ctx, -6 * u, -6 * u, 2.6 * u, '#fff');
  eye(ctx, 6 * u, -6 * u, 2.6 * u, '#fff');
  ctx.strokeStyle = '#7a3c14';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.arc(0, 3 * u, 6 * u, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // Little arms.
  ctx.strokeStyle = '#ff9e4d';
  ctx.lineWidth = 4.4 * u;
  ctx.beginPath();
  ctx.moveTo(-15 * u, 4 * u);
  ctx.quadraticCurveTo(-26 * u, 0, -29 * u, -8 * u + Math.sin(t * 3.4) * 3 * u);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(15 * u, 4 * u);
  ctx.quadraticCurveTo(26 * u, 8 * u, 30 * u, 1 * u);
  ctx.stroke();
}

/** Reef Stalker: an armoured crab with one huge claw. */
function paintCrab(ctx, u, t, tint) {
  const scuttle = Math.sin(t * 3.2) * 1.4 * u;
  // Legs.
  ctx.strokeStyle = '#9c4a32';
  ctx.lineWidth = 5.4 * u;
  for (let i = 0; i < 3; i += 1) {
    for (const side of [-1, 1]) {
      const hipX = side * (16 + i * 7) * u;
      ctx.beginPath();
      ctx.moveTo(hipX, -22 * u);
      ctx.quadraticCurveTo(side * (38 + i * 4) * u, (-30 - i * 3) * u, side * (44 + i * 5) * u, -2 * u);
      ctx.stroke();
    }
  }
  // Shell dome with ridges and coral growth.
  ctx.fillStyle = bodyGrad(ctx, -30 * u, 56 * u, tint, '#7c3524');
  ctx.beginPath();
  ctx.ellipse(0, -34 * u + scuttle, 36 * u, 25 * u, 0, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(30 * u, -14 * u, 0, -13 * u);
  ctx.quadraticCurveTo(-30 * u, -14 * u, -36 * u, -34 * u + scuttle);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,180,0.45)';
  ctx.lineWidth = 2 * u;
  for (const off of [-20, -7, 7, 20]) {
    ctx.beginPath();
    ctx.moveTo(off * u, -56 * u + Math.abs(off) * 0.35 * u);
    ctx.quadraticCurveTo(off * 1.25 * u, -34 * u, off * 1.1 * u, -16 * u);
    ctx.stroke();
  }
  ctx.fillStyle = '#ff9e9e';
  for (const [cx, cy] of [[18, -56], [26, -48], [-24, -50]]) {
    ctx.beginPath();
    ctx.arc(cx * u, cy * u, 4.4 * u, 0, Math.PI * 2);
    ctx.arc((cx + 5) * u, (cy - 4) * u, 3.2 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  // Eye stalks.
  ctx.strokeStyle = '#9c4a32';
  ctx.lineWidth = 3.4 * u;
  ctx.beginPath();
  ctx.moveTo(-10 * u, -52 * u);
  ctx.lineTo(-14 * u, -68 * u);
  ctx.moveTo(6 * u, -54 * u);
  ctx.lineTo(4 * u, -70 * u);
  ctx.stroke();
  eye(ctx, -14 * u, -70 * u, 3.4 * u);
  eye(ctx, 4 * u, -72 * u, 3.4 * u);
  // Huge left claw raised, smaller right claw.
  const snap = Math.sin(t * 2.2) * 0.12;
  ctx.save();
  ctx.translate(-36 * u, -38 * u);
  ctx.rotate(-0.5 + snap);
  ctx.fillStyle = bodyGrad(ctx, 0, 40 * u, '#f0916d', '#8c3d26');
  ctx.beginPath();
  ctx.ellipse(0, -14 * u, 13 * u, 19 * u, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4 * u, -28 * u);
  ctx.quadraticCurveTo(-18 * u, -42 * u, -8 * u, -48 * u);
  ctx.quadraticCurveTo(2 * u, -40 * u, 4 * u, -30 * u);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#c65f3f';
  ctx.beginPath();
  ctx.ellipse(40 * u, -30 * u, 9 * u, 13 * u, -0.4, 0, Math.PI * 2);
  ctx.fill();
}

/** Choir Jelly: a singing bell with ribbon tentacles. */
function paintJelly(ctx, u, t, tint) {
  const pulse = 1 + Math.sin(t * 2.6) * 0.05;
  ctx.translate(0, -58 * u + Math.sin(t * 1.9) * 4 * u);
  ctx.scale(pulse, 2 - pulse > 1.06 ? 1 : 1 / pulse);
  // Tentacles first, behind the bell.
  for (let i = 0; i < 7; i += 1) {
    const x = (-24 + i * 8) * u;
    const wave = Math.sin(t * 2.8 + i * 1.1) * 6 * u;
    ctx.strokeStyle = `rgba(195,155,211,${0.55 + (i % 3) * 0.15})`;
    ctx.lineWidth = (i % 2 ? 3 : 5) * u;
    ctx.beginPath();
    ctx.moveTo(x, 8 * u);
    ctx.quadraticCurveTo(x + wave, 30 * u, x - wave * 0.7, 52 * u);
    ctx.stroke();
  }
  // Translucent bell.
  const bell = ctx.createLinearGradient(0, -34 * u, 0, 14 * u);
  bell.addColorStop(0, 'rgba(232,205,245,0.95)');
  bell.addColorStop(0.6, tint);
  bell.addColorStop(1, 'rgba(140,90,180,0.85)');
  ctx.fillStyle = bell;
  ctx.beginPath();
  ctx.moveTo(-30 * u, 10 * u);
  ctx.quadraticCurveTo(-32 * u, -26 * u, 0, -34 * u);
  ctx.quadraticCurveTo(32 * u, -26 * u, 30 * u, 10 * u);
  for (let i = 0; i < 6; i += 1) {
    ctx.quadraticCurveTo((25 - i * 10) * u, 17 * u, (20 - i * 10) * u, 10 * u);
  }
  ctx.closePath();
  ctx.fill();
  // Inner glow organs.
  ctx.fillStyle = 'rgba(255,240,255,0.75)';
  for (const [cx, cy, r] of [[-13, -14, 6], [10, -19, 7], [0, -6, 5]]) {
    ctx.beginPath();
    ctx.ellipse(cx * u, cy * u, r * u, r * 0.7 * u, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Serene singing face.
  ctx.strokeStyle = '#4a2a63';
  ctx.lineWidth = 2.2 * u;
  ctx.beginPath();
  ctx.arc(-9 * u, -8 * u, 4.4 * u, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(9 * u, -8 * u, 4.4 * u, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  ctx.fillStyle = '#4a2a63';
  ctx.beginPath();
  ctx.ellipse(0, 2 * u, 3.4 * u, 4.6 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  // Musical motes.
  ctx.fillStyle = 'rgba(232,205,245,0.85)';
  ctx.font = `bold ${11 * u}px Georgia, serif`;
  ctx.fillText('♪', -40 * u, -22 * u + Math.sin(t * 2 + 1) * 4 * u);
  ctx.fillText('♫', 32 * u, -30 * u + Math.cos(t * 1.7) * 4 * u);
}

/** Pearl Leech: a pale slug with a ringed maw and a pearl hoard. */
function paintLeech(ctx, u, t, tint) {
  const crawl = Math.sin(t * 2.8) * 2 * u;
  ctx.fillStyle = bodyGrad(ctx, -20 * u, 60 * u, tint, '#9c7d94');
  ctx.beginPath();
  ctx.moveTo(42 * u, -3 * u);
  ctx.quadraticCurveTo(40 * u, -30 * u, 12 * u, -40 * u + crawl);
  ctx.quadraticCurveTo(-22 * u, -50 * u + crawl, -36 * u, -30 * u);
  ctx.quadraticCurveTo(-44 * u, -14 * u, -34 * u, -3 * u);
  ctx.closePath();
  ctx.fill();
  // Segment rings.
  ctx.strokeStyle = 'rgba(120,85,110,0.55)';
  ctx.lineWidth = 2.4 * u;
  for (let i = 0; i < 5; i += 1) {
    const x = (-16 + i * 13) * u;
    ctx.beginPath();
    ctx.moveTo(x, (-44 + i * 2) * u);
    ctx.quadraticCurveTo((x / u + 5) * u, -24 * u, x, -5 * u);
    ctx.stroke();
  }
  // Pearls embedded along the back.
  for (const [cx, cy, r] of [[-6, -46, 6], [12, -42, 7.5], [28, -32, 5.4]]) {
    const pearl = ctx.createRadialGradient((cx - 2) * u, (cy - 2) * u, 1, cx * u, cy * u, r * u);
    pearl.addColorStop(0, '#ffffff');
    pearl.addColorStop(0.6, '#f6e3ee');
    pearl.addColorStop(1, '#c9a3bd');
    ctx.fillStyle = pearl;
    ctx.beginPath();
    ctx.arc(cx * u, cy * u, r * u, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ringed circular maw at the front.
  ctx.fillStyle = '#5e3350';
  ctx.beginPath();
  ctx.ellipse(-36 * u, -24 * u, 11 * u, 13 * u, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#33182b';
  ctx.beginPath();
  ctx.ellipse(-37 * u, -24 * u, 6.4 * u, 8 * u, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4ecd8';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const tx = -37 * u + Math.cos(a) * 5.6 * u;
    const ty = -24 * u + Math.sin(a) * 7.2 * u;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx - Math.cos(a) * 3.4 * u, ty - Math.sin(a) * 3.4 * u);
    ctx.lineTo(tx + 2.2 * u, ty + 2.2 * u);
    ctx.closePath();
    ctx.fill();
  }
  eye(ctx, -22 * u, -44 * u, 2.4 * u, '#ffd6ec');
}

/** Sunken Knight: rusted plate, seaweed plume, barnacled shield. */
function paintKnight(ctx, u, t, tint) {
  const sway = Math.sin(t * 1.5) * 1.6 * u;
  // Legs and sabatons.
  ctx.fillStyle = '#4c5a6e';
  rr(ctx, -16 * u, -34 * u, 11 * u, 32 * u, 4 * u);
  ctx.fill();
  rr(ctx, 7 * u, -34 * u, 11 * u, 32 * u, 4 * u);
  ctx.fill();
  ctx.fillStyle = '#39465a';
  rr(ctx, -20 * u, -6 * u, 17 * u, 6 * u, 3 * u);
  ctx.fill();
  rr(ctx, 5 * u, -6 * u, 17 * u, 6 * u, 3 * u);
  ctx.fill();
  // Cuirass with a glowing sigil.
  ctx.fillStyle = bodyGrad(ctx, -40 * u, 62 * u, tint, '#46536a');
  ctx.beginPath();
  ctx.moveTo(-21 * u, -78 * u);
  ctx.quadraticCurveTo(0, -86 * u, 21 * u, -78 * u);
  ctx.quadraticCurveTo(19 * u, -46 * u, 13 * u, -32 * u);
  ctx.lineTo(-13 * u, -32 * u);
  ctx.quadraticCurveTo(-19 * u, -46 * u, -21 * u, -78 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,235,250,0.5)';
  ctx.lineWidth = 1.8 * u;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(127,212,193,0.9)';
  ctx.lineWidth = 2.2 * u;
  ctx.beginPath();
  ctx.arc(0, -58 * u, 7 * u, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -65 * u);
  ctx.lineTo(0, -51 * u);
  ctx.moveTo(-7 * u, -58 * u);
  ctx.lineTo(7 * u, -58 * u);
  ctx.stroke();
  // Pauldrons.
  ctx.fillStyle = '#66788f';
  ctx.beginPath();
  ctx.ellipse(-23 * u, -76 * u, 11 * u, 9 * u, 0.4, 0, Math.PI * 2);
  ctx.ellipse(23 * u, -76 * u, 11 * u, 9 * u, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // Sword arm raised toward the player.
  ctx.strokeStyle = '#54657c';
  ctx.lineWidth = 8 * u;
  ctx.beginPath();
  ctx.moveTo(-24 * u, -72 * u);
  ctx.quadraticCurveTo(-38 * u, -62 * u, -42 * u, -48 * u + sway);
  ctx.stroke();
  ctx.save();
  ctx.translate(-42 * u, -48 * u + sway);
  ctx.rotate(0.7);
  const blade = ctx.createLinearGradient(0, 0, 0, -46 * u);
  blade.addColorStop(0, '#9fb7c9');
  blade.addColorStop(1, '#e8f4fc');
  ctx.fillStyle = blade;
  ctx.beginPath();
  ctx.moveTo(-3 * u, 0);
  ctx.lineTo(0, -48 * u);
  ctx.lineTo(3 * u, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c9973f';
  rr(ctx, -8 * u, -2 * u, 16 * u, 4 * u, 2 * u);
  ctx.fill();
  ctx.restore();
  // Barnacled kite shield.
  ctx.fillStyle = bodyGrad(ctx, -40 * u, 50 * u, '#71859e', '#3c4a5f');
  ctx.beginPath();
  ctx.moveTo(24 * u, -72 * u);
  ctx.lineTo(46 * u, -66 * u);
  ctx.quadraticCurveTo(46 * u, -36 * u, 34 * u, -20 * u);
  ctx.quadraticCurveTo(23 * u, -38 * u, 24 * u, -72 * u);
  ctx.fill();
  ctx.strokeStyle = '#c9973f';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.fillStyle = '#cfc4a5';
  for (const [cx, cy, r] of [[32, -58, 4], [40, -44, 3.2], [30, -38, 2.8]]) {
    ctx.beginPath();
    ctx.arc(cx * u, cy * u, r * u, 0, Math.PI * 2);
    ctx.fill();
  }
  // Helm with seaweed plume and visor glow.
  ctx.fillStyle = bodyGrad(ctx, -80 * u, 34 * u, '#8fa3ba', '#4c5a6e');
  ctx.beginPath();
  ctx.moveTo(-13 * u, -78 * u);
  ctx.quadraticCurveTo(-14 * u, -102 * u, 0, -104 * u);
  ctx.quadraticCurveTo(14 * u, -102 * u, 13 * u, -78 * u);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2e8b6e';
  ctx.lineWidth = 4.4 * u;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo((2 + i * 3) * u, -103 * u);
    ctx.quadraticCurveTo((16 + i * 5) * u, -98 * u + sway, (20 + i * 6) * u, -84 * u + sway * 1.6);
    ctx.stroke();
  }
  ctx.fillStyle = '#0a1622';
  rr(ctx, -11 * u, -92 * u, 22 * u, 6 * u, 3 * u);
  ctx.fill();
  eye(ctx, -5 * u, -89 * u, 1.9 * u, '#8be9ff');
  eye(ctx, 4 * u, -89 * u, 1.9 * u, '#8be9ff');
}

/** Storm Harpy: broad wings, hooked beak, lightning-kissed feathers. */
function paintHarpy(ctx, u, t, tint) {
  const flap = Math.sin(t * 3.4) * 9 * u;
  ctx.translate(0, -46 * u + Math.sin(t * 2.2) * 4 * u);
  // Wings.
  for (const side of [-1, 1]) {
    const wing = ctx.createLinearGradient(0, 0, side * 52 * u, -30 * u);
    wing.addColorStop(0, '#3d6ea5');
    wing.addColorStop(1, tint);
    ctx.fillStyle = wing;
    ctx.beginPath();
    ctx.moveTo(side * 6 * u, -8 * u);
    ctx.quadraticCurveTo(side * 34 * u, (-34 - flap / u) * u, side * 54 * u, (-26 - flap / u) * u);
    for (let i = 0; i < 4; i += 1) {
      ctx.quadraticCurveTo(side * (46 - i * 10) * u, (-8 + i * 3) * u, side * (38 - i * 10) * u, (2 + i * 2) * u);
    }
    ctx.quadraticCurveTo(side * 14 * u, 8 * u, side * 6 * u, -8 * u);
    ctx.fill();
  }
  // Body and tail feathers.
  ctx.fillStyle = bodyGrad(ctx, 0, 52 * u, '#a8cdea', '#4a7396');
  ctx.beginPath();
  ctx.ellipse(0, 2 * u, 15 * u, 22 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d6ea5';
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 6 * u, 20 * u);
    ctx.lineTo((i * 11) * u, 44 * u);
    ctx.lineTo((i * 6 + 5) * u, 20 * u);
    ctx.closePath();
    ctx.fill();
  }
  // Head, crest and hooked beak.
  ctx.fillStyle = '#cfe6f7';
  ctx.beginPath();
  ctx.arc(-3 * u, -26 * u, 12 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6fb7ff';
  ctx.lineWidth = 3.6 * u;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo((2 + i * 3) * u, -36 * u);
    ctx.quadraticCurveTo((12 + i * 4) * u, -44 * u, (17 + i * 4) * u, -36 * u);
    ctx.stroke();
  }
  ctx.fillStyle = '#f2a541';
  ctx.beginPath();
  ctx.moveTo(-13 * u, -28 * u);
  ctx.quadraticCurveTo(-26 * u, -25 * u, -24 * u, -16 * u);
  ctx.quadraticCurveTo(-18 * u, -20 * u, -12 * u, -20 * u);
  ctx.closePath();
  ctx.fill();
  eye(ctx, -8 * u, -29 * u, 2.7 * u, '#ffe9a8');
  // Talons.
  ctx.strokeStyle = '#f2a541';
  ctx.lineWidth = 3.2 * u;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 7 * u, 22 * u);
    ctx.lineTo(side * 9 * u, 34 * u);
    ctx.stroke();
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(side * 9 * u, 34 * u);
      ctx.quadraticCurveTo((side * 9 + i * 5) * u, 38 * u, (side * 9 + i * 6) * u, 42 * u);
      ctx.stroke();
    }
  }
  // Crackling storm sparks.
  ctx.strokeStyle = 'rgba(255,240,170,0.9)';
  ctx.lineWidth = 1.8 * u;
  for (let i = 0; i < 3; i += 1) {
    const sx = (-34 + i * 30 + Math.sin(t * 5 + i * 2) * 6) * u;
    const sy = (-38 + (i % 2) * 16) * u;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 4 * u, sy + 7 * u);
    ctx.lineTo(sx, sy + 8 * u);
    ctx.lineTo(sx + 5 * u, sy + 15 * u);
    ctx.stroke();
  }
}

/** Abyssal Duelist: masked fencer in a tattered cape. */
function paintDuelist(ctx, u, t, tint) {
  const sway = Math.sin(t * 1.8) * 2.4 * u;
  // Tattered cape.
  ctx.fillStyle = '#123a44';
  ctx.beginPath();
  ctx.moveTo(6 * u, -88 * u);
  ctx.quadraticCurveTo(34 * u, -70 * u, 38 * u + sway, -30 * u);
  ctx.lineTo(30 * u, -36 * u);
  ctx.lineTo(34 * u, -8 * u);
  ctx.lineTo(22 * u, -18 * u);
  ctx.lineTo(20 * u, -2 * u);
  ctx.quadraticCurveTo(10 * u, -40 * u, 2 * u, -70 * u);
  ctx.closePath();
  ctx.fill();
  // Slender legs in a fencer's stance.
  ctx.strokeStyle = '#1d2f3a';
  ctx.lineWidth = 8 * u;
  ctx.beginPath();
  ctx.moveTo(-2 * u, -44 * u);
  ctx.quadraticCurveTo(-18 * u, -26 * u, -26 * u, -3 * u);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(4 * u, -44 * u);
  ctx.quadraticCurveTo(16 * u, -28 * u, 24 * u, -4 * u);
  ctx.stroke();
  // Torso: dark coat with teal sash.
  ctx.fillStyle = bodyGrad(ctx, -46 * u, 58 * u, '#24586a', '#10262f');
  ctx.beginPath();
  ctx.moveTo(-14 * u, -86 * u);
  ctx.quadraticCurveTo(2 * u, -92 * u, 15 * u, -84 * u);
  ctx.quadraticCurveTo(13 * u, -54 * u, 9 * u, -40 * u);
  ctx.lineTo(-9 * u, -40 * u);
  ctx.quadraticCurveTo(-14 * u, -60 * u, -14 * u, -86 * u);
  ctx.fill();
  ctx.strokeStyle = tint;
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.moveTo(-12 * u, -74 * u);
  ctx.lineTo(11 * u, -50 * u);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,200,87,0.85)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(-13 * u, -84 * u);
  ctx.quadraticCurveTo(0, -78 * u, 14 * u, -82 * u);
  ctx.stroke();
  // Rapier arm extended toward the player.
  ctx.strokeStyle = '#24586a';
  ctx.lineWidth = 7 * u;
  ctx.beginPath();
  ctx.moveTo(-12 * u, -78 * u);
  ctx.quadraticCurveTo(-28 * u, -72 * u, -38 * u, -64 * u + sway * 0.4);
  ctx.stroke();
  ctx.strokeStyle = '#e8f4fc';
  ctx.lineWidth = 2.6 * u;
  ctx.beginPath();
  ctx.moveTo(-38 * u, -64 * u + sway * 0.4);
  ctx.lineTo(-72 * u, -58 * u + sway * 0.4);
  ctx.stroke();
  ctx.strokeStyle = '#c9973f';
  ctx.lineWidth = 2.2 * u;
  ctx.beginPath();
  ctx.arc(-39 * u, -63 * u + sway * 0.4, 5.4 * u, 0, Math.PI * 2);
  ctx.stroke();
  // Off arm swept back.
  ctx.strokeStyle = '#1d4553';
  ctx.lineWidth = 6.4 * u;
  ctx.beginPath();
  ctx.moveTo(13 * u, -76 * u);
  ctx.quadraticCurveTo(28 * u, -66 * u, 34 * u, -50 * u + sway);
  ctx.stroke();
  // Porcelain mask with a painted grin.
  ctx.fillStyle = '#eef3ee';
  ctx.beginPath();
  ctx.ellipse(-2 * u, -96 * u, 11 * u, 14 * u, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#10262f';
  ctx.beginPath();
  ctx.ellipse(-6 * u, -99 * u, 2.6 * u, 3.6 * u, 0.2, 0, Math.PI * 2);
  ctx.ellipse(3 * u, -99 * u, 2.6 * u, 3.6 * u, -0.2, 0, Math.PI * 2);
  ctx.fill();
  eye(ctx, -6 * u, -99 * u, 1.3 * u, '#7ffce8');
  eye(ctx, 3 * u, -99 * u, 1.3 * u, '#7ffce8');
  ctx.strokeStyle = '#b23a48';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.arc(-2 * u, -90 * u, 6 * u, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();
  // Fin-like crest.
  ctx.fillStyle = 'rgba(78,205,196,0.8)';
  ctx.beginPath();
  ctx.moveTo(4 * u, -108 * u);
  ctx.quadraticCurveTo(18 * u, -112 * u, 22 * u, -98 * u);
  ctx.quadraticCurveTo(12 * u, -100 * u, 6 * u, -98 * u);
  ctx.closePath();
  ctx.fill();
}

/** Mother Barnacle: a vast living reef with many watching eyes. */
function paintMother(ctx, u, t, tint) {
  const breathe = Math.sin(t * 1.1) * 2 * u;
  // Tentacle arms curling from the base.
  ctx.strokeStyle = '#5f7050';
  ctx.lineWidth = 9 * u;
  for (const side of [-1, 1]) {
    const wave = Math.sin(t * 1.9 + side) * 5 * u;
    ctx.beginPath();
    ctx.moveTo(side * 30 * u, -18 * u);
    ctx.quadraticCurveTo(side * 52 * u, -26 * u + wave, side * 50 * u, -48 * u + wave);
    ctx.stroke();
    ctx.lineWidth = 6 * u;
    ctx.beginPath();
    ctx.moveTo(side * 24 * u, -8 * u);
    ctx.quadraticCurveTo(side * 46 * u, -8 * u, side * 54 * u, -20 * u - wave);
    ctx.stroke();
    ctx.lineWidth = 9 * u;
  }
  // The great mound.
  ctx.fillStyle = bodyGrad(ctx, 0, 96 * u, tint, '#3f4c33');
  ctx.beginPath();
  ctx.moveTo(-44 * u, -2 * u);
  ctx.quadraticCurveTo(-48 * u, -58 * u, -20 * u, -84 * u + breathe);
  ctx.quadraticCurveTo(6 * u, -102 * u + breathe, 30 * u, -82 * u);
  ctx.quadraticCurveTo(48 * u, -54 * u, 44 * u, -2 * u);
  ctx.closePath();
  ctx.fill();
  // Barnacle shells of many sizes, each with a dark mouth.
  const shells = [[-28, -66, 13], [4, -88, 15], [30, -62, 11], [-12, -44, 10], [18, -34, 9],
    [-34, -30, 8], [36, -26, 7], [-2, -64, 8], [12, -52, 6]];
  for (const [cx, cy, r] of shells) {
    ctx.fillStyle = '#d8cdb0';
    ctx.beginPath();
    ctx.arc(cx * u, cy * u, r * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,80,55,0.7)';
    ctx.lineWidth = 1.6 * u;
    ctx.beginPath();
    ctx.arc(cx * u, cy * u, r * 0.72 * u, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#33301f';
    ctx.beginPath();
    ctx.arc(cx * u, cy * u, r * 0.4 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  // Eyes peering from the largest shells.
  eye(ctx, -28 * u, -66 * u, 3.6 * u, '#ffe9a8');
  eye(ctx, 4 * u, -88 * u, 4.2 * u, '#ffe9a8');
  eye(ctx, 30 * u, -62 * u, 3.2 * u, '#ffe9a8');
  eye(ctx, -12 * u, -44 * u, 2.8 * u, '#c8ffb0');
  // Kelp hair and coral sprigs.
  ctx.strokeStyle = '#2e8b6e';
  ctx.lineWidth = 4.6 * u;
  for (let i = 0; i < 5; i += 1) {
    const x = (-24 + i * 13) * u;
    const wave = Math.sin(t * 2 + i * 1.4) * 5 * u;
    ctx.beginPath();
    ctx.moveTo(x, -88 * u + Math.abs(i - 2) * 5 * u);
    ctx.quadraticCurveTo(x + wave, -104 * u, x + wave * 1.6, -114 * u);
    ctx.stroke();
  }
  ctx.fillStyle = '#ff9e9e';
  for (const [cx, cy] of [[-40, -48], [42, -44], [-18, -80]]) {
    ctx.beginPath();
    ctx.arc(cx * u, cy * u, 4.6 * u, 0, Math.PI * 2);
    ctx.arc((cx + 6) * u, (cy - 5) * u, 3.4 * u, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Vesskar, the Drowned Crown: a leviathan wearing a sunken crown. */
function paintCrown(ctx, u, t, tint) {
  const sway = Math.sin(t * 1.3) * 3 * u;
  // Coiled serpent body rising from the deep.
  ctx.strokeStyle = bodyGrad(ctx, 0, 110 * u, '#2a7d8c', '#0d2f42');
  ctx.lineWidth = 30 * u;
  ctx.beginPath();
  ctx.moveTo(52 * u, -4 * u);
  ctx.quadraticCurveTo(10 * u, -10 * u, 22 * u, -44 * u);
  ctx.quadraticCurveTo(30 * u, -72 * u, 8 * u + sway, -96 * u);
  ctx.stroke();
  // Belly scales.
  ctx.strokeStyle = 'rgba(255,220,160,0.55)';
  ctx.lineWidth = 3 * u;
  for (let i = 0; i < 6; i += 1) {
    const y = (-18 - i * 13) * u;
    const x = (26 - i * 2.4) * u + sway * (i / 6);
    ctx.beginPath();
    ctx.arc(x, y, 11 * u, Math.PI * 0.7, Math.PI * 1.5);
    ctx.stroke();
  }
  // Fin frills along the neck.
  ctx.fillStyle = 'rgba(255,157,107,0.75)';
  for (let i = 0; i < 5; i += 1) {
    const fx = (34 - i * 4) * u + sway * (i / 5);
    const fy = (-30 - i * 15) * u;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.quadraticCurveTo(fx + 22 * u, fy - 8 * u, fx + 26 * u, fy + 8 * u);
    ctx.quadraticCurveTo(fx + 12 * u, fy + 8 * u, fx, fy + 10 * u);
    ctx.closePath();
    ctx.fill();
  }
  // Great head, jaws parted.
  const hx = -8 * u + sway;
  const hy = -104 * u;
  ctx.fillStyle = bodyGrad(ctx, hy, 44 * u, '#35919f', '#123c50');
  ctx.beginPath();
  ctx.ellipse(hx, hy, 30 * u, 19 * u, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a6b7a';
  ctx.beginPath();
  ctx.ellipse(hx - 8 * u, hy + 16 * u, 24 * u, 9 * u, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#571f2e';
  ctx.beginPath();
  ctx.ellipse(hx - 16 * u, hy + 8 * u, 20 * u, 8 * u, -0.1, 0, Math.PI * 2);
  ctx.fill();
  teeth(ctx, hx - 34 * u, hy + 3 * u, 6, 4 * u, 1);
  teeth(ctx, hx - 30 * u, hy + 15 * u, 5, 3.6 * u, -1);
  // Horns sweeping back.
  ctx.strokeStyle = '#e8dfc8';
  ctx.lineWidth = 5.4 * u;
  ctx.beginPath();
  ctx.moveTo(hx + 16 * u, hy - 14 * u);
  ctx.quadraticCurveTo(hx + 40 * u, hy - 26 * u, hx + 52 * u, hy - 12 * u);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(hx + 8 * u, hy - 18 * u);
  ctx.quadraticCurveTo(hx + 28 * u, hy - 36 * u, hx + 44 * u, hy - 30 * u);
  ctx.stroke();
  // Burning eyes under a heavy brow.
  ctx.fillStyle = '#0d2f42';
  ctx.beginPath();
  ctx.ellipse(hx - 6 * u, hy - 12 * u, 14 * u, 6 * u, -0.25, 0, Math.PI * 2);
  ctx.fill();
  eye(ctx, hx - 10 * u, hy - 8 * u, 3.8 * u, '#ffb26d');
  eye(ctx, hx + 8 * u, hy - 10 * u, 3.2 * u, '#ffb26d');
  // The drowned crown itself, tilted and glowing.
  ctx.save();
  ctx.translate(hx + 2 * u, hy - 30 * u);
  ctx.rotate(-0.16 + Math.sin(t * 1.3) * 0.03);
  const crownGlow = ctx.createRadialGradient(0, -8 * u, 2, 0, -8 * u, 46 * u);
  crownGlow.addColorStop(0, 'rgba(255,200,87,0.55)');
  crownGlow.addColorStop(1, 'rgba(255,200,87,0)');
  ctx.fillStyle = crownGlow;
  ctx.beginPath();
  ctx.arc(0, -8 * u, 46 * u, 0, Math.PI * 2);
  ctx.fill();
  const gold = ctx.createLinearGradient(0, -26 * u, 0, 6 * u);
  gold.addColorStop(0, '#ffe29a');
  gold.addColorStop(0.55, tint);
  gold.addColorStop(1, '#b97e26');
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(-24 * u, 4 * u);
  ctx.lineTo(-26 * u, -20 * u);
  ctx.lineTo(-13 * u, -8 * u);
  ctx.lineTo(-6 * u, -27 * u);
  ctx.lineTo(2 * u, -10 * u);
  ctx.lineTo(11 * u, -29 * u);
  ctx.lineTo(17 * u, -9 * u);
  ctx.lineTo(26 * u, -21 * u);
  ctx.lineTo(24 * u, 4 * u);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a5c14';
  ctx.lineWidth = 1.8 * u;
  ctx.stroke();
  for (const [cx, color] of [[-15, '#ff6d8a'], [0, '#6ff2d8'], [15, '#6fb7ff']]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx * u, -3 * u, 3.6 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Whiskers drifting.
  ctx.strokeStyle = 'rgba(220,245,250,0.75)';
  ctx.lineWidth = 2.2 * u;
  for (const side of [0, 1]) {
    const wave = Math.sin(t * 2 + side * 2) * 5 * u;
    ctx.beginPath();
    ctx.moveTo(hx - 30 * u, (hy + 2 + side * 8) * 1);
    ctx.quadraticCurveTo(hx - 52 * u, hy + side * 12 * u + wave, hx - 66 * u, hy - 4 * u + side * 16 * u + wave);
    ctx.stroke();
  }
}

/**
 * Small vector icons used across the UI: intents, rooms, relics,
 * potions and statuses. Drawn centred on (x, y) at size `s`.
 */
export function drawIcon(ctx, kind, x, y, s, color = '#e8f4fc') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 24, s / 24);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const path = (points, close = false) => {
    ctx.beginPath();
    points.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    if (close) ctx.closePath();
  };
  switch (kind) {
    case 'sword':
      path([[-8, 8], [6, -6]]); ctx.stroke();
      path([[6, -10], [10, -10], [10, -6], [4, -4]], true); ctx.fill();
      path([[-10, 4], [-4, 10]]); ctx.stroke();
      path([[-8, 8], [-10, 10]]); ctx.stroke();
      break;
    case 'shield':
      path([[0, -11], [9, -7], [9, 2], [0, 11], [-9, 2], [-9, -7]], true);
      ctx.globalAlpha = 0.28; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      path([[0, -11], [0, 11]]); ctx.stroke();
      break;
    case 'skull':
      ctx.beginPath(); ctx.arc(0, -3, 8, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
      path([[-8, -3], [-8, 5], [-4, 5], [-4, 9], [4, 9], [4, 5], [8, 5], [8, -3]]); ctx.stroke();
      ctx.beginPath(); ctx.arc(-3.4, -3, 2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(3.4, -3, 2, 0, Math.PI * 2); ctx.fill();
      break;
    case 'flame':
      path([[0, -12], [6, -3], [8, 3], [4, 10], [-4, 10], [-8, 3], [-5, -5], [-1, -1]], true);
      ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      break;
    case 'coin':
      ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.font = 'bold 10px Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('◈', 0, 0.5);
      break;
    case 'chest':
      rr(ctx, -10, -4, 20, 12, 2); ctx.stroke();
      path([[-10, -4], [-8, -10], [8, -10], [10, -4]]); ctx.stroke();
      rr(ctx, -2.4, -6, 4.8, 7, 1.4); ctx.fill();
      break;
    case 'crown':
      path([[-11, 8], [-12, -6], [-5, 1], [0, -10], [5, 1], [12, -6], [11, 8]], true);
      ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      break;
    case 'question':
      ctx.font = 'bold 21px Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 1);
      break;
    case 'heart':
      path([[0, 10], [-10, 0], [-10, -6], [-5, -10], [0, -5], [5, -10], [10, -6], [10, 0]], true);
      ctx.globalAlpha = 0.4; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      break;
    case 'bolt':
      path([[3, -12], [-6, 2], [-1, 2], [-3, 12], [7, -3], [1, -3]], true); ctx.fill();
      break;
    case 'eye':
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 6.4, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'up':
      path([[0, 10], [0, -6]]); ctx.stroke();
      path([[-6, -1], [0, -9], [6, -1]]); ctx.stroke();
      break;
    case 'lantern':
      rr(ctx, -6, -8, 12, 16, 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -11, 3.4, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 3, 5, 0, 0, Math.PI * 2); ctx.fill();
      break;
    case 'pearl':
      ctx.beginPath(); ctx.arc(0, 1, 8, 0, Math.PI * 2);
      ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(-2.6, -2, 2.2, 0, Math.PI * 2); ctx.fill();
      break;
    case 'shell':
      ctx.beginPath(); ctx.arc(0, 4, 10, Math.PI, Math.PI * 2); ctx.stroke();
      for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) {
        path([[0, 6], [Math.sin(a) * 10, 4 - Math.cos(a) * 10]]); ctx.stroke();
      }
      path([[-7, 8], [7, 8]]); ctx.stroke();
      break;
    case 'hook':
      ctx.beginPath(); ctx.arc(2, 2, 7, Math.PI * 0.4, Math.PI * 1.75); ctx.stroke();
      path([[2, -5], [2, -11]]); ctx.stroke();
      path([[8.6, -1], [11, -5]]); ctx.stroke();
      break;
    case 'lens':
      ctx.beginPath(); ctx.arc(-2, -2, 7.4, 0, Math.PI * 2); ctx.stroke();
      path([[3.4, 3.4], [10, 10]]); ctx.stroke();
      ctx.beginPath(); ctx.arc(-4.4, -4.4, 2, 0, Math.PI * 2); ctx.fill();
      break;
    case 'kelp':
      for (const off of [-6, 0, 6]) {
        ctx.beginPath();
        ctx.moveTo(off, 11);
        ctx.quadraticCurveTo(off + 5, 0, off - 2, -11);
        ctx.stroke();
      }
      break;
    case 'moon':
      ctx.beginPath(); ctx.arc(2, 0, 10, Math.PI * 0.42, Math.PI * 1.58); ctx.stroke();
      ctx.beginPath(); ctx.arc(6.4, 0, 8.4, Math.PI * 0.5, Math.PI * 1.5, true); ctx.stroke();
      break;
    case 'venom':
      path([[0, -11], [7, 2], [4, 9], [-4, 9], [-7, 2]], true);
      ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(-2, 3, 1.7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(2.6, 5.4, 1.3, 0, Math.PI * 2); ctx.fill();
      break;
    case 'anchor':
      ctx.beginPath(); ctx.arc(0, -8, 3.2, 0, Math.PI * 2); ctx.stroke();
      path([[0, -5], [0, 10]]); ctx.stroke();
      path([[-7, -1], [7, -1]]); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 1, 9, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      path([[-9, 4], [-11, -1]]); ctx.stroke();
      path([[9, 4], [11, -1]]); ctx.stroke();
      break;
    case 'barnacles':
      for (const [cx, cy, r] of [[-5, 3, 6], [5, 5, 5], [0, -5, 6.4]]) {
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.4, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'star':
      path([[0, -11], [3, -3.4], [11, -3.4], [4.6, 1.6], [7, 10], [0, 5], [-7, 10], [-4.6, 1.6], [-11, -3.4], [-3, -3.4]], true);
      ctx.globalAlpha = 0.4; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      break;
    case 'wave':
      for (const row of [-5, 3]) {
        ctx.beginPath();
        ctx.moveTo(-11, row);
        ctx.quadraticCurveTo(-5.5, row - 6, 0, row);
        ctx.quadraticCurveTo(5.5, row + 6, 11, row);
        ctx.stroke();
      }
      break;
    case 'deck':
      rr(ctx, -9, -11, 13, 19, 2); ctx.stroke();
      rr(ctx, -4, -8, 13, 19, 2);
      ctx.globalAlpha = 0.3; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      break;
    default:
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// Card pictures: each art key gets a palette and a big emblem drawn
// over layered waves, so every card reads at a glance in the hand.
const CARD_ART = {
  slash: ['#0e5a6e', '#37c8d9', 'sword'], shell: ['#14532d', '#7fd4c1', 'shell'],
  current: ['#0b3d66', '#6fb7ff', 'wave'], breath: ['#134e4a', '#aef3e2', 'wave'],
  coral: ['#7c2d3e', '#ff9e9e', 'kelp'], harpoon: ['#5b3a1e', '#ffc857', 'sword'],
  reef: ['#1d4a3a', '#a3d9b1', 'shield'], ebb: ['#0e4a5e', '#7fd4c1', 'moon'],
  needle: ['#3d5a1e', '#b8e986', 'venom'], salt: ['#475569', '#e8f4fc', 'shield'],
  undertow: ['#1e3a5f', '#6fb7ff', 'anchor'], flare: ['#7c4a12', '#ffd166', 'lantern'],
  kelp: ['#14532d', '#7fd4c1', 'kelp'], foam: ['#155e75', '#aef3e2', 'wave'],
  trident: ['#134e6e', '#8be9ff', 'sword'], maelstrom: ['#123a6e', '#6fb7ff', 'wave'],
  armor: ['#334155', '#9fb7c9', 'shield'], wind: ['#155e63', '#aef3e2', 'wave'],
  blood: ['#6e1423', '#ff6d8a', 'heart'], venom: ['#365314', '#b8e986', 'venom'],
  dance: ['#0e5a6e', '#37c8d9', 'wave'], ironkelp: ['#1f3d2b', '#a3d9b1', 'kelp'],
  mirror: ['#3b3663', '#c3c8ff', 'eye'], star: ['#1e2a5a', '#ffe9a8', 'star'],
  gale: ['#155e63', '#7fd4c1', 'bolt'], pearl: ['#5a3a52', '#f6e3ee', 'pearl'],
  leviathan: ['#0b2f4a', '#37c8d9', 'eye'], eclipse: ['#241a4a', '#c39bd3', 'moon'],
  crown: ['#5a4310', '#ffc857', 'crown'], engine: ['#4a2a12', '#ffb26d', 'bolt'],
  barnacles: ['#3f4c33', '#d8cdb0', 'barnacles'], heart: ['#6e2438', '#ff9eb5', 'heart'],
  wave: ['#0b3d66', '#8be9ff', 'wave'],
};

/** Paint a card's picture window. */
export function drawCardArt(ctx, art, x, y, w, h, t = 0) {
  const [dark, light, icon] = CARD_ART[art] || CARD_ART.wave;
  ctx.save();
  rr(ctx, x, y, w, h, 7);
  ctx.clip();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, light);
  grad.addColorStop(0.45, dark);
  grad.addColorStop(1, '#04121f');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  // Sun/moon disc behind the emblem.
  const disc = ctx.createRadialGradient(x + w / 2, y + h * 0.42, 2, x + w / 2, y + h * 0.42, w * 0.46);
  disc.addColorStop(0, 'rgba(255,250,230,0.95)');
  disc.addColorStop(0.55, 'rgba(255,240,200,0.35)');
  disc.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = disc;
  ctx.fillRect(x, y, w, h);
  // Layered waves at the foot of the picture.
  for (let layer = 0; layer < 3; layer += 1) {
    ctx.fillStyle = `rgba(4,26,40,${0.34 + layer * 0.2})`;
    ctx.beginPath();
    const baseY = y + h * (0.66 + layer * 0.12);
    ctx.moveTo(x, baseY);
    for (let px = 0; px <= w; px += 8) {
      ctx.lineTo(x + px, baseY + Math.sin(px * 0.09 + layer * 2.1 + t * 1.6) * 3.4);
    }
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
  }
  // Bubbles.
  ctx.strokeStyle = 'rgba(230,250,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 7; i += 1) {
    const bx = x + ((hash01(i * 37 + art.length) * w + t * 3) % w);
    const by = y + h - ((hash01(i * 53) * h + t * 9) % h);
    ctx.beginPath();
    ctx.arc(bx, by, 1.6 + hash01(i * 7) * 2.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawIcon(ctx, icon, x + w / 2, y + h * 0.42, Math.min(w, h) * 0.78, '#ffffff');
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  rr(ctx, x, y, w, h, 7);
  ctx.stroke();
}
