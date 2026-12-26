/** A seeded random number source: the same seed always gives the same world. */
export function random(seed) {
  return (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
}
