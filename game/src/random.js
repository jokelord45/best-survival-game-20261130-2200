// A small seeded random number generator (mulberry32): the same seed gives the same island,
// which is what makes the screenshot scenes repeatable.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A point inside the island ellipse, with a margin from its edge. */
export function islandPoint(random, rx, ry, margin) {
  const angle = random() * Math.PI * 2;
  const radius = Math.sqrt(random()) * (1 - margin);
  return { x: 640 + Math.cos(angle) * rx * radius, y: 360 + Math.sin(angle) * ry * radius };
}
