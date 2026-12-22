import { clamp, rand } from "@ujjwalvivek/tinyts/core";
import type { Cellar } from "../art/cellar";
import { put, type Sprite } from "../art/sheet";
import { TILE } from "../world/land";
import type { Boss } from "./boss";
import type { Spit } from "./slimes";

// Old Bramble. It's shut tight and the sword does nothing, but every vine it
// slams down sticks in the floor for a moment. Hook the tips out, and once
// enough roots are gone it opens. Three rounds, each with something new.

interface Vine { tx: number; ty: number; t: number; state: "wait" | "aim" | "up" | "stuck" | "pulled" | "back"; length: number }
interface Room { x: number; y: number; w: number; h: number }
type Pt = { x: number; y: number };
type Act = "slam" | "pair" | "three" | "spit" | "burst" | "sweep";

const ROUNDS: { roots: number; hp: number; aim: number; stuck: number; rest: number; acts: Act[] }[] = [
    { roots: 2, hp: 7, aim: 0.85, stuck: 2.3, rest: 0.9, acts: ["slam", "slam", "spit"] },
    { roots: 3, hp: 8, aim: 0.75, stuck: 2.1, rest: 0.75, acts: ["pair", "sweep", "spit", "pair"] },
    { roots: 4, hp: 9, aim: 0.65, stuck: 1.9, rest: 0.55, acts: ["three", "sweep", "burst", "pair", "sweep"] },
];
const ARM = 8.4; // tiles the sweeping vine reaches

export class Bramble implements Boss {
    readonly x: number;
    readonly y: number;
    round = 0;
    roots = ROUNDS[0].roots;
    hp = ROUNDS[0].hp;
    mood: "asleep" | "wake" | "shut" | "open" | "hurt" | "gone" = "asleep";
    vines: Vine[] = [];
    /** The sweeping vine: seconds in, and which way round. */
    sweep: { t: number; way: number; angle: number } | null = null;
    private t = 0;
    private step = 0;
    private flash = 0;
    private shake = 0;

    constructor(private art: Cellar, private room: Room) {
        this.x = room.x + room.w / 2;
        this.y = room.y + 4.4;
    }
    get body() { return 1.75; }
    solid(x: number, y: number) { return this.mood !== "gone" && Math.hypot(x - this.x, (y - this.y + 0.2) * 1.35) < this.body; }
    get of() { return ROUNDS[Math.min(this.round, 2)]; }

    wake() { this.mood = "wake"; this.t = 1.6; }

    grip(x: number, y: number) {
        const v = this.tip(x, y);
        return v ? { x: v.tx, y: v.ty, big: this.rip(v), pull: (a: number, b: number) => { v.tx = a; v.ty = b; return this.vines.includes(v); } } : null;
    }
    /** A vine tip that can be pulled out right now. */
    private tip(x: number, y: number) { return this.vines.find((v) => v.state === "stuck" && Math.hypot(v.tx - x, v.ty - 0.1 - y) < 0.85); }
    /** Tear a root out. Returns true when that was the last one it needed. */
    private rip(v: Vine): boolean {
        v.state = "pulled";
        v.t = 0;
        this.shake = 0.4;
        if (this.mood !== "shut" || --this.roots > 0) return false;
        this.mood = "open";
        this.t = 4.4;
        this.sweep = null;
        for (const o of this.vines) if (o !== v) { o.state = "back"; o.t = 0; }
        return true;
    }

    hit(): "clink" | "hurt" | "round" | "dead" {
        if (this.mood !== "open") return "clink";
        this.flash = 0.1;
        this.shake = 0.15;
        if (--this.hp > 0) return "hurt";
        this.round++;
        this.vines = [];
        if (this.round > 2) { this.mood = "gone"; this.t = 0; return "dead"; }
        this.mood = "hurt";
        this.t = 1.5;
        return "round";
    }

