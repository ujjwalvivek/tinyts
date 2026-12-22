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
