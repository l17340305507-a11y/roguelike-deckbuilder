// Deterministic seeded random numbers for Tidebound Sigils.
// Every run, map, shuffle and screenshot scene draws from one of these
// streams, so a seed always replays the same descent.

/** Hash a string or number seed into a 32-bit integer. */
export function hashSeed(seed) {
  const text = String(seed);
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A small fast PRNG (mulberry32) with the helpers the game needs. */
export class Rng {
  constructor(seed) {
    this.state = hashSeed(seed) || 1;
  }

  /** Next float in [0, 1). */
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Integer in [min, max], both ends included. */
  int(min, max) {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** Float in [min, max). */
  range(min, max) {
    return min + this.next() * (max - min);
  }

  /** True with the given probability. */
  chance(p) {
    return this.next() < p;
  }

  /** One element of a non-empty array. */
  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }

  /** Weighted pick: entries are [value, weight] pairs. */
  weighted(pairs) {
    let total = 0;
    for (const pair of pairs) total += pair[1];
    let roll = this.next() * total;
    for (const pair of pairs) {
      roll -= pair[1];
      if (roll <= 0) return pair[0];
    }
    return pairs[pairs.length - 1][0];
  }

  /** In-place Fisher-Yates shuffle; returns the same array. */
  shuffle(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  /** `count` distinct elements sampled from a list. */
  sample(list, count) {
    const copy = list.slice();
    this.shuffle(copy);
    return copy.slice(0, Math.min(count, copy.length));
  }
}
