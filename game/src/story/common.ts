// Words every island shares, and what an island has to say for itself.

/** 0 just arrived, 1 knows what to do, 2 the gate is open, 3 has the Keeper's key, 4 the lighthouse is lit. */
export type Stage = 0 | 1 | 2 | 3 | 4;
/** What people can know about you when you talk to them. */
export interface Told { stage: Stage; oil: number; hook: boolean; mirror: boolean; lantern: boolean; /** Mirrors facing the right way, or braziers lit. */ turned: number }

/** What a dungeon says. */
export interface DungeonWords {
    /** Two lines for its map. */
    name: [string, string];
    notes: string[][];
    prize: Record<string, string[]>;
    locked: string[];
    bossLocked: string[];
    /** Found where the boss was. */
    keeper: string[];
    door: string[];
}

export const sign = (way: string) => [`Old gate: up the path. Lighthouse: ${way}, follow the trail.`];
export const WELL = ["Cold, clean water. You feel better."];
export const FOUND_HEART = ["A heart, wrapped in sailcloth. You can take one more hit."];
export const FOUND_INK = ["A bottle of ink. The chart fills in all around you."];
export const WAKE: Record<string, string[]> = {
    well: ["You wake up by the well. Someone carried you back."],
    stairs: ["You wake up at the foot of the stairs, with a pan under your head."],
    raft: ["You wake up in the boat. Finn says you went in head first, and that it had style."],
};
export const LIT = ["It goes round. You could watch it all night, and that is the job."];
export const ICE_DOOR = ["The doorway's one solid lump of ice. You could lick it, but you've heard about that."];
export const ICE_WARM = ["Solid ice. Your lantern gives a hopeful little crackle. Press I."];
export const KEY = ["A small key. It smells of oil."];
export const HEART = ["A heart in a jar, pickled. It still counts."];
