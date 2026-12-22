import { rand } from "@ujjwalvivek/tinyts/core";
import type { DrownedArt } from "../art/ebb";
import { put, type Sprite } from "../art/sheet";
import { TILE } from "../world/land";
import { slide } from "./hero";
import type { Foe, Spit } from "./slimes";

type Solid = (x: number, y: number) => boolean;
type Spot = { x: number; y: number };
const FLASH: [number, number, number] = [0.35, 0.3, 0.4];

/** Stuck where it is, and shut most of the time. Its own shots are the only thing that gets in. */
export class Barnacle implements Foe {
    hp = 2;
    z = 0;
    reach = 0.62;
    girth = 0.55;
    spits = true;
    oily = true;
    private t = rand(0.8, 2);
    private open = false;
    private flash = 0;
    private rattle = 0;
    constructor(private art: DrownedArt["barnacle"], public x: number, public y: number) {}
    update(dt: number, hero: Spot, _solid: Solid, awake: boolean, spit: (s: Spit) => void) {
        this.t -= dt;
        this.flash = Math.max(0, this.flash - dt);
        this.rattle = Math.max(0, this.rattle - dt);
        const dx = hero.x - this.x, dy = hero.y - this.y, d = Math.hypot(dx, dy) || 1;
        if (this.t > 0) return;
        if (!this.open) { if (!awake || d > 8) { this.t = 0.4; return; } this.open = true; this.t = 0.75; return; }
        this.open = false;
        this.t = rand(1.7, 2.4);
        if (d < 9) spit({ x: this.x, y: this.y - 0.6, vx: (dx / d) * 5.4, vy: ((dy + 0.3) / d) * 5.4, from: this, back: false, t: 0 });
    }
    /** Catch it with its mouth open. */
    hit() {
        if (!this.open) { this.rattle = 0.25; return "clink" as const; }
        this.flash = 0.1;
        return --this.hp <= 0 ? "dead" as const : "hurt" as const;
    }
    hooked() { this.rattle = 0.4; this.open = true; this.t = 0.9; return "stun" as const; }
    burnt() { this.open = true; this.t = 1.1; return "clink" as const; }
    draw(_shadow: Sprite, ink: number) {
        put(this.open ? this.art.open : this.art.shut, this.x * TILE + (this.rattle > 0 ? rand(-2, 2) : 0), this.y * TILE, { alpha: ink, rgb: this.flash > 0 ? FLASH : undefined, scale: this.open && this.t < 0.3 ? 1.08 : 1 });
    }
}

/** Swims when there's water, jumps out of it at you, and then has to work out how to get back. */
export class Flounder implements Foe {
    hp = 2;
    z = 0;
    reach = 0;
    girth = 0.45;
    oily = true;
    under = false;
    mood: "swim" | "aim" | "leap" | "flop" | "hurt" = "flop";
    private t = rand(0, 1);
    private vx = 0;
    private vy = 0;
    private flash = 0;
    private left = false;
    private home: Spot;
    /** wet says where the water is just now. */
    constructor(private art: DrownedArt["flounder"], private wet: Solid, public x: number, public y: number) { this.home = { x, y }; }

