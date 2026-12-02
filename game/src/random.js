// Verdant Hollow — a small seeded RNG (mulberry32) so screenshot scenes and
// daily weather are reproducible from one seed, while real play rolls fresh.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one element of `list` with the seeded roll. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

/** Integer in [min, max] inclusive. */
export function rollInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}