    update(dt: number, hero: Pt, spit: (s: Spit) => void, harm: (x: number, y: number) => void) {
        this.flash = Math.max(0, this.flash - dt);
        this.shake = Math.max(0, this.shake - dt);
        this.t -= dt;
        for (const v of this.vines) this.grow(v, dt, hero, harm);
        this.vines = this.vines.filter((v) => !((v.state === "back" || v.state === "pulled") && v.t > 0.35));
        if (this.sweep) this.swing(dt, hero, harm);

        if (this.t > 0 || this.mood === "asleep" || this.mood === "gone") return;
        if (this.mood === "wake") { this.mood = "shut"; this.t = 0.3; return; }
        if (this.mood === "hurt" || this.mood === "open") {
            const late = this.mood === "open";
            this.mood = "shut";
            this.step = 0;
            this.roots = late ? 2 : this.of.roots;
            if (!late) this.hp = this.of.hp;
            this.t = 0.8;
            return;
        }
        if (this.vines.some((v) => v.state === "wait" || v.state === "aim" || v.state === "up") || this.sweep) return;
        this.act(this.of.acts[this.step++ % this.of.acts.length], hero, spit);
    }

    private act(a: Act, hero: Pt, spit: (s: Spit) => void) {
        const { aim, stuck, rest } = this.of;
        const slams = { slam: 1, pair: 2, three: 3 }[a as string] ?? 0;
        for (let i = 0; i < slams; i++) this.vines.push({ tx: hero.x, ty: hero.y, t: -i * 0.42, state: "wait", length: 0 });
        this.t = slams ? aim + stuck * 0.75 + rest : rest;
        if (a === "sweep") { this.sweep = { t: 0, way: hero.x < this.x ? 1 : -1, angle: 0 }; this.t = 2.6 + rest; }
        const seeds = { spit: 5, burst: 9 }[a as string] ?? 0;
        const to = Math.atan2(hero.y - this.y, hero.x - this.x);
        for (let i = 0; i < seeds; i++) {
            const b = to + (i - (seeds - 1) / 2) * 0.27, v = 5.4;
            spit({ x: this.x + Math.cos(b) * 1.9, y: this.y + Math.sin(b) * 1.5, vx: Math.cos(b) * v, vy: Math.sin(b) * v, from: this, back: false, t: 0 });
        }
        if (seeds) this.t = 1.1 + rest;
    }

    private grow(v: Vine, dt: number, hero: Pt, harm: (x: number, y: number) => void) {
        const { aim, stuck } = this.of, { room } = this;
        v.t += dt;
        if (v.state === "wait") { if (v.t < 0) return; v.state = "aim"; }
        if (v.state === "aim") {
            // Follows you until just before it falls, then it's committed.
            if (v.t < aim - 0.32) {
                const dx = hero.x - this.x, dy = hero.y - this.y, d = Math.hypot(dx, dy) || 1, l = clamp(d, 3.4, 13);
                v.tx = clamp(this.x + (dx / d) * l, room.x + 1, room.x + room.w - 1);
                v.ty = clamp(this.y + (dy / d) * l, room.y + 1, room.y + room.h - 0.8);
            }
            if (v.t >= aim) { v.state = "up"; v.t = 0; }
        } else if (v.state === "up") {
            v.length = clamp(v.t / 0.1, 0, 1);
            if (near(hero, this, { x: v.tx, y: v.ty }) < 0.62) harm(v.tx, v.ty);
            if (v.t > 0.24) { v.state = "stuck"; v.t = 0; v.length = 1; }
        } else if (v.state === "stuck") { if (v.t > stuck) { v.state = "back"; v.t = 0; } }
        else v.length = 1 - v.t / 0.35;
    }

    /** One long vine goes round like a clock hand. Get clear of it, or fly over on the hook. */
    private swing(dt: number, hero: Pt, harm: (x: number, y: number) => void) {
        const s = this.sweep!;
        s.t += dt;
        const k = clamp((s.t - 0.9) / 1.45, 0, 1), u = -0.12 + k * 1.24;
        s.angle = s.way > 0 ? Math.PI * (1 - u) : Math.PI * u;
        if (s.t > 0.9 && k < 1) {
            const end = { x: this.x + Math.cos(s.angle) * ARM, y: this.y + Math.sin(s.angle) * ARM };
            if (near(hero, this, end) < 0.6) harm(end.x, end.y);
        }
        if (s.t > 2.6) this.sweep = null;
    }