    private leap(tx: number, ty: number, far: number) {
        const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy) || 1, l = Math.min(d, far);
        this.mood = "leap"; this.t = 0.55;
        this.vx = ((dx / d) * l) / 0.55; this.vy = ((dy / d) * l) / 0.55;
        this.left = this.vx < 0;
    }
    update(dt: number, hero: Spot, solid: Solid, awake: boolean) {
        this.t -= dt;
        this.flash = Math.max(0, this.flash - dt);
        const dx = hero.x - this.x, dy = hero.y - this.y, d = Math.hypot(dx, dy) || 1, wet = this.wet(this.x, this.y);
        // Everything but its fin is under water.
        this.under = wet && (this.mood === "swim" || this.mood === "aim");
        this.reach = this.mood === "leap" ? 0.66 : 0;
        switch (this.mood) {
            case "swim": {
                if (!wet) { this.mood = "flop"; this.t = 0.5; return; }
                const near = awake && d < 8, to = near ? hero : { x: this.home.x + Math.sin(this.t) * 2, y: this.home.y + Math.cos(this.t * 0.7) * 1.4 };
                const ex = to.x - this.x, ey = to.y - this.y, e = Math.hypot(ex, ey) || 1, v = (near ? 4 : 1.2) * dt;
                this.left = ex < 0;
                // Stays in the water, whichever way it wants to go.
                for (const [a, b] of [[(ex / e) * v, (ey / e) * v], [(ex / e) * v, 0], [0, (ey / e) * v]]) if (this.wet(this.x + a * 6, this.y + b * 6) && !solid(this.x + a, this.y + b)) { this.x += a; this.y += b; break; }
                if (near && d < 3.2 && this.t <= 0) { this.mood = "aim"; this.t = 0.5; }
                else if (!near && this.t < -40) this.t = 0;
                return;
            }
            case "aim": if (this.t <= 0) this.leap(hero.x, hero.y, 3.6); return;
            case "leap":
                slide(this, this.vx * dt, this.vy * dt, solid);
                this.z = Math.sin(Math.max(0, 1 - this.t / 0.55) * Math.PI) * 26;
                if (this.t > 0) return;
                this.z = 0;
                this.mood = this.wet(this.x, this.y) ? "swim" : "flop"; this.t = this.mood === "swim" ? rand(1, 1.8) : 2.2;
                return;
            case "hurt":
                slide(this, this.vx * dt, this.vy * dt, solid); this.vx *= 0.88; this.vy *= 0.88;
                if (this.t <= 0) { this.mood = "flop"; this.t = 0.9; }
                return;
            case "flop":
                if (wet) { this.mood = "swim"; this.t = rand(0.6, 1.4); return; }
                if (this.t > 0) return;
                // Back to the nearest water, or round in circles until there is some.
                for (let r = 0.8; r < 4.5; r += 0.6) for (let k = 0; k < 10; k++) { const a = k * 0.628 + r, p = { x: this.x + Math.cos(a) * r, y: this.y + Math.sin(a) * r }; if (this.wet(p.x, p.y)) return this.leap(p.x, p.y, 3.4); }
                this.leap(this.x + rand(-1, 1), this.y + rand(-1, 1), 0.7); this.t = 0.3; this.vx *= 0.6;
        }
    }
    hit(fromX: number, fromY: number) {
        const d = Math.hypot(this.x - fromX, this.y - fromY) || 1;
        this.vx = ((this.x - fromX) / d) * 9; this.vy = ((this.y - fromY) / d) * 9;
        this.mood = "hurt"; this.t = 0.26; this.z = 0; this.flash = 0.1;
        return --this.hp <= 0 ? "dead" as const : "hurt" as const;
    }
    bumped(x: number, y: number) { this.hit(x, y); this.hp++; }
    /** Fishing. It was always going to come up. */
    hooked() { this.mood = "flop"; this.t = 2.4; this.z = 0; return "come" as const; }
    draw(shadow: Sprite, ink: number, clock: number) {
        const x = this.x * TILE, y = this.y * TILE, flip = this.left;
        if (this.under) { put(this.art.fin[Math.floor(clock * 5 + this.home.x) % 2], x + (this.mood === "aim" ? Math.sin(clock * 60) * 2 : 0), y, { alpha: ink, flip }); return; }
        put(shadow, x, y, { alpha: ink });
        const s = this.mood === "hurt" ? this.art.hurt : this.mood === "leap" ? this.art.leap : this.art.flop[Math.floor(clock * 7 + this.home.y) % 2];
        put(s, x, y - this.z + 4, { alpha: ink, flip, angle: this.mood === "leap" ? (0.5 - (1 - this.t / 0.55)) * (flip ? 1 : -1) : 0, rgb: this.flash > 0 ? FLASH : undefined });
    }
}
