import { rand } from "@ujjwalvivek/tinyts/core";
import { put, type Sprite } from "../art/sheet";
import type { SnowArt } from "../art/snow";
import { TILE } from "../world/land";
import { STEP, slide, type Dir } from "./hero";
import { Slime, type Foe, type SlimeArt } from "./slimes";

type Solid = (x: number, y: number) => boolean;
type Spot = { x: number; y: number };
const FLASH: [number, number, number] = [0.35, 0.3, 0.4];

/** Comes for you, but only while you're looking the other way. */
export class Snowman implements Foe {
    hp = 3;
    z = 0;
    reach = 0.78;
    girth = 0.42;
    oily = true;
    nose = true;
    private awake = false;
    private t = 0;
    private stun = 0;
    private flash = 0;
    private vx = 0;
    private vy = 0;
    constructor(private art: SnowArt["snowman"], public x: number, public y: number) {}
    update(dt: number, hero: Spot & { dir?: Dir }, solid: Solid, awake: boolean) {
        this.t += dt;
        this.flash = Math.max(0, this.flash - dt);
        if (this.stun > 0) {
            this.stun -= dt;
            slide(this, this.vx * dt, this.vy * dt, solid);
            this.vx *= 0.86; this.vy *= 0.86;
            this.awake = false;
            return;
        }
        const dx = hero.x - this.x, dy = hero.y - this.y, d = Math.hypot(dx, dy) || 1;
        const [fx, fy] = STEP[hero.dir ?? "down"];
        const watched = (-dx * fx - dy * fy) / d > 0.25;
        this.awake = awake && !watched && d < 9 && d > 0.3;
        // Standing still and being looked at, it's garden furniture.
        this.reach = this.awake ? 0.78 : 0;
        if (!this.awake) return;
        // Without a nose it's lost its sense of direction too.
        const a = Math.atan2(dy, dx) + (this.nose ? 0 : Math.sin(this.t * 1.7) * 1.9), v = 3.5;
        slide(this, Math.cos(a) * v * dt, Math.sin(a) * v * dt, solid);
    }
    hit(fromX: number, fromY: number) {
        const d = Math.hypot(this.x - fromX, this.y - fromY) || 1;
        this.vx = ((this.x - fromX) / d) * 7; this.vy = ((this.y - fromY) / d) * 7;
        this.stun = 0.3; this.flash = 0.1;
        return --this.hp <= 0 ? "dead" as const : "hurt" as const;
    }
    bumped(x: number, y: number) { this.hit(x, y); this.hp++; this.stun = 1; }
    hooked() { this.stun = 2; this.vx = this.vy = 0; if (this.nose) { this.nose = false; return "strip" as const; } return "stun" as const; }
    /** It was only ever going to end one way. */
    burnt() { return "dead" as const; }
    draw(shadow: Sprite, ink: number) {
        const x = this.x * TILE, y = this.y * TILE, n = this.nose ? 0 : 1, i = Math.floor(this.t * 6) % 2;
        put(shadow, x, y, { alpha: ink, scale: 1.1 });
        put(this.stun > 0 && this.flash > 0 ? this.art.hurt : this.awake ? this.art.awake[n][i] : this.art.calm[n], x, y - (this.awake && i ? 3 : 0), { alpha: ink, rgb: this.flash > 0 ? FLASH : undefined });
    }
}

/** A slime that stood still for too long. The ice has to come off before the sword's any use. */
export class Frostling extends Slime {
    shell = true;
    private rattled = 0;
    constructor(art: SlimeArt, private ice: Sprite[], x: number, y: number) { super(art, x, y, false); this.hp = 2; }
    update(dt: number, hero: Spot, solid: Solid, awake: boolean) { this.rattled -= dt; super.update(dt, hero, solid, awake); }
    hit(x: number, y: number): "dead" | "hurt" | "clink" {
        const was = super.hit(x, y);
        if (!this.shell) return was;
        this.hp = 2;
        this.rattled = 0.3;
        return "clink";
    }
    hooked(): "come" | "strip" | "stun" { const was = super.hooked(); if (!this.shell) return was; this.shell = false; return "strip"; }
    burnt(x: number, y: number) { if (!this.shell) return super.hit(x, y); this.shell = false; super.hooked(); return "strip" as const; }
    draw(shadow: Sprite, ink: number, clock: number) {
        super.draw(shadow, ink, clock);
        if (this.shell) put(this.ice[this.rattled > 0 ? 1 : 0], this.x * TILE, this.y * TILE - this.z + 2, { alpha: ink });
    }
}

/** Would like your light, please. All of it. */
export class Moth implements Foe {
    hp = 1;
    z = 22;
    reach = 0;
    girth = 0.4;
    private mood: "drift" | "dive" | "rise" = "drift";
    private t = rand(0.6, 2.2);
    private a = rand(0, 6);
    private vx = 0;
    private vy = 0;
    constructor(private art: Sprite[], public x: number, public y: number) {}
    update(dt: number, hero: Spot, solid: Solid, awake: boolean) {
        this.t -= dt;
        this.a += dt * 2.1;
        const dx = hero.x - this.x, dy = hero.y - this.y, d = Math.hypot(dx, dy) || 1, near = awake && d < 10;
        if (this.mood === "drift") {
            // Round and round you, a bit nearer each time.
            const tx = near ? hero.x + Math.cos(this.a) * 3.2 : this.x + Math.cos(this.a), ty = near ? hero.y + Math.sin(this.a) * 2.4 : this.y + Math.sin(this.a), l = Math.hypot(tx - this.x, ty - this.y) || 1;
            this.x += ((tx - this.x) / l) * Math.min(l, 3.4 * dt); this.y += ((ty - this.y) / l) * Math.min(l, 3.4 * dt);
            this.z += (22 - this.z) * Math.min(1, dt * 4);
            if (near && this.t <= 0) { this.mood = "dive"; this.t = 0.85; this.vx = (dx / d) * 6.4; this.vy = (dy / d) * 6.4; }
        } else if (this.mood === "dive") {
            // A shiver first, so you can see it coming.
            if (this.t < 0.6) { slide(this, this.vx * dt, this.vy * dt, solid); this.z += (6 - this.z) * Math.min(1, dt * 9); }
            if (this.t <= 0) { this.mood = "rise"; this.t = 0.8; }
        } else if (this.t <= 0) { this.mood = "drift"; this.t = rand(1.6, 3); }
        this.reach = this.mood === "dive" && this.t < 0.6 ? 0.62 : 0;
    }
    hit() { return "dead" as const; }
    burnt() { return "dead" as const; }
    bumped() { this.mood = "rise"; this.t = 1.2; }
    hooked() { return "come" as const; }
    draw(shadow: Sprite, ink: number, clock: number) {
        const x = this.x * TILE + (this.mood === "dive" && this.t > 0.6 ? Math.sin(clock * 70) * 2 : 0), y = this.y * TILE;
        put(shadow, x, y, { alpha: ink * 0.7, scale: 0.7 });
        put(this.art[Math.floor(clock * 12 + this.a) % 2], x, y - 8 - this.z - Math.sin(clock * 5 + this.a) * 3, { alpha: ink });
    }
}
