import { clamp, drawLine, rand, vec2 } from "@ujjwalvivek/tinyts/core";
import type { DesertArt } from "../art/desert";
import { put, type Sprite } from "../art/sheet";
import { TILE } from "../world/land";
import type { Boss } from "./boss";
import { STEP, type Hero } from "./hero";
import type { Spit } from "./slimes";

// The Glass Scorpion. The sword only rings on it, but it's hollow, and the
// light from its tail heats it up as well as it does you. Send it back, and
// hold it there. In the second round it hides behind its claws until you hook
// one out of the way. In the third it goes under the sand and spins.

type Act = "beam" | "charge" | "shards" | "burrow" | "spin";
type Mood = "asleep" | "wake" | "stalk" | "aim" | "beam" | "ready" | "charge" | "stunned" | "spray" | "under" | "rise" | "spin" | "open" | "hurt" | "gone";
interface Room { x: number; y: number; w: number; h: number }
type Pt = { x: number; y: number };

const ROUNDS: { hp: number; need: number; turn: number; rest: number; acts: Act[] }[] = [
    { hp: 8, need: 1.5, turn: 0.9, rest: 1.1, acts: ["beam", "charge", "beam", "shards"] },
    { hp: 9, need: 1.7, turn: 1.1, rest: 1.7, acts: ["beam", "shards", "beam", "charge"] },
    { hp: 10, need: 1.9, turn: 1.3, rest: 0.8, acts: ["burrow", "spin", "shards", "burrow", "beam"] },
];
const LONG = 26;

export class GlassScorpion implements Boss {
    x: number;
    y: number;
    mood: Mood = "asleep";
    body = 1.75;
    round = 0;
    hp = ROUNDS[0].hp;
    /** 0 cold, 1 about to crack. */
    heat = 0;
    private t = 0;
    private step = 0;
    private flash = 0;
    private angle = Math.PI / 2;
    private vx = 0;
    private vy = 0;
    /** Seconds a claw stays pulled aside. */
    private pulled = [0, 0];
    private at: [number, number][] = [[0, 0], [0, 0]];
    /** Where the light ends, and where it goes after your shield. */
    private end: Pt | null = null;
    private bounce: Pt | null = null;
    private home: Pt;

    constructor(private art: DesertArt["boss"], private room: Room) {
        this.home = { x: room.x + room.w / 2, y: room.y + 5 };
        this.x = this.home.x;
        this.y = this.home.y;
        this.rest();
    }
    private get of() { return ROUNDS[Math.min(this.round, 2)]; }
    private get tail(): Pt { return { x: this.x, y: this.y - 2.5 }; }
    private get guarded() { return this.round === 1 && this.pulled[0] <= 0 && this.pulled[1] <= 0 && this.mood !== "stunned" && this.mood !== "open"; }
    private get down() { return this.mood === "under" || this.mood === "rise"; }

    wake() { this.mood = "wake"; this.t = 1.6; }
    solid(x: number, y: number) { return this.mood !== "gone" && !this.down && this.mood !== "charge" && Math.hypot(x - this.x, (y - this.y) * 1.45) < this.body; }

    private rest() { for (const i of [0, 1]) this.at[i] = this.clawHome(i); }
    private clawHome(i: number): [number, number] {
        const s = i ? 1 : -1;
        return this.guarded ? [this.x + s * 0.72, this.y + 1.15] : [this.x + s * 1.9, this.y + 0.75];
    }
    /** Hook a claw and it swings out of the way. */
    grip(x: number, y: number) {
        if (this.round !== 1 || this.down || this.mood === "gone" || this.mood === "open") return null;
        const i = this.at.findIndex(([a, b], k) => this.pulled[k] <= 0 && Math.hypot(a - x, b - 0.2 - y) < 0.95);
        if (i < 0) return null;
        const [a, b] = this.at[i];
        this.pulled[0] = this.pulled[1] = 6.5;
        let n = 0;
        return { x: a, y: b, big: true, pull: (u: number, v: number) => { this.at[i] = [u, v]; return ++n < 9; } };
    }
    /** A bolt of its own, sent back. */
    struck() { if (!this.guarded && this.mood !== "open") this.warm(0.3); }
    private warm(k: number) {
        this.heat += k;
        this.flash = 0.05;
    }

    hit(): "clink" | "hurt" | "round" | "dead" {
        if (this.mood !== "open") return "clink";
        this.flash = 0.1;
        if (--this.hp > 0) return "hurt";
        this.round++;
        this.heat = 0;
        if (this.round > 2) { this.mood = "gone"; return "dead"; }
        this.hp = this.of.hp;
        this.mood = "hurt";
        this.t = 1.4;
        return "round";
    }

