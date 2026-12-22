import { clamp, drawLine, rand, vec2 } from "@ujjwalvivek/tinyts/core";
import type { DrownedArt } from "../art/ebb";
import { INK } from "../art/ink";
import { put, type Sprite } from "../art/sheet";
import type { SnowArt } from "../art/snow";
import { TILE } from "../world/land";
import type { Boss } from "./boss";
import type { Hero } from "./hero";
import type { Spit } from "./slimes";

// Old Low. It lives in the pool at the bottom, and it only came up to look at
// the lights. Everything you've picked up on the way matters here, one thing a round:
// first hook its lure when it gets it caught on the bank, then send its own light
// back at it, then light the braziers and let it come and look.

type Act = "wave" | "snap" | "shine";
type Mood = "asleep" | "wake" | "lurk" | "rear" | "dive" | "jaws" | "snag" | "shine" | "pulled" | "gaze" | "open" | "hurt" | "gone";
interface Room { x: number; y: number; w: number; h: number }
interface Wave { y: number; /** Where the gap is, and how wide. */ gap: number; wide: number }

const ROUNDS: { hp: number; rest: number; acts: Act[] }[] = [
    { hp: 15, rest: 1.5, acts: ["wave", "snap"] },
    { hp: 17, rest: 1.3, acts: ["wave", "shine", "wave", "shine"] },
    { hp: 19, rest: 1.1, acts: ["wave", "snap", "wave", "shine"] },
];
const BURN = 20;

export class OldLow implements Boss {
    mood: Mood = "asleep";
    body = 2.6;
    round = 0;
    hp = ROUNDS[0].hp;
    readonly fires: { x: number; y: number; left: number }[];
    private px: number;
    private readonly bank: number;
    private t = 0;
    private step = 0;
    private flash = 0;
    /** How far out of the water, 0 to 1. */
    private out = 0;
    private waves: Wave[] = [];
    /** Where it means to bite. */
    private aim = { x: 0, y: 0 };
    private shots = 0;
    /** Its own light, sent back this round. */
    private taken = 0;
    private lure = { x: 0, y: 0 };

    constructor(private art: DrownedArt, private snow: SnowArt, private room: Room) {
        this.px = room.x + room.w / 2;
        this.bank = room.y + 6.2;
        this.lure = { x: this.px, y: this.bank - 3 };
        this.fires = [[7.5, 10.4], [16.5, 10.4]].map(([x, y]) => ({ x: room.x + x, y: room.y + y, left: 0 }));
    }
    private get of() { return ROUNDS[Math.min(this.round, 2)]; }
    /** Once it's over, this is where the way out is. */
    get x() { return this.mood === "gone" ? this.room.x + this.room.w / 2 : this.px; }
    get y() { return this.mood === "gone" ? this.room.y + 9 : this.mood === "open" ? this.bank : this.bank - 0.6; }
    private get lit() { return this.fires.filter((f) => f.left > 0).length; }

    wake() { this.mood = "wake"; this.t = 2; }
    solid(x: number, y: number) {
        if (this.mood === "gone") return false;
        return this.fires.some((f) => Math.abs(f.x - x) < 0.42 && Math.abs(f.y - y) < 0.36) || (this.out > 0.4 && Math.abs(x - this.px) < 3.4 && y < this.bank + (this.mood === "open" ? 0.5 : -0.1));
    }
    burn(x: number, y: number) {
        let hit = false;
        for (const f of this.fires) if (Math.hypot(f.x - x, f.y - y) < 0.95) { hit ||= f.left < BURN - 1; f.left = BURN; }
        return hit;
    }
    lights() {
        const out = this.fires.filter((f) => f.left > 0).map((f) => ({ x: f.x, y: f.y - 0.6, r: 4.4 * clamp(f.left / 2, 0.35, 1) }));
        out.push({ ...this.lure, r: this.mood === "open" || this.mood === "wake" ? 4.6 : this.round === 2 ? 2 : 3.2 });
        // You can just about see it when it's up.
        if (this.out > 0.5) out.push({ x: this.px, y: this.bank - 2, r: this.mood === "open" || this.mood === "rear" ? 4.2 : 2.7 });
        // Small things in the water light up when it moves.
        for (const w of this.waves) for (let x = 2; x < this.room.w; x += 2.6) if (!this.misses(w, this.room.x + x)) out.push({ x: this.room.x + x, y: w.y, r: 1.5 });
        return out;
    }
    private misses(w: Wave, x: number) { return Math.abs(x - w.gap) < w.wide / 2; }

    /** The lure's line, caught round the edge of the pool. */
    grip(x: number, y: number) {
        if (this.mood !== "snag" || Math.hypot(this.lure.x - x, this.lure.y - 0.2 - y) > 1.1) return null;
        let n = 0;
        this.mood = "pulled"; this.t = 0.4;
        return { ...this.lure, big: true, pull: () => ++n < 5 };
    }
    struck() {
        if (this.round !== 1 || !["lurk", "shine", "rear"].includes(this.mood)) return;
        this.flash = 0.15;
        if (++this.taken >= 3) this.fall(5.2);
    }
    private fall(t: number) { this.mood = "open"; this.t = t; this.taken = 0; this.shots = 0; this.waves = []; }

