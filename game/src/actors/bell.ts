import { clamp, drawLine, rand, vec2 } from "@ujjwalvivek/tinyts/core";
import { put, type Sprite } from "../art/sheet";
import type { SnowArt } from "../art/snow";
import { TILE } from "../world/land";
import type { Boss } from "./boss";
import type { Hero } from "./hero";

// The Frozen Bell. It hangs in the dark over a frozen floor, and it's one lump
// of ice. Fires melt it, but every time it tolls the ring puts them out. Get
// enough of them burning at once and the ice goes. From the second round it
// stays up on its chain until you hook the clapper and drag it down.

type Act = "toll" | "drop" | "icicles";
type Mood = "asleep" | "wake" | "hang" | "wind" | "over" | "fall" | "stuck" | "thaw" | "bare" | "pulled" | "open" | "hurt" | "gone";
interface Room { x: number; y: number; w: number; h: number }
interface Fire { x: number; y: number; /** Seconds it has left. */ left: number }
interface Ring { x: number; y: number; r: number }

const ROUNDS: { hp: number; need: number; rest: number; acts: Act[] }[] = [
    { hp: 8, need: 2, rest: 2.6, acts: ["icicles", "toll"] },
    { hp: 9, need: 3, rest: 2.3, acts: ["drop", "icicles", "toll"] },
    { hp: 10, need: 4, rest: 2.1, acts: ["drop", "icicles", "drop", "toll"] },
];
const BURN = 16;

export class FrozenBell implements Boss {
    x: number;
    y: number;
    mood: Mood = "asleep";
    body = 1.7;
    round = 0;
    hp = ROUNDS[0].hp;
    /** 1 all ice, 0 none. */
    ice = 1;
    readonly fires: Fire[];
    private t = 0;
    private step = 0;
    /** How far up it is, in pixels. */
    private up = 60;
    private swing = 0;
    private flash = 0;
    private rings: Ring[] = [];
    private falls: { x: number; y: number; t: number }[] = [];
    private home: { x: number; y: number };

    constructor(private art: SnowArt, private room: Room) {
        this.home = { x: room.x + room.w / 2, y: room.y + 6.6 };
        this.x = this.home.x;
        this.y = this.home.y;
        this.fires = [[6, 3], [18, 3], [6, 10.6], [18, 10.6]].map(([x, y]) => ({ x: room.x + x, y: room.y + y, left: 0 }));
    }
    private get of() { return ROUNDS[Math.min(this.round, 2)]; }
    private get lit() { return this.fires.filter((f) => f.left > 0).length; }
    private get low() { return this.up < 12; }

    wake() { this.mood = "wake"; this.t = 1.6; this.swing = 1; }
    solid(x: number, y: number) {
        if (this.mood === "gone") return false;
        return this.fires.some((f) => Math.abs(f.x - x) < 0.42 && Math.abs(f.y - y) < 0.36) || (this.low && this.mood !== "fall" && Math.hypot(x - this.x, (y - this.y) * 1.5) < this.body);
    }
    /** Fire from the lantern got here. */
    burn(x: number, y: number) {
        let hit = false;
        for (const f of this.fires) if (Math.hypot(f.x - x, f.y - y) < 0.95) { hit ||= f.left < BURN - 1; f.left = BURN; }
        return hit;
    }
    lights() { return [...this.fires.filter((f) => f.left > 0).map((f) => ({ x: f.x, y: f.y - 0.6, r: 4.6 * clamp(f.left / 2, 0.35, 1) })), { x: this.x, y: this.y - 1 - this.up / TILE, r: ["open", "bare", "pulled"].includes(this.mood) ? 3.4 : 1.7 }]; }

    /** Bare of ice, its clapper hangs down where a hook can get it. */
    grip(x: number, y: number) {
        if (this.mood !== "bare" || Math.hypot(this.x - x, this.y - 0.2 - y) > 1.3) return null;
        let n = 0;
        // Once you've got it, it's coming down.
        this.mood = "pulled";
        return { x: this.x, y: this.y, big: true, pull: () => ++n < 7 };
    }
    private fallOpen() { this.mood = "open"; this.t = 5; this.up = 0; }

    hit(): "clink" | "hurt" | "round" | "dead" {
        if (this.mood !== "open") return "clink";
        this.flash = 0.1; this.swing = 0.6;
        if (--this.hp > 0) return "hurt";
        this.round++;
        for (const f of this.fires) f.left = 0;
        if (this.round > 2) { this.mood = "gone"; return "dead"; }
        this.hp = this.of.hp;
        this.mood = "hurt"; this.t = 1.5; this.ice = 1; this.step = 0;
        return "round";
    }

