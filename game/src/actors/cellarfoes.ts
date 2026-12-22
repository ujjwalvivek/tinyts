import { clamp } from "@ujjwalvivek/tinyts/core";
import type { Cellar } from "../art/cellar";
import { put, type Sprite } from "../art/sheet";
import { TILE } from "../world/land";
import { slide } from "./hero";
import type { Foe, Spit } from "./slimes";

type Solid = (x: number, y: number) => boolean;
const FLASH: [number, number, number] = [0.35, 0.3, 0.4];

/** Stands still, swells, and spits a burr at you. Knock it back with the sword. */
export class Thistle implements Foe {
    hp = 2;
    z = 0;
    reach = 0.6;
    girth = 0.3;
    spits = true;
    private t: number;
    private mood: "calm" | "full" | "spit" | "shut" = "calm";
    private flash = 0;
    constructor(private looks: Cellar["thistle"], public x: number, public y: number) { this.t = 0.9 + ((x * 7 + y * 3) % 1.4); }

    update(dt: number, hero: { x: number; y: number }, _solid: Solid, awake: boolean, spit: (s: Spit) => void) {
        this.flash = Math.max(0, this.flash - dt);
        if ((this.t -= dt) > 0) return;
        const dx = hero.x - this.x, dy = hero.y - 0.3 - this.y, d = Math.hypot(dx, dy) || 1;
        if (this.mood === "calm" && awake && d < 12) { this.mood = "full"; this.t = 0.55; }
        else if (this.mood === "full") {
            this.mood = "spit";
            this.t = 0.25;
            spit({ x: this.x + (dx / d) * 0.5, y: this.y - 0.5 + (dy / d) * 0.3, vx: (dx / d) * 6, vy: (dy / d) * 6, from: this, back: false, t: 0 });
        } else { this.mood = "calm"; this.t = 1.7; }
    }
    hit() { this.hp--; this.flash = 0.1; this.mood = "shut"; this.t = 0.8; return this.hp <= 0 ? "dead" as const : "hurt" as const; }
    hooked() { this.mood = "shut"; this.t = 2.4; this.flash = 0.1; return "stun" as const; }
    draw(_shadow: Sprite, ink: number, clock: number) {
        put(this.looks[this.mood][Math.sin(clock * 3 + this.x) > 0 ? 1 : 0], this.x * TILE, this.y * TILE + 6, { alpha: ink, rgb: this.flash > 0 ? FLASH : undefined, scale: this.mood === "full" ? 1.06 : 1 });
    }
}

/** Wears a saucepan, so the sword just rings. Hook the pan off first. */
export class Crab implements Foe {
    hp = 2;
    z = 0;
    reach = 0.72;
    girth = 0.4;
    pan = true;
    private mood: "walk" | "aim" | "rush" | "hurt" | "dizzy" = "walk";
    private t = 1;
    private vx = 0;
    private vy = 0;
    private flash = 0;
    private side = 1;
    constructor(private art: Cellar, public x: number, public y: number) { this.side = (x | 0) % 2 ? 1 : -1; }

    update(dt: number, hero: { x: number; y: number }, solid: Solid, awake: boolean) {
        this.flash = Math.max(0, this.flash - dt);
        this.t -= dt;
        const dx = hero.x - this.x, dy = hero.y - this.y, d = Math.hypot(dx, dy) || 1;
        const bx = this.x, by = this.y;
        if (this.mood === "hurt") {
            slide(this, this.vx * dt, this.vy * dt, solid);
            this.vx *= 0.88; this.vy *= 0.88;
            if (this.t <= 0) { this.mood = "dizzy"; this.t = this.pan ? 0.2 : 0.7; }
        } else if (this.mood === "dizzy") { if (this.t <= 0) { this.mood = "walk"; this.t = 0.8; } }
        else if (this.mood === "walk") {
            // Sidles round you; without its pan it would rather leave.
            const near = this.pan ? 4 : 6, out = clamp((d - near) * 0.6, -1, 1), v = this.pan ? 1.7 : 2.6;
            slide(this, ((dx / d) * out - (dy / d) * this.side) * v * dt, ((dy / d) * out + (dx / d) * this.side) * v * dt, solid);
            if (Math.hypot(this.x - bx, this.y - by) < v * dt * 0.25) this.side *= -1;
            if (this.t <= 0 && this.pan && awake && d < 8) { this.mood = "aim"; this.t = 0.5; }
        } else if (this.mood === "aim") {
            if (this.t <= 0) { this.mood = "rush"; this.t = 0.62; this.vx = (dx / d) * 8.6; this.vy = (dy / d) * 8.6; }
        } else {
            slide(this, this.vx * dt, this.vy * dt, solid);
            const stopped = Math.hypot(this.x - bx, this.y - by) < 8.6 * dt * 0.3;
            if (this.t <= 0 || stopped) { this.mood = "dizzy"; this.t = stopped ? 1.1 : 0.6; }
        }
    }
    hit(fromX: number, fromY: number) {
        const d = Math.hypot(this.x - fromX, this.y - fromY) || 1, v = this.pan ? 5 : 9;
        this.vx = ((this.x - fromX) / d) * v;
        this.vy = ((this.y - fromY) / d) * v;
        this.mood = "hurt";
        this.t = 0.24;
        if (this.pan) return "clink" as const;
        this.flash = 0.1;
        return --this.hp <= 0 ? "dead" as const : "hurt" as const;
    }
    bumped() { if (this.mood === "rush") { this.mood = "dizzy"; this.t = 1.3; } }
    hooked() {
        this.mood = "dizzy";
        if (this.pan) { this.pan = false; this.t = 1.5; return "strip" as const; }
        this.t = 0.6;
        return "come" as const;
    }
    draw(shadow: Sprite, ink: number, clock: number) {
        const x = this.x * TILE + (this.mood === "aim" ? Math.sin(clock * 60) * 1.6 : 0), y = this.y * TILE, i = Math.floor(clock * (this.mood === "rush" ? 16 : 7)) % 2;
        put(shadow, x, y, { alpha: ink });
        const a = this.art.crab;
        put(this.mood === "aim" || this.mood === "rush" ? a.rush[i] : this.pan ? a.pot[i] : this.mood === "hurt" || this.mood === "dizzy" ? a.hurt : a.bare[i], x, y + 3, { alpha: ink, rgb: this.flash > 0 ? FLASH : undefined });
    }
}
