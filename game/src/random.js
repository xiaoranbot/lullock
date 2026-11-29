// A tiny seeded random source (mulberry32), so a screenshot staged with ?seed=N
// always shows the same sky, the same tiles, and the same homes.

/** A seeded generator returning numbers in [0, 1). */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [min, max) from the seeded generator. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min));
}

/** One item picked from an array by the seeded generator. */
export function randomPick(random, items) {
  return items[Math.floor(random() * items.length)];
}