    update(dt: number, hero: Hero, _spit: unknown, harm: (x: number, y: number) => void, say: (what: "crack" | "zap" | "thud", x: number, y: number) => void) {
        if (this.mood === "asleep" || this.mood === "gone") return;
        const { room } = this;
        this.t -= dt;
        this.flash = Math.max(0, this.flash - dt);
        this.swing *= 1 - dt * 0.9;
        for (const f of this.fires) f.left = Math.max(0, f.left - dt);
        for (const q of this.rings) {
            const was = q.r;
            q.r += dt * 7.5;
            const d = Math.hypot(hero.x - q.x, (hero.y - q.y) * 1.15);
            // Behind the shield it goes round you.
            if (d > was - 0.35 && d < q.r + 0.1 && hero.safe <= 0) harm(q.x, q.y);
            for (const f of this.fires) { const e = Math.hypot(f.x - q.x, (f.y - q.y) * 1.15); if (e > was && e <= q.r) f.left = 0; }
        }
        this.rings = this.rings.filter((q) => q.r < 17);
        for (const f of this.falls) { const was = f.t; f.t -= dt; if (was > 0 && f.t <= 0) { say("thud", f.x, f.y); if (Math.hypot(hero.x - f.x, hero.y - f.y) < 0.85) harm(f.x, f.y - 0.5); } }
        this.falls = this.falls.filter((f) => f.t > -0.35);

        const rise = (to: number, v = 90) => { this.up += clamp(to - this.up, -v * dt, v * dt); };
        const melting = this.lit >= this.of.need && ["hang", "wind", "over", "stuck"].includes(this.mood);
        if (melting) { this.ice -= dt / 1.5; if (this.ice <= 0) { this.ice = 0; this.mood = "thaw"; this.t = 0.7; say("crack", this.x, this.y - 1); return; } }
        else if (this.ice > 0 && this.ice < 1 && this.mood !== "thaw") this.ice = Math.min(1, this.ice + dt * 0.05);

        switch (this.mood) {
            case "wake": case "hurt":
                rise(60);
                if (this.t <= 0) { this.mood = "hang"; this.t = 2; }
                return;
            case "hang": {
                rise(60);
                // Drifts back to the middle, chain creaking.
                this.x += (this.home.x + Math.sin(this.step + this.t) * 1.5 - this.x) * dt * 1.4; this.y += (this.home.y - this.y) * dt * 1.4;
                if (this.t > 0) return;
                const a = this.of.acts[this.step++ % this.of.acts.length];
                if (a === "toll") { this.mood = "wind"; this.t = 1.2; }
                if (a === "drop") { this.mood = "over"; this.t = 1.7; }
                if (a === "icicles") {
                    this.t = this.of.rest;
                    for (let i = 0; i < 4 + this.round * 2; i++) { const k = i ? 3.4 : 0; this.falls.push({ x: clamp(hero.x + rand(-k, k), room.x + 1, room.x + room.w - 1), y: clamp(hero.y + rand(-k, k), room.y + 1, room.y + room.h - 1), t: 1 + i * 0.16 }); }
                }
                return;
            }
            case "wind":
                this.swing = Math.sin(this.t * 14) * (1.3 - this.t) * 0.5;
                if (this.t > 0) return;
                this.rings.push({ x: this.x, y: this.y, r: 0.6 });
                // By the last round it's found out about echoes.
                if (this.round === 2) this.rings.push({ x: this.x, y: this.y, r: -5 });
                this.swing = 0.7;
                say("zap", this.x, this.y - 1);
                this.mood = "hang"; this.t = this.of.rest + 1.4;
                return;
            case "over":
                // Follows you about up there. The shadow gives it away.
                rise(120, 160);
                if (this.t > 0.45) { this.x += clamp(hero.x - this.x, -5 * dt, 5 * dt); this.y += clamp(hero.y - this.y, -5 * dt, 5 * dt); }
                this.x = clamp(this.x, room.x + 2.2, room.x + room.w - 2.2); this.y = clamp(this.y, room.y + 2.2, room.y + room.h - 1.6);
                if (this.t <= 0) this.mood = "fall";
                return;
            case "fall":
                this.up -= dt * 620;
                if (this.up > 0) return;
                this.up = 0;
                say("crack", this.x, this.y);
                if (Math.hypot(hero.x - this.x, (hero.y - this.y) * 1.3) < 2) harm(this.x, this.y);
                this.swing = 0.4;
                this.mood = "stuck"; this.t = 1.5;
                return;
            case "stuck":
                if (this.t <= 0) { this.mood = "hang"; this.t = this.of.rest; }
                return;
            case "thaw":
                if (this.t > 0) return;
                if (this.round === 0) { this.fallOpen(); say("thud", this.x, this.y); } else { this.mood = "bare"; this.t = 8; }
                return;
            case "bare":
                rise(58);
                this.swing = Math.sin(this.t * 3) * 0.12;
                this.x += (this.home.x - this.x) * dt * 1.4; this.y += (this.home.y - this.y) * dt * 1.4;
                if (this.t <= 0) { this.ice = 0.6; this.mood = "hang"; this.t = 1; }
                return;
            case "pulled":
                rise(0, 170);
                this.swing = 0.5;
                if (this.up <= 0) { this.fallOpen(); say("crack", this.x, this.y); }
                return;
            case "open":
                if (this.t <= 0) { this.ice = 0.8; this.mood = "hang"; this.t = 1; }
        }
    }

