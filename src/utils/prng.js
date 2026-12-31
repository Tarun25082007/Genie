// Deterministic Seedable Mulberry32 PRNG for Consistent Physics/CA Simulation Runs
let activeRng = Math.random;
let currentSeed = null;

export function createMulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function deriveSeed(input) {
  if (typeof input === 'number' && Number.isFinite(input)) {
    return input >>> 0;
  }
  const str = String(input ?? 'genie');
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function setRandomSeed(seed) {
  if (seed === null || seed === undefined) {
    currentSeed = null;
    activeRng = Math.random;
    return null;
  }
  const numericSeed = deriveSeed(seed);
  currentSeed = numericSeed;
  activeRng = createMulberry32(numericSeed);
  return numericSeed;
}

export function getRandomSeed() {
  return currentSeed;
}

export function random() {
  return activeRng();
}
