import { clamp, drawLine, vec2 } from "@ujjwalvivek/tinyts/core";
import type { DesertArt } from "../art/desert";
import { put, type Sprite } from "../art/sheet";
import { TILE } from "../world/land";
import { Thistle } from "./cellarfoes";
import { slide } from "./hero";
import type { Foe, Spit } from "./slimes";

type Solid = (x: number, y: number) => boolean;
type Spot = { x: number; y: number };
const FLASH: [number, number, number] = [0.35, 0.3, 0.4];

/** Looks like every other cactus until it doesn't. */
export class Cactus extends Thistle { oily = true; }

/** Swims under the sand, then comes up claws first. Out of the sand it's only a crab with ambitions. */
export class Scorpion implements Foe {
    hp = 3;
    z = 0;
    reach = 0.95;
    girth = 0.4;
    under = true;
    oily = true;
    private mood: "swim" | "shake" | "snap" | "out" | "hurt" | "dive" = "swim";
    private t = 0;
    private vx = 0;
    private vy = 0;
    private flash = 0;
    private home: Spot;
    private angle = 0;
    constructor(private art: DesertArt["scorpion"], public x: number, public y: number) { this.home = { x, y }; }

    update(dt: number, hero: Spot, solid: Solid, awake: boolean) {
        this.t -= dt;
        this.flash = Math.max(0, this.flash - dt);
        const dx = hero.x - this.x, dy = hero.y - this.y, d = Math.hypot(dx, dy) || 1;
        if (this.mood === "swim") {
            const hunting = awake && d < 7.5, to = hunting ? hero : this.home, tx = to.x - this.x, ty = to.y - this.y, l = Math.hypot(tx, ty) || 1;
            // It curves in rather than coming straight at you, so you see it circling.
            const v = hunting ? 3.7 : l > 1 ? 1.4 : 0, side = hunting && d > 2.2 ? Math.sin(this.home.x) * 0.7 : 0;
            if (v) { this.angle = Math.atan2(ty + tx * side, tx - ty * side); slide(this, ((tx - ty * side) / l) * v * dt, ((ty + tx * side) / l) * v * dt, solid); }
            if (hunting && d < 1.25 && this.t <= 0) { this.mood = "shake"; this.t = 0.5; }
        } else if (this.mood === "shake") { if (this.t <= 0) { this.mood = "snap"; this.t = 0.22; this.under = false; } }
        else if (this.mood === "snap") { this.z = Math.max(0, Math.sin((this.t / 0.22) * Math.PI)) * 14; if (this.t <= 0) { this.mood = "out"; this.t = 1.7; this.z = 0; } }
        else if (this.mood === "out") {
            slide(this, (-dx / d) * dt * 0.9, (-dy / d) * dt * 0.9, solid);
            if (this.t <= 0) { this.mood = "dive"; this.t = 0.3; }
        } else if (this.mood === "hurt") {
            slide(this, this.vx * dt, this.vy * dt, solid);
            this.vx *= 0.88; this.vy *= 0.88;
            if (this.t <= 0) { this.mood = "out"; this.t = 0.8; }
        } else if (this.t <= 0) { this.mood = "swim"; this.under = true; this.t = 0.9; }
        // Only the snap itself hurts.
        this.reach = this.mood === "snap" ? 0.95 : 0;
    }
    hit(fromX: number, fromY: number) {
        const d = Math.hypot(this.x - fromX, this.y - fromY) || 1;
        this.vx = ((this.x - fromX) / d) * 8;
        this.vy = ((this.y - fromY) / d) * 8;
        this.mood = "hurt";
        this.t = 0.24;
        this.flash = 0.1;
        return --this.hp <= 0 ? "dead" as const : "hurt" as const;
    }
    bumped() { this.mood = "out"; this.t = 2.4; this.z = 0; }
    /** Fished out. It wasn't ready. */
    hooked() { this.under = false; this.mood = "out"; this.t = 2.6; this.flash = 0.1; return "come" as const; }
    draw(shadow: Sprite, ink: number, clock: number) {
        const x = this.x * TILE, y = this.y * TILE, i = Math.floor(clock * 8) % 2;
        if (this.under) {
            const j = this.mood === "shake" ? Math.sin(clock * 70) * 2 : 0;
            put(this.mood === "shake" ? this.art.bulge : this.art.mound[i], x + j, y, { alpha: ink });
            if (this.mood === "swim") for (let k = 1; k < 4; k++) put(this.art.wake, x - Math.cos(this.angle) * k * 15, y - Math.sin(this.angle) * k * 15, { alpha: ink * (0.8 - k * 0.2), scale: 1 - k * 0.12 });
            return;
        }
        put(shadow, x, y, { alpha: ink });
        put(this.mood === "snap" ? this.art.snap : this.mood === "hurt" ? this.art.hurt : this.art.out[i], x, y - this.z, { alpha: ink, rgb: this.flash > 0 ? FLASH : undefined, scale: this.mood === "dive" ? clamp(this.t / 0.3, 0.3, 1) : 1 });
    }
}