    update(dt: number, hero: Hero, spit: (s: Spit) => void, harm: (x: number, y: number) => void, say: (what: "crack" | "zap" | "thud", x: number, y: number) => void) {
        if (this.mood === "asleep" || this.mood === "gone") return;
        const { room } = this;
        this.t -= dt;
        this.flash = Math.max(0, this.flash - dt);
        this.pulled = this.pulled.map((p) => p - dt);
        this.at.forEach((c, i) => { const h = this.clawHome(i), k = Math.min(1, dt * (this.pulled[i] > 6 ? 0 : 7)); c[0] += (h[0] - c[0]) * k; c[1] += (h[1] - c[1]) * k; });
        this.end = this.bounce = null;
        const dx = hero.x - this.x, dy = hero.y - this.y, d = Math.hypot(dx, dy) || 1;
        const keep = () => { this.x = clamp(this.x, room.x + 2.4, room.x + room.w - 2.4); this.y = clamp(this.y, room.y + 3, room.y + room.h - 2); };
        const touch = (r: number) => { if (Math.hypot(dx, dy * 1.3) < r) harm(this.x, this.y); };
        const toHero = Math.atan2(hero.y - 0.3 - this.tail.y, hero.x - this.tail.x);

        switch (this.mood) {
            case "wake": case "hurt":
                if (this.t <= 0) { this.mood = "stalk"; this.t = 0.8; }
                return;
            case "stalk":
                // Keeps its distance, sidling.
                this.x += ((d > 7 ? dx / d : d < 5 ? -dx / d : 0) * 1.6 + Math.sin(this.step * 2.1) * 0.9) * dt;
                this.y += ((this.home.y - this.y) * 0.7) * dt;
                keep();
                touch(1.9);
                if (this.t > 0) return;
                this.start(this.of.acts[this.step++ % this.of.acts.length], hero, spit, toHero);
                return;
            case "aim":
                this.angle = toHero;
                if (this.t <= 0) { this.mood = "beam"; this.t = 2.4; say("zap", this.tail.x, this.tail.y); }
                return;
            case "beam": {
                const off = Math.atan2(Math.sin(toHero - this.angle), Math.cos(toHero - this.angle));
                this.angle += clamp(off, -this.of.turn * dt, this.of.turn * dt);
                if (this.light(dt, hero, harm, say)) return;
                this.heat = Math.max(0, this.heat - (this.bounce ? 0 : dt * 0.08));
                if (this.t <= 0) this.back();
                return;
            }
            case "spin": {
                const s = Math.sign(this.vx) || 1;
                // Meet it with the shield and it catches there.
                if (this.vy <= 0) this.angle += s * dt * 2.3;
                if (this.light(dt, hero, harm, say)) return;
                if (this.bounce && this.vy <= 0 && this.vy > -1) { this.vy = 1.7; this.t = Math.max(this.t, 1.8); }
                this.vy = this.vy > 0 ? (this.vy - dt > 0 ? this.vy - dt : -2) : this.vy;
                if (this.t <= 0) this.back();
                return;
            }
            case "ready":
                this.vx = dx / d; this.vy = dy / d;
                if (this.t <= 0) { this.mood = "charge"; this.t = 1.3; }
                return;
            case "charge": {
                const bx = this.x, by = this.y;
                this.x += this.vx * 12 * dt;
                this.y += this.vy * 12 * dt;
                keep();
                touch(1.75);
                if (this.t <= 0 || Math.hypot(this.x - bx, this.y - by) < 12 * dt * 0.75) { this.mood = "stunned"; this.t = 1.3; say("thud", this.x, this.y); }
                return;
            }
            case "stunned": case "spray":
                if (this.t <= 0) this.back();
                return;
            case "under":
                this.x += clamp(dx, -5.4 * dt, 5.4 * dt);
                this.y += clamp(dy, -5.4 * dt, 5.4 * dt);
                keep();
                if (this.t <= 0) { this.mood = "rise"; this.t = 0.6; }
                return;
            case "rise":
                if (this.t > 0) return;
                say("thud", this.x, this.y);
                touch(2.2);
                this.mood = "stunned";
                this.t = 0.7;
                return;
            case "open":
                this.heat = clamp(this.t / 4.6, 0, 1);
                if (this.t <= 0) { this.heat = 0; this.back(); }
        }
    }
    private back() { this.mood = "stalk"; this.t = this.of.rest; this.rest(); }
    private start(a: Act, hero: Pt, spit: (s: Spit) => void, to: number) {
        if (a === "beam") { this.mood = "aim"; this.t = 1; this.angle = to; }
        if (a === "charge") { this.mood = "ready"; this.t = 0.75; }
        if (a === "burrow") { this.mood = "under"; this.t = 1.7; }
        if (a === "spin") { this.mood = "spin"; this.t = 3.6; this.vx = hero.x < this.x ? 1 : -1; this.vy = 0; this.angle = to + Math.PI; }
        if (a === "shards") {
            this.mood = "spray"; this.t = 1.2;
            const o = this.tail, n = 5 + this.round * 2, b = Math.atan2(hero.y - 0.3 - o.y, hero.x - o.x);
            for (let i = 0; i < n; i++) { const q = b + (i - (n - 1) / 2) * 0.24; spit({ x: o.x + Math.cos(q) * 0.8, y: o.y + Math.sin(q) * 0.8, vx: Math.cos(q) * 6.4, vy: Math.sin(q) * 6.4, from: this, back: false, t: 0, light: true }); }
        }
    }

