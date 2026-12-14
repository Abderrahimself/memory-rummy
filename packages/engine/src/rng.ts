/**
 * Seeded pseudo-random numbers (mulberry32). The generator state is a single
 * 32-bit integer stored in the game state, so a game is fully reproducible
 * from its seed and the list of actions applied to it.
 */
export function nextRandom(seed: number): { value: number; seed: number } {
  const next = (seed + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, seed: next };
}

export interface RngHolder {
  rng: number;
}

/** Returns a float in [0, 1) and advances the holder's generator. */
export function random(holder: RngHolder): number {
  const { value, seed } = nextRandom(holder.rng);
  holder.rng = seed;
  return value;
}

/** Fisher–Yates shuffle in place, using the holder's generator. */
export function shuffleInPlace<T>(holder: RngHolder, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random(holder) * (i + 1));
    [items[i], items[j]] = [items[j] as T, items[i] as T];
  }
  return items;
}
