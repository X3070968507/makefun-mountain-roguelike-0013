// Deterministic seeded randomness: the same seed always builds the same pass.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  const next = () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
  };
}
export function seedFromQuery() {
  const q = new URLSearchParams(location.search);
  const n = Number(q.get('seed'));
  return Number.isInteger(n) && n > 0 ? n : 97;
}
