import type { SeaArt } from "../art/sea";
import { put, type Sprite } from "../art/sheet";
import { TILE } from "../world/land";
import { slide } from "./hero";
import type { Foe } from "./slimes";

/** Drifts about wanting a hug. Pop it with the hook, or don't be there. */
export class Jelly implements Foe {
    hp = 1;
    z = 0;
    reach = 0.95;
    girth = 0.4;
    oily = true;
    private t: number;
    constructor(private art: SeaArt["jelly"], public x: number, public y: number) { this.t = x * 3 + y; }
    update(dt: number, hero: { x: number; y: number }, solid: (x: number, y: number) => boolean) {
        this.t += dt;
        const dx = hero.x - this.x, dy = hero.y - this.y, d = Math.hypot(dx, dy) || 1;
        // It moves in pulses, like a slow heartbeat.
        const v = Math.max(0, Math.sin(this.t * 2.6)) * (d < 8 ? 3.1 : 0.7), a = d < 8 ? Math.atan2(dy, dx) : this.t * 0.4;
        slide(this, Math.cos(a) * v * dt, Math.sin(a) * v * dt, solid);
    }
    hit() { this.hp = 0; return "dead" as const; }
    hooked() { return "come" as const; }
    draw(_shadow: Sprite, ink: number) {
        const p = Math.max(0, Math.sin(this.t * 2.6));
        put(this.art[p > 0.5 ? 1 : 0], this.x * TILE, this.y * TILE + 8 - p * 4, { alpha: ink * 0.92, scale: 1 + p * 0.08 });
    }
}
