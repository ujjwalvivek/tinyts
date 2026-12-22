import { rand } from "@ujjwalvivek/tinyts/core";
import { put, type Sheet, type Sprite } from "../art/sheet";
import { slime as drawSlime, SLIME_FEET, SLIME_POSES } from "../art/slime";
import { TILE } from "../world/land";
import { slide } from "./hero";

export type SlimeArt = Record<Mood, Sprite>;
type Mood = keyof typeof SLIME_POSES;
export function makeSlimeArt(s: Sheet) {
    const out = {} as Record<Mood, Sprite>;
    Object.entries(SLIME_POSES).forEach(([name, p], i) => (out[name as Mood] = s.add(72, 64, SLIME_FEET.x, SLIME_FEET.y, (g) => drawSlime(g, p.squash, p.mood, i + 40))));
    return out;
}

type Solid = (x: number, y: number) => boolean;
export interface Spit { x: number; y: number; vx: number; vy: number; from: { x: number; y: number }; back: boolean; t: number; /** A bolt of light: only the shield turns it. */ light?: boolean }

/** Anything you can fight. */
export interface Foe {
    x: number;
    y: number;
    /** Height off the ground, in pixels. */
    z: number;
    hp: number;
    /** How close it has to be to hurt you, in tiles. */
    reach: number;
    /** How far its body reaches, for the sword and the hook. */
    girth: number;
    /** Below the ground, where the sword can't get at it. */
    under?: boolean;
    /** Leaves lamp oil behind. */
    oily?: boolean;
    /** Falls to its own shot. */
    spits?: boolean;
    update(dt: number, hero: { x: number; y: number }, solid: Solid, awake: boolean, spit: (s: Spit) => void): void;
    /** Ran into the shield. */
    bumped?(fromX: number, fromY: number): void;
    hit(fromX: number, fromY: number): "dead" | "hurt" | "clink";
    /** Caught by the hook: come along, or lose something, or shrug it off. */
    hooked(fromX: number, fromY: number): "come" | "strip" | "stun";
    /** Caught in the lantern's flame. Without this it's the same as the sword. */
    burnt?(fromX: number, fromY: number): "dead" | "hurt" | "strip" | "clink";
    draw(shadow: Sprite, ink: number, clock: number): void;
}

const SIGHT = 6; // tiles

export class Slime implements Foe {
    hp: number;
    oily = true;
    private mood: Mood = "rest";
    private t = rand(0, 1.5);
    private vx = 0;
    private vy = 0;
    /** Height off the ground, in pixels. */
    z = 0;
    private flash = 0;

    constructor(private art: Record<Mood, Sprite>, public x: number, public y: number, public big: boolean) {
        this.hp = big ? 4 : 2;
    }
    get size() { return this.big ? 1.55 : 1; }
    /** How close it has to be to touch you, in tiles. */
    get reach() { return this.big ? 0.95 : 0.68; }

    get girth() { return this.big ? 0.5 : 0.25; }

    update(dt: number, hero: { x: number; y: number }, solid: Solid, awake: boolean) {
        this.t -= dt;
        this.flash = Math.max(0, this.flash - dt);
        const dx = hero.x - this.x, dy = hero.y - this.y, d = Math.hypot(dx, dy) || 1;
        const hunting = awake && d < SIGHT;
        if (this.mood === "leap" || this.mood === "fall") {
            slide(this, this.vx * dt, this.vy * dt, solid);
            const k = 1 - this.t / 0.46;
            this.z = Math.sin(Math.min(1, k) * Math.PI) * 20;
            if (k > 0.55) this.mood = "fall";
            if (this.t <= 0) { this.mood = "land"; this.t = 0.17; this.z = 0; }
        } else if (this.mood === "hurt") {
            slide(this, this.vx * dt, this.vy * dt, solid);
            this.vx *= 0.88;
            this.vy *= 0.88;
            this.z *= 0.8;
            if (this.t <= 0) { this.mood = "rest"; this.t = 0.3; }
        } else if (this.mood === "crouch") {
            if (this.t > 0) return;
            const a = hunting ? Math.atan2(dy, dx) + rand(-0.25, 0.25) : rand(0, Math.PI * 2);
            const v = hunting ? 4.6 : 2.4;
            this.vx = Math.cos(a) * v;
            this.vy = Math.sin(a) * v;
            this.mood = "leap";
            this.t = 0.46;
        } else if (this.t <= 0) {
            if (this.mood === "land") { this.mood = "rest"; this.t = hunting ? rand(0.25, 0.6) : rand(1, 3); }
            else { this.mood = "crouch"; this.t = 0.32; }
        }
    }

    hooked(): "come" | "strip" | "stun" {
        this.mood = "hurt";
        this.vx = this.vy = 0;
        this.t = 0.5;
        return this.big ? "stun" : "come";
    }

    hit(fromX: number, fromY: number): "dead" | "hurt" | "clink" {
        const d = Math.hypot(this.x - fromX, this.y - fromY) || 1;
        const v = this.big ? 6 : 10;
        this.vx = ((this.x - fromX) / d) * v;
        this.vy = ((this.y - fromY) / d) * v;
        this.hp--;
        this.mood = "hurt";
        this.t = 0.26;
        this.flash = 0.09;
        return this.hp <= 0 ? "dead" : "hurt";
    }

    draw(shadow: Sprite, ink: number, clock: number) {
        const x = this.x * TILE, y = this.y * TILE;
        put(shadow, x, y, { scale: this.size * (1 - this.z / 70), alpha: ink });
        let m = this.mood;
        if (m === "rest" && Math.sin(clock * 5 + this.x * 9) > 0) m = "breathe";
        put(this.art[m], x + (this.flash > 0 ? 2 : 0), y - this.z, { scale: this.size, alpha: ink, rgb: this.flash > 0 ? [0.35, 0.3, 0.4] : undefined });
    }
}