    hit(): "clink" | "hurt" | "round" | "dead" {
        if (this.mood !== "open") return "clink";
        this.flash = 0.1;
        if (--this.hp > 0) return "hurt";
        this.round++;
        for (const f of this.fires) f.left = 0;
        this.waves = [];
        if (this.round > 2) { this.mood = "gone"; this.flash = 0; this.lure = { x: this.room.x + this.room.w / 2, y: this.bank - 3 }; return "dead"; }
        this.hp = this.of.hp; this.step = 0;
        this.mood = "hurt"; this.t = 1.6;
        return "round";
    }

    update(dt: number, hero: Hero, spit: (s: Spit) => void, harm: (x: number, y: number) => void, say: (what: "crack" | "zap" | "thud", x: number, y: number) => void) {
        if (this.mood === "asleep" || this.mood === "gone") return;
        const { room, bank } = this;
        this.t -= dt;
        this.flash = Math.max(0, this.flash - dt);
        for (const f of this.fires) f.left = Math.max(0, f.left - dt);
        for (const w of this.waves) {
            const was = w.y;
            w.y += dt * 6.2;
            if (hero.y > was - 0.45 && hero.y < w.y + 0.3 && !this.misses(w, hero.x)) harm(hero.x, w.y - 1.5);
            for (const f of this.fires) if (f.y > was && f.y <= w.y && !this.misses(w, f.x)) f.left = 0;
        }
        this.waves = this.waves.filter((w) => w.y < room.y + room.h + 0.6);

        const show = (to: number, v = 1.6) => { this.out += clamp(to - this.out, -v * dt, v * dt); };
        const drift = (to: number, v: number) => { this.px += clamp(clamp(to, room.x + 8.4, room.x + room.w - 8.4) - this.px, -v * dt, v * dt); };
        // The lure swings about over its head unless it has other plans.
        const rest = { x: this.px + Math.sin(this.t * 1.3 + this.step) * 0.9, y: bank - 3.6 + Math.sin(this.t * 2.1) * 0.25 }, ease = Math.min(1, dt * 5);
        if (!["dive", "jaws", "snag", "pulled"].includes(this.mood)) { this.lure.x += (rest.x - this.lure.x) * ease; this.lure.y += (rest.y - this.lure.y) * ease; }

        if (this.round === 2 && this.lit === 2 && ["lurk", "rear", "shine"].includes(this.mood)) { this.mood = "gaze"; this.t = 1.1; this.shots = 0; this.waves = []; }
        switch (this.mood) {
            case "wake": case "hurt":
                show(this.mood === "wake" ? 1 : 0.55);
                if (this.t <= 0) { this.mood = "lurk"; this.t = 1.2; }
                return;
            case "lurk": {
                show(0.62); drift(hero.x, 3);
                if (this.t > 0) return;
                const a = this.of.acts[this.step++ % this.of.acts.length];
                if (a === "wave") { this.mood = "rear"; this.t = 1; }
                if (a === "snap") { this.mood = "dive"; this.t = 1.7; }
                if (a === "shine") { this.mood = "shine"; this.shots = 2 + this.round; this.t = 0.8; }
                return;
            }
            case "rear":
                show(1, 3);
                if (this.t > 0) return;
                this.wash(hero.x);
                if (this.round) this.wash(hero.x + rand(-6, 6), 2.6);
                say("thud", this.px, bank);
                this.mood = "lurk"; this.t = this.of.rest + 1;
                return;
            case "shine":
                show(0.75); drift(hero.x, 1.5);
                if (this.t > 0) return;
                if (this.shots-- <= 0) { this.mood = "lurk"; this.t = this.of.rest; return; }
                {
                    const dx = hero.x - this.lure.x, dy = hero.y - 0.35 - this.lure.y, d = Math.hypot(dx, dy) || 1;
                    spit({ x: this.lure.x, y: this.lure.y, vx: (dx / d) * 7, vy: (dy / d) * 7, from: this.lure, back: false, t: 0, light: true });
                }
                this.t = 0.75;
                return;
            case "dive": {
                // Only the lure left, going for a walk. It stops just before the teeth.
                show(0, 2.4); drift(hero.x, 6);
                if (this.t > 0.5) { this.aim = { x: clamp(hero.x, this.px - 3, this.px + 3), y: clamp(hero.y, bank + 0.8, bank + 3) }; }
                this.lure.x += (this.aim.x - this.lure.x) * ease; this.lure.y += (this.aim.y - 0.6 - this.lure.y) * ease;
                if (this.t > 0) return;
                this.mood = "jaws"; this.t = 0.45;
                say("crack", this.aim.x, this.aim.y);
                if (Math.hypot(hero.x - this.aim.x, hero.y - this.aim.y) < 1.9) harm(this.aim.x, this.aim.y - 1);
                return;
            }
            case "jaws":
                show(1, 9);
                if (this.t > 0) return;
                // Bites its own line, in the first round. Everybody has off days.
                if (this.round === 0) { this.mood = "snag"; this.t = 3.6; } else { this.mood = "lurk"; this.t = this.of.rest; }
                return;
            case "snag":
                show(0.5);
                this.lure.x = this.aim.x + Math.sin(this.t * 22) * 0.08; this.lure.y = this.aim.y;
                if (this.t <= 0) { this.mood = "lurk"; this.t = this.of.rest; }
                return;
            case "pulled":
                show(1, 4);
                if (this.t <= 0) { this.fall(5); say("crack", this.px, bank); }
                return;
            case "gaze":
                show(0.9); drift(room.x + room.w / 2, 5);
                if (this.t <= 0) { this.fall(6); say("thud", this.px, bank); }
                return;
            case "open":
                show(1);
                if (this.t <= 0) { this.mood = "lurk"; this.t = 1; for (const f of this.fires) f.left = 0; }
        }
    }
    private wash(near: number, back = 0) {
        const { room } = this;
        this.waves.push({ y: this.bank - 0.4 - back * 2, gap: clamp(near + rand(3, 6) * (rand(0, 1) < 0.5 ? -1 : 1), room.x + 3.5, room.x + room.w - 3.5), wide: 4.6 - this.round * 0.5 });
    }

