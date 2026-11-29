// ARENA ZERO — a small seeded random generator (mulberry32), so any randomness
// in the game is deterministic for a given seed. Screenshots and tests rely on it:
// the same seed always stages the same fight.

// Create a generator from an integer seed. The returned object is the only
// randomness the game uses; never call Math.random() in game code.
export function createRandom(seed) {
  let state = seed >>> 0;
  return {
    // A float in [0, 1).
    next() {
      state |= 0;
      state = (state + 0x6d2b79f5) | 0;
      let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
      mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    },
    // A float in [min, max).
    range(min, max) {
      return min + this.next() * (max - min);
    },
    // An integer in [min, max] inclusive.
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    // One element of a list, chosen uniformly.
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
  };
}
