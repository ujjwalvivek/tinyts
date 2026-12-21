// ─── Seeded random ───────────────────────────────────────────────────────────
//  A small, fast PRNG (mulberry32). The same seed always gives the same
//  sequence, so a generated level can be shared or replayed by its seed.
// ─────────────────────────────────────────────────────────────────────────────

/** A seeded random generator. Call it for a float in [0, 1). */
export interface Rng {
    (): number;
    /** The seed this generator started from. */
    readonly seed: number;
    /** Float in [min, max). */
    range(min: number, max: number): number;
    /** Integer in [min, max], inclusive. */
    int(min: number, max: number): number;
    /** A random element of `arr`. */
    pick<T>(arr: readonly T[]): T;
    /** True with probability `p`. */
    chance(p: number): boolean;
    /** Shuffle `arr` in place and return it. */
    shuffle<T>(arr: T[]): T[];
}

/**
 * Create a seeded random generator.
 *
 * @param seed - Any integer. Leave out for a random seed (read it back from `rng.seed`).
 *
 * @example
 * ```ts
 * const rng = createRng(42);
 * rng.int(1, 6);              // same roll every time for seed 42
 * rng.pick(["red", "blue"]);
 * ```
 */
export function createRng(seed: number = (Math.random() * 0x100000000) >>> 0): Rng {
    let s = seed | 0;
    const next = (() => {
        s = (s + 0x6d2b79f5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }) as Rng;
    (next as { seed: number }).seed = seed;
    next.range = (min, max) => min + next() * (max - min);
    next.int = (min, max) => Math.floor(min + next() * (max - min + 1));
    next.pick = (arr) => arr[Math.floor(next() * arr.length)];
    next.chance = (p) => next() < p;
    next.shuffle = (arr) => {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(next() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    };
    return next;
}