    /** Marks on the floor for what's about to land. */
    drawFloor(dash: Sprite, crack: Sprite[], clock: number) {
        const line = (tx: number, ty: number, a: number) => {
            const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy) || 1;
            for (let l = 2.2; l < d; l += 0.68) put(dash, (this.x + (dx / d) * l) * TILE, (this.y + (dy / d) * l) * TILE, { angle: Math.atan2(dy, dx), alpha: a });
        };
        for (const v of this.vines) {
            if (v.state === "aim") { line(v.tx, v.ty, v.t > this.of.aim - 0.32 ? 1 : 0.45 + 0.25 * Math.sin(clock * 18)); put(crack[0], v.tx * TILE, v.ty * TILE, { alpha: clamp(v.t * 2, 0, 1) }); }
            if (v.state === "stuck" || v.state === "up") put(crack[1], v.tx * TILE, v.ty * TILE + 4);
        }
        const s = this.sweep;
        if (s && s.t < 0.95) for (let i = 0; i <= 18; i++) {
            const u = i / 18, a = s.way > 0 ? Math.PI * (1 - u) : Math.PI * u;
            if (u < s.t / 0.7) put(dash, (this.x + Math.cos(a) * ARM) * TILE, (this.y + Math.sin(a) * ARM) * TILE, { angle: a + Math.PI / 2, alpha: 0.9 });
        }
    }

    /** Everything that stands up, as pieces to sort with the rest. */
    pieces(list: { y: number; draw: () => void }[], clock: number) {
        const { art } = this;
        const arm = (tx: number, ty: number, length: number, tip: boolean, lift: number, seed: number) => {
            const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy) || 1, n = Math.max(2, Math.round(d / 0.62));
            for (let i = 2; i <= n * length; i++) {
                const t = i / n, w = Math.sin(t * 8 + clock * 3 + seed) * 0.16 * Math.sin(t * Math.PI);
                const x = this.x + dx * t - (dy / d) * w, y = this.y + dy * t + (dx / d) * w, end = tip && i >= Math.floor(n * length);
                const up = Math.sin(t * Math.PI) * lift + (end ? Math.abs(Math.sin(clock * 9)) * 3 : 0);
                list.push({ y, draw: () => put(end ? art.tip : art.knot[i % 3], x * TILE, y * TILE - up, { angle: end ? Math.sin(clock * 9) * 0.12 : i * 1.3, scale: end ? 1 : 1.05 - t * 0.35 }) });
            }
        };
        this.vines.forEach((v, i) => { if (v.length > 0) arm(v.tx, v.ty, v.length, true, 7, i * 2); });
        const s = this.sweep;
        if (s && s.t > 0.9 && s.t < 2.45) arm(this.x + Math.cos(s.angle) * ARM, this.y + Math.sin(s.angle) * ARM, 1, true, 12, 0);
        if (this.mood === "gone") return;
        const m = this.mood === "hurt" ? "hurt" : this.mood === "open" ? (this.flash > 0 ? "hurt" : "open") : this.mood === "wake" || this.vines.some((v) => v.state === "aim") || this.sweep ? "wind" : "shut";
        const j = this.shake > 0 ? rand(-4, 4) : 0, breath = 1 + Math.sin(clock * (this.mood === "asleep" ? 1.2 : 2.6)) * 0.015;
        list.push({ y: this.y + 0.9, draw: () => put(art.bramble[m], this.x * TILE + j, this.y * TILE + 30, { scale: breath, rgb: this.flash > 0 ? [0.6, 0.5, 0.6] : undefined }) });
    }
}

/** How far a point is from a line. */
function near(p: Pt, a: Pt, b: Pt) {
    const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}
