import { drawLine, vec2 } from "@ujjwalvivek/tinyts/core";
import { INK } from "../art/ink";
import { put, type Sprite } from "../art/sheet";
import { blocked, TILE } from "../world/land";
import { STEP, type Hero } from "./hero";

export const REACH = 7.8; // tiles

/** What the hook found: something fixed to swing to, something loose to pull in, or a wall. */
export type Catch =
    | { kind: "post"; x: number; y: number }
    | { kind: "loose"; pull: (x: number, y: number) => boolean; done?: () => void }
    | { kind: "stop" };

export class Hook {
    state: "in" | "out" | "reel" | "drag" | "back" = "in";
    x = 0;
    y = 0;
    private fx = 0;
    private fy = 0;
    private far = 0;
    private goal = { x: 0, y: 0 };
    private loose: Extract<Catch, { kind: "loose" }> | null = null;
    constructor(private art: Sprite) {}

    get busy() { return this.state !== "in"; }
    /** You're in the air, so nothing can touch you. */
    get flying() { return this.state === "reel"; }

    fire(h: Hero) {
        [this.fx, this.fy] = STEP[h.dir];
        this.x = h.x + this.fx * 0.4;
        this.y = h.y + this.fy * 0.4;
        this.far = 0;
        this.state = "out";
    }
    drop() { this.state = "in"; this.loose = null; }

    /** Returns a sound worth making. */
    update(dt: number, h: Hero, find: (x: number, y: number, fx: number, fy: number) => Catch | null, solid: (x: number, y: number) => boolean): "" | "catch" | "clink" | "land" {
        if (this.state === "out") {
            for (let go = 21 * dt; go > 0; go -= 0.15) {
                this.x += this.fx * 0.15;
                this.y += this.fy * 0.15;
                this.far += 0.15;
                const c = find(this.x, this.y, this.fx, this.fy);
                if (c?.kind === "post") {
                    const g = { x: c.x - this.fx * 0.92, y: c.y - this.fy * 0.92 };
                    if (blocked(g.x, g.y, solid)) { this.state = "back"; return "clink"; }
                    this.goal = g;
                    this.x = c.x; this.y = c.y;
                    this.state = "reel";
                    return "catch";
                }
                if (c?.kind === "loose") { this.loose = c; this.state = "drag"; return "catch"; }
                if (c) { this.state = "back"; return "clink"; }
                if (this.far > REACH) { this.state = "back"; return ""; }
            }
        } else if (this.state === "reel") {
            const dx = this.goal.x - h.x, dy = this.goal.y - h.y, d = Math.hypot(dx, dy), v = 15 * dt;
            if (d <= v) { h.x = this.goal.x; h.y = this.goal.y; this.state = "in"; return "land"; }
            h.x += (dx / d) * v;
            h.y += (dy / d) * v;
        } else if (this.state === "drag" || this.state === "back") {
            const dx = h.x - this.x, dy = h.y - this.y, d = Math.hypot(dx, dy), v = (this.state === "drag" ? 12 : 26) * dt;
            const near = this.state === "drag" ? 0.95 : 0.4;
            if (d <= near + v) { this.loose?.done?.(); this.drop(); return ""; }
            this.x += (dx / d) * v;
            this.y += (dy / d) * v;
            if (this.loose && !this.loose.pull(this.x, this.y)) { this.loose.done?.(); this.loose = null; this.state = "back"; }
        }
        return "";
    }

    draw(h: Hero) {
        if (!this.busy) return;
        const ax = h.x * TILE + this.fx * 14, ay = h.y * TILE - 20 + this.fy * 8, bx = this.x * TILE, by = this.y * TILE - 14;
        const n = 10, slack = this.state === "out" || this.state === "back" ? 5 : 0, len = Math.hypot(bx - ax, by - ay) || 1;
        let px = ax, py = ay;
        for (let i = 1; i <= n; i++) {
            const t = i / n, w = Math.sin(t * 9 + this.far * 2) * slack * Math.sin(t * Math.PI);
            const x = ax + (bx - ax) * t - ((by - ay) / len) * w, y = ay + (by - ay) * t + ((bx - ax) / len) * w;
            drawLine(vec2(px, py), vec2(x, y), INK, 4.6);
            drawLine(vec2(px, py), vec2(x, y), "#e9d9b4", 2);
            px = x; py = y;
        }
        put(this.art, bx, by, { angle: Math.atan2(this.fy, this.fx) - Math.PI / 2 });
    }
}