/** A stone head that opens one eye and glares. Light, so the sword can't bat it away. */
export class Eye implements Foe {
    hp = 3;
    z = 0;
    reach = 0.62;
    girth = 0.4;
    spits = true;
    private mood: "shut" | "open" | "glare" | "blink" = "shut";
    private t: number;
    private flash = 0;
    /** Where it has decided to look. It makes up its mind a moment before it glares, so you can step aside. */
    private aim: Spot = { x: 0, y: 1 };
    constructor(private art: DesertArt["eye"], public x: number, public y: number) { this.t = 1 + ((x * 5 + y * 3) % 1.2); }
    update(dt: number, hero: Spot, _solid: Solid, awake: boolean, spit: (s: Spit) => void) {
        this.flash = Math.max(0, this.flash - dt);
        const dx = hero.x - this.x, dy = hero.y - this.y, d = Math.hypot(dx, dy) || 1;
        if (this.mood !== "open" || this.t > 0.38) this.aim = { x: dx / d, y: dy / d };
        if ((this.t -= dt) > 0) return;
        if (this.mood === "shut" && awake && d < 13) { this.mood = "open"; this.t = 1.05; }
        else if (this.mood === "open") {
            this.mood = "glare"; this.t = 0.5;
            const { x, y } = this.aim;
            spit({ x: this.x + x * 0.5, y: this.y - 0.35 + y * 0.4, vx: x * 7.6, vy: y * 7.6, from: this, back: false, t: 0, light: true });
        } else { this.mood = "shut"; this.t = 2.2; }
    }
    hit() {
        if (this.mood === "shut") return "clink" as const;
        this.flash = 0.1;
        return --this.hp <= 0 ? "dead" as const : "hurt" as const;
    }
    hooked() { this.mood = "blink"; this.t = 2; return "stun" as const; }
    draw(shadow: Sprite, ink: number) {
        const x = this.x * TILE, y = this.y * TILE;
        put(shadow, x, y, { alpha: ink });
        if (this.mood === "open") drawLine(vec2(x, y - 18), vec2(x + this.aim.x * 260, y - 18 + this.aim.y * 260), `rgba(200,64,47,${this.t > 0.38 ? 0.22 : 0.6})`, 2);
        put(this.art[this.mood], x, y + 5, { alpha: ink, flip: this.aim.x < 0, rgb: this.flash > 0 ? FLASH : undefined });
    }
}

/** Rolls a ball of sand at you. From the front it's all ball. */
export class Scarab implements Foe {
    hp = 2;
    z = 0;
    reach = 0.75;
    girth = 0.45;
    ball = true;
    private mood: "walk" | "aim" | "roll" | "back" | "hurt" = "walk";
    private t: number;
    private vx = 0;
    private vy = 0;
    private flash = 0;
    private face = 1;
    private spin = 0;
    constructor(private art: DesertArt["scarab"], public x: number, public y: number) { this.t = 0.8 + ((x * 3 + y) % 1); }
    update(dt: number, hero: Spot, solid: Solid, awake: boolean) {
        this.t -= dt;
        this.flash = Math.max(0, this.flash - dt);
        const dx = hero.x - this.x, dy = hero.y - this.y, d = Math.hypot(dx, dy) || 1, bx = this.x, by = this.y;
        if (this.mood === "walk") {
            // Gets in line with you first, then lets go.
            const across = Math.abs(dx) > Math.abs(dy), v = this.ball ? 2 : 3;
            const [mx, my] = !this.ball ? [-dx / d, -dy / d] : across ? [0, Math.sign(dy) * Math.min(1, Math.abs(dy) * 2)] : [Math.sign(dx) * Math.min(1, Math.abs(dx) * 2), 0];
            slide(this, mx * v * dt, my * v * dt, solid);
            if (dx) this.face = Math.sign(dx) * (this.ball ? 1 : -1);
            if (this.ball && this.t <= 0 && awake && Math.min(Math.abs(dx), Math.abs(dy)) < 0.5) {
                this.mood = "aim"; this.t = 0.45;
                this.vx = across ? Math.sign(dx) * 9.5 : 0;
                this.vy = across ? 0 : Math.sign(dy) * 9.5;
            }
        } else if (this.mood === "aim") { if (this.t <= 0) { this.mood = "roll"; this.t = 2; } }
        else if (this.mood === "roll") {
            slide(this, this.vx * dt, this.vy * dt, solid);
            this.spin += dt * 14;
            if (this.t <= 0 || Math.hypot(this.x - bx, this.y - by) < 9.5 * dt * 0.3) { this.mood = "back"; this.t = 1.5; }
        } else if (this.mood === "hurt") {
            slide(this, this.vx * dt, this.vy * dt, solid);
            this.vx *= 0.88; this.vy *= 0.88;
            if (this.t <= 0) { this.mood = "back"; this.t = 0.7; }
        } else if (this.t <= 0) { this.mood = "walk"; this.t = 0.9; }
    }
    hit(fromX: number, fromY: number) {
        if (this.ball && this.mood !== "back") return "clink" as const;
        const d = Math.hypot(this.x - fromX, this.y - fromY) || 1;
        this.vx = ((this.x - fromX) / d) * 9;
        this.vy = ((this.y - fromY) / d) * 9;
        this.mood = "hurt"; this.t = 0.24; this.flash = 0.1;
        return --this.hp <= 0 ? "dead" as const : "hurt" as const;
    }
    /** Rolled into the shield: flat on its back, legs going. */
    bumped() { if (this.mood === "roll") { this.mood = "back"; this.t = 2.6; } }
    hooked() { this.mood = "back"; this.t = 1.8; if (this.ball) { this.ball = false; return "strip" as const; } return "come" as const; }
    draw(shadow: Sprite, ink: number, clock: number) {
        const x = this.x * TILE + (this.mood === "aim" ? Math.sin(clock * 60) * 1.6 : 0), y = this.y * TILE, i = Math.floor(clock * 9) % 2;
        const o = { alpha: ink, rgb: this.flash > 0 ? FLASH : undefined, flip: this.face < 0 };
        put(shadow, x, y, { alpha: ink });
        const flat = this.mood === "back" || this.mood === "hurt";
        put(flat ? this.art.back[i] : this.art.walk[i], x - (this.ball ? this.face * 9 : 0), y + 2, o);
        if (this.ball) put(this.art.ball, x + this.face * 10, y - 9, { alpha: ink, angle: this.spin });
    }
}