    /** Shine along angle. Returns true when it has cooked itself. */
    private light(dt: number, hero: Hero, harm: (x: number, y: number) => void, say: (what: "crack", x: number, y: number) => void): boolean {
        const o = this.tail, c = Math.cos(this.angle), s = Math.sin(this.angle), { room } = this;
        const hx = hero.x - o.x, hy = hero.y - 0.3 - o.y, along = hx * c + hy * s, off = Math.abs(hx * s - hy * c);
        let l = LONG;
        while (l > 1 && !(o.x + c * l > room.x && o.x + c * l < room.x + room.w && o.y + s * l > room.y - 1 && o.y + s * l < room.y + room.h)) l -= 0.5;
        this.end = { x: o.x + c * l, y: o.y + s * l };
        if (along < 0 || off > 0.55) return false;
        if (!hero.covers(o.x, o.y)) { harm(o.x, o.y); return false; }
        this.end = { x: hero.x, y: hero.y - 0.35 };
        // It leaves the shield the way you're facing, and near enough is good enough.
        const [fx, fy] = STEP[hero.dir], bx = this.x - hero.x, by = this.y - hero.y, d = Math.hypot(bx, by) || 1;
        if ((bx * fx + by * fy) / d < 0.7) { this.bounce = { x: hero.x + fx * 12, y: hero.y + fy * 12 }; return false; }
        if (this.guarded) { this.bounce = { x: this.x - bx * 0.12, y: this.y + 1.1 }; return false; }
        this.bounce = { x: this.x, y: this.y - 0.4 };
        this.warm(dt / this.of.need);
        if (this.heat < 1) return false;
        this.mood = "open";
        this.t = 4.6;
        this.end = this.bounce = null;
        say("crack", this.x, this.y - 0.4);
        return true;
    }

    drawFloor(_dash: Sprite, crack: Sprite[], clock: number) {
        if (!this.down) return;
        put(crack[this.mood === "rise" ? 1 : 0], this.x * TILE, this.y * TILE, { scale: this.mood === "rise" ? 3 : 1.8 + Math.sin(clock * 20) * 0.15, alpha: this.mood === "rise" ? 1 : 0.7 });
    }
    pieces(list: { y: number; draw: () => void }[], clock: number) {
        if (this.mood === "gone" || this.down) return;
        const { art } = this, hot = this.flash > 0, x = this.x * TILE, y = this.y * TILE;
        const shake = this.mood === "ready" || this.mood === "wake" ? rand(-2.5, 2.5) : 0, breath = Math.sin(clock * 2.4) * 1.5;
        const rgb: [number, number, number] | undefined = hot ? [1.25, 1.1, 0.85] : undefined;
        const body = this.mood === "open" ? art.open : this.mood === "hurt" ? art.hurt : art.body[Math.min(3, Math.floor(this.heat * 4))];
        list.push({ y: this.y - 0.5, draw: () => {
            // The tail goes up behind and hangs over.
            const limp = this.mood === "open" || this.mood === "stunned";
            for (let i = 0; i < 5; i++) { const t = i / 4; put(art.bead, x + shake + Math.sin(t * 2.4 + clock * 1.4) * 5 + (limp ? t * 34 : 0), y - 46 - t * (limp ? 6 : 30) + breath, { scale: 1.1 - t * 0.25, rgb }); }
            put(art.sting[this.mood === "aim" || this.mood === "beam" || this.mood === "spin" || this.mood === "spray" ? 1 : 0], this.tail.x * TILE + (limp ? 46 : 0), this.tail.y * TILE + (limp ? 30 : 0), { angle: limp ? 1 : this.mood === "aim" || this.mood === "beam" ? this.angle - Math.PI / 2 : 0 });
        } });
        list.push({ y: this.y + 0.3, draw: () => put(body, x + shake, y + 30 + breath * 0.5, { rgb }) });
        this.at.forEach(([a, b], i) => {
            if (this.round > 1) return;
            const o = Math.sin(clock * 3 + i) > 0.3 || this.mood === "ready";
            list.push({ y: b + 0.35, draw: () => put(art.claws[o ? 1 : 0], a * TILE + (i ? -14 : 14) + shake, b * TILE + 10, { flip: !i, scale: 1.1 }) });
        });
    }
    /** The light itself, over everything. */
    glow(clock: number) {
        const o = this.tail, l = (p: Pt, q: Pt, w: number, c: string) => drawLine(vec2(p.x * TILE, p.y * TILE), vec2(q.x * TILE, q.y * TILE), c, w);
        if (this.mood === "aim") { const f = 0.35 + 0.35 * Math.sin(clock * 26); l(o, { x: o.x + Math.cos(this.angle) * 16, y: o.y + Math.sin(this.angle) * 16 }, 2, `rgba(200,64,47,${f})`); }
        const thick = (p: Pt, q: Pt) => { const w = 1 + Math.sin(clock * 40) * 0.08; l(p, q, 30 * w, "rgba(243,191,74,.2)"); l(p, q, 17 * w, "rgba(243,191,74,.45)"); l(p, q, 7, "rgba(255,249,224,.95)"); };
        if (this.end) thick(o, this.end);
        if (this.end && this.bounce) thick(this.end, this.bounce);
    }
}