    drawFloor(_dash: Sprite, crack: Sprite[], clock: number) {
        const x = this.x * TILE, y = this.y * TILE;
        put(crack[0], x, y, { scale: 2.6 - this.up / 110, alpha: this.mood === "over" || this.mood === "fall" ? 0.55 + Math.sin(clock * 18) * 0.2 : 0.25 });
        for (const f of this.falls) if (f.t > 0) put(crack[0], f.x * TILE, f.y * TILE, { scale: 1.25 - f.t * 0.5, alpha: 0.75 });
    }
    pieces(list: { y: number; draw: () => void }[], clock: number) {
        const { art } = this;
        for (const f of this.fires) list.push({ y: f.y + 0.2, draw: () => put(f.left > 0 ? art.brazier.on[Math.floor(clock * 7 + f.x) % 2] : art.brazier.off, f.x * TILE, f.y * TILE + 6, { alpha: 1 }) });
        for (const f of this.falls) list.push({ y: f.y, draw: () => put(art.icicle, f.x * TILE, f.y * TILE - Math.max(0, f.t) * 420, { alpha: f.t < 0 ? 1 + f.t / 0.35 : f.t < 0.6 ? 1 : 0 }) });
        if (this.mood === "gone") return;
        const x = this.x * TILE, y = this.y * TILE - this.up, shake = this.mood === "wake" || this.mood === "thaw" ? rand(-2.5, 2.5) : 0, a = this.swing * Math.sin(clock * 8) * 0.35;
        const rgb: [number, number, number] | undefined = this.flash > 0 ? [1.3, 1.15, 0.85] : undefined;
        const s = this.mood === "open" ? art.bell.open : this.mood === "hurt" ? art.bell.hurt : this.mood === "wind" ? art.bell.ring : art.bell.body[Math.ceil(clamp(this.ice, 0, 1) * 3)];
        list.push({ y: this.y + 0.4, draw: () => {
            for (let i = 0; i < 22 && this.mood !== "open"; i++) put(art.bell.link, x - a * i * 4, y - 112 - i * 18, { angle: i % 2 ? 0 : 0.1 });
            if (this.ice <= 0 && this.mood !== "open") put(art.bell.clapper, x + a * 26, y + 4, { angle: -a * 2 });
            put(s, x + shake, y + (this.low ? 12 : 0), { angle: this.mood === "open" ? 0.12 + a * 0.3 : a, rgb });
        } });
    }
    glow(clock: number) {
        for (const q of this.rings) if (q.r > 0) for (const [w, o] of [[10, 0.25], [4, 0.85]]) {
            const n = 44, k = clamp((17 - q.r) / 6, 0, 1) * o;
            for (let i = 0; i < n; i++) {
                const p = (j: number) => { const b = (j / n) * Math.PI * 2, r = q.r + Math.sin(j * 5 + clock * 20) * 0.05; return vec2((q.x + Math.cos(b) * r) * TILE, (q.y + (Math.sin(b) * r) / 1.15) * TILE); };
                drawLine(p(i), p(i + 1), `rgba(214,236,244,${k})`, w);
            }
        }
    }
}
