// One save, kept in the browser. If storage is blocked the game still plays.

/** What you've done on one island. */
export interface Isle {
    x: number;
    y: number;
    stage: number;
    chests: boolean[];
    chart: string;
    deep?: Deep;
    /** Which way each standing mirror faces, and the mirages you've been fooled by, or the frozen chests you've thawed. */
    turns?: number[];
    fooled?: number[];
    /** Braziers lit on the snow, or bells rung on the last island. */
    fires?: number[];
}
export type End = "lit" | "dark" | "wink";
export interface Save {
    v: 2;
    seed: number;
    hp: number;
    maxHp: number;
    oil: number;
    /** Which island you're on, or last left. */
    isle: number;
    place: "island" | "cellar" | "sea" | "end";
    hook?: boolean;
    mirror?: boolean;
    lantern?: boolean;
    isles: Isle[];
    /** Where the boat is, how much of the sea you've seen, and the bottles you've picked up. */
    sea?: { x: number; y: number; chart: string; bottles: number[]; /** Where the pack ice has been melted: x and y, one after the other. */ melted?: number[] };
    /** What you did with the last light. */
    end?: End;
}
/** What's been done in a dungeon. */
export interface Deep {
    x: number;
    y: number;
    keys: number;
    bosskey: boolean;
    boss: boolean;
    plate: boolean;
    /** Ids of doors opened, prizes taken, rooms cleared and rooms seen. */
    opened: number[];
    got: number[];
    cleared: number[];
    seen: number[];
    /** Rooms whose light puzzle is done. */
    lit?: number[];
    /** The Works: the water's been let out. */
    low?: boolean;
    /** Which way each room's statues lean, a bit for each. */
    leans?: Record<number, number>;
}
const KEY = "who-put-the-lights-out";

export const newIsle = (): Isle => ({ x: 0, y: 0, stage: 0, chests: [], chart: "" });
export const newSave = (seed: number): Save => ({ v: 2, seed, hp: 4, maxHp: 4, oil: 0, isle: 0, place: "island", isles: [newIsle()] });

/** The first two parts of the game had one island and kept everything flat. */
interface First extends Isle { v: 1; seed: number; hp: number; maxHp: number; oil: number; place?: "island" | "cellar"; hook?: boolean }
export function upgrade(s: Save | First): Save | null {
    if (typeof s?.seed !== "number") return null;
    if (s.v === 2) return s;
    if (s.v !== 1) return null;
    const { seed, hp, maxHp, oil, place = "island", hook, x, y, stage, chests, chart, deep } = s;
    return { v: 2, seed, hp, maxHp, oil, isle: 0, place, hook, isles: [{ x, y, stage, chests, chart, deep }] };
}

export function load(): Save | null {
    try {
        return upgrade(JSON.parse(localStorage.getItem(KEY) ?? "null"));
    } catch {
        return null;
    }
}
export function store(s: Save) {
    try {
        localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
        // Private windows and full storage: carry on without saving.
    }
}
