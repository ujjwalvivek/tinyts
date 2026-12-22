import type { Sprite } from "../art/sheet";
import type { Hero } from "./hero";
import type { Spit } from "./slimes";

/** What a dungeon needs to know about whatever lives at the end of it. */
export interface Boss {
    x: number;
    y: number;
    /** asleep until you walk in, gone once you've won. The rest is its own business. */
    mood: string;
    /** How far its body reaches, in tiles. */
    body: number;
    wake(): void;
    solid(x: number, y: number): boolean;
    /** Something the hook can take hold of here. big when that's what opens it up. */
    grip(x: number, y: number): { x: number; y: number; big: boolean; pull(x: number, y: number): boolean } | null;
    /** Hit by its own shot. */
    struck?(): void;
    /** Fire from the lantern reached this spot. True if it lit something. */
    burn?(x: number, y: number): boolean;
    /** What it lights up, in the dark. */
    lights?(): { x: number; y: number; r: number }[];
    hit(): "clink" | "hurt" | "round" | "dead";
    update(dt: number, hero: Hero, spit: (s: Spit) => void, harm: (x: number, y: number) => void, say: (what: "crack" | "zap" | "thud", x: number, y: number) => void): void;
    /** Marks on the floor, then everything that stands up, then light. */
    drawFloor(dash: Sprite, crack: Sprite[], clock: number): void;
    pieces(list: { y: number; draw: () => void }[], clock: number): void;
    glow?(clock: number): void;
}