    drawFloor(_dash: Sprite, crack: Sprite[], clock: number) {
        if (this.mood === "dive" || this.mood === "jaws") put(crack[0], this.aim.x * TILE, this.aim.y * TILE, { scale: this.t < 0.5 ? 1.9 : 1.2, alpha: this.t < 0.5 ? 0.5 + Math.sin(clock * 24) * 0.25 : 0.25 });
    }
    pieces(list: { y: number; draw: () => void }[], clock: number) {
        const { art, room } = this, gone = this.mood === "gone", up = gone ? 0.72 : this.out, x = (gone ? room.x + room.w / 2 : this.px) * TILE;
        for (const f of this.fires) list.push({ y: f.y + 0.2, draw: () => put(gone || f.left > 0 ? this.snow.brazier.on[Math.floor(clock * 7 + f.x) % 2] : this.snow.brazier.off, f.x * TILE, f.y * TILE + 6) });
        for (const w of this.waves) for (let i = 0.7; i < room.w; i += 1.25) if (!this.misses(w, room.x + i) && w.y > this.bank - 0.5) list.push({ y: w.y, draw: () => put(art.foam, (room.x + i) * TILE, w.y * TILE + 4 + Math.sin(clock * 9 + i) * 3, { flip: Math.floor(i) % 2 === 0 }) });
        const line = () => {
            // Up from the top of its head, then over and down to the light.
            const lx = this.lure.x * TILE, ly = this.lure.y * TILE + (gone ? Math.sin(clock * 1.4) * 6 : 0), ax = x, ay = this.bank * TILE - 132 + (1 - up) * 70, top = Math.min(ay, ly) - 64;
            let ox = ax, oy = ay;
            for (let i = 1; i <= 9; i++) { const t = i / 9, u = 1 - t, qx = u * u * ax + 2 * u * t * (ax * 0.7 + lx * 0.3) + t * t * lx, qy = u * u * ay + 2 * u * t * top + t * t * (ly - 14); drawLine(vec2(ox, oy), vec2(qx, qy), INK, 5); ox = qx; oy = qy; }
            put(this.round === 2 && this.mood !== "open" && !gone ? art.lure.off : art.lure.on, lx, ly, { scale: 0.9 + Math.sin(clock * 5) * 0.05, rgb: this.flash > 0 ? [1.4, 1.2, 0.9] : undefined });
        };
        if (up > 0.02) list.push({ y: this.bank - 0.7, draw: () => {
            const s = art.low[gone ? "content" : this.mood === "open" ? "dazed" : this.mood === "rear" || this.mood === "wake" ? "rear" : this.mood === "jaws" ? "snap" : "lurk"];
            // The water hides whatever hasn't come up yet.
            const y = this.bank * TILE + (this.mood === "open" ? 14 : this.mood === "jaws" ? 24 : -4) + (1 - up) * 70 + Math.sin(clock * 1.6) * 3;
            put(s, x + (this.mood === "hurt" ? rand(-3, 3) : 0), y, { alpha: clamp(up * 2.4, 0, 1), scale: 0.86, rgb: this.flash > 0 ? [1.3, 1.15, 0.85] : undefined });
        } });
        list.push({ y: this.mood === "snag" ? this.lure.y : this.bank + 6, draw: line });
    }
    glow() {}
}
