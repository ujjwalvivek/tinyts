// One save, kept in the browser. If storage is blocked the game still plays.

export interface Save {
    v: 1;
    seed: number;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    oil: number;
    stage: number;
    chests: boolean[];
    chart: string;
    /** Where you are. Older saves have none, and were all on the island. */
    place?: "island" | "cellar";
    hook?: boolean;
    deep?: Deep;
}
/** What's been done in the cellar. */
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
}
const KEY = "who-put-the-lights-out";

export function load(): Save | null {
    try {
        const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
        return s?.v === 1 && typeof s.seed === "number" ? s : null;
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
