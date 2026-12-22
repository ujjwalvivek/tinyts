import { clamp, playSound, sfx } from "@ujjwalvivek/tinyts/core";
import { Cactus, Scorpion } from "../actors/desertfoes";
import { put, type Sprite } from "../art/sheet";
import { dunes } from "../songs";
import type { Told } from "../story/common";
import * as words from "../story/desert";
import { TILE } from "../world/land";
import type { Spot } from "../world/town";
import { Island } from "./island";
import { GOLD, ray } from "./stage";

/** How many ways a standing mirror can face. One of them is right. */
const STOPS = 6;
const UP = 1.55; // tiles from a mirror's foot to its glass

/** The second island: three mirrors have to pass the noon along to the temple. */
export class Desert extends Island {
    protected readonly words = words;
    protected talk(who: string, told: Told) { return words.talk(who as words.Who, told); }
    protected told(): Told { return { ...super.told(), turned: this.reached }; }
    protected tune() { return dunes(); }
    protected populate() {
        this.isle.turns ??= this.land.stones.map((_, i) => 1 + ((this.land.seed + i * 2) % (STOPS - 1)));
        this.isle.fooled ??= [];
        this.foes = this.land.slimes.map((s, i) => (i % 3 === 2 ? new Cactus(this.art.desert.cactus, s.x, s.y) : new Scorpion(this.art.desert.scorpion, s.x, s.y)));
    }

    // ── The light ─────────────────────────────────────────────────────────

    private get turns() { return this.isle.turns!; }
    /** How many mirrors the light gets through. */
    private get reached() { return this.stage < 1 ? 0 : (this.turns.findIndex((t) => t !== 0) + 4) % 4; }
    private get glass(): Spot { const s = this.town(this.land.plan.square); return { x: s.x + 2.4, y: s.y - 0.4 }; }
    /** Everywhere the light calls, ending at the temple door. */
    private get route(): Spot[] {
        const g = this.town(this.land.plan.gate);
        return [{ x: this.glass.x, y: this.glass.y - 1.2 }, ...this.land.stones.map((s) => ({ x: s.x, y: s.y - UP })), { x: g.x, y: g.y - 2 }];
    }
    /** The lines to draw: every one that lands, and then one that doesn't. */
    private *beams(): Generator<[Spot, Spot]> {
        if (this.stage < 1) return;
        const r = this.route, n = this.reached;
        for (let i = 0; i <= n; i++) {
            const a = r[i], b = r[i + 1];
            if (i < n || i === 0) yield [a, b];
            else {
                const t = Math.atan2(b.y - a.y, b.x - a.x) + (this.turns[i - 1] / STOPS) * Math.PI * 2;
                yield [a, { x: a.x + Math.cos(t) * 26, y: a.y + Math.sin(t) * 26 }];
            }
        }
        if (n === 3) yield [r[3], r[4]];
    }

    private turn(i: number) {
        if (this.stage < 1 || this.reached < i) return this.say("", words.STONE_DARK);
        if (this.stage > 1 || this.turns[i] === 0) return this.say("", words.STONE_DONE);
        const s = this.land.stones[i];
        this.turns[i] = (this.turns[i] + 1) % STOPS;
        playSound(sfx.land({ volume: 0.35 }));
        this.camera.shake(2);
        if (this.turns[i]) return;
        playSound(sfx.powerup({ volume: 0.35 }));
        this.burst(s.x, s.y - UP, 24, GOLD, 150);
        // The chart fills in along the way the light goes, so you can follow it.
        const r = this.route, a = r[i + 1], b = r[i + 2], d = Math.hypot(b.x - a.x, b.y - a.y);
        for (let k = 0; k <= d; k += 2) this.chart.reveal(a.x + ((b.x - a.x) * k) / d, a.y + UP + ((b.y - a.y) * k) / d, 3.4);
        if (this.reached === 3) { this.light(); this.say("", words.GATE_OPENS); }
        this.save();
    }

    protected look() {
        super.look();
        this.land.stones.forEach((s, i) => this.offer({ x: s.x, y: s.y + 0.4 }, 1.6, 3, () => this.turn(i)));
        this.offer(this.glass, 1.3, 2.4, () => this.say("", words.GLASS));
    }
    protected heard(who: string) {
        if (who === "finn") return this.sail();
        if (who === "ossie" && this.stage === 0) {
            this.stage = 1;
            const [a, b] = this.route, d = Math.hypot(b.x - a.x, b.y - a.y);
            for (let k = 0; k <= d; k += 2) this.chart.reveal(a.x + ((b.x - a.x) * k) / d, a.y + UP + ((b.y - a.y) * k) / d, 3.4);
            this.burst(a.x, a.y, 24, GOLD, 150);
            playSound(sfx.powerup({ volume: 0.35 }));
        }
        if (who === "tamsin" && this.stage >= 2 && !this.isle.fooled!.includes(9)) {
            if (this.oil < words.PRICE) return this.say(words.NAMES.tamsin, words.POOR);
            this.oil -= words.PRICE;
            this.isle.fooled!.push(9);
            this.hero.maxHp++;
            this.hero.hp = this.hero.maxHp;
            this.cheer();
            this.say(words.NAMES.tamsin, words.GLASS_HEART);
        }
    }

    protected live(_dt: number) {
        // Get close to a mirage and it was never there.
        this.land.mirages.forEach((m, i) => {
            if (this.isle.fooled!.includes(i) || Math.hypot(m.x - this.hero.x, m.y - this.hero.y) > 1.5) return;
            this.isle.fooled!.push(i);
            playSound(sfx.teleport({ volume: 0.12 }));
            this.burst(m.x, m.y - 0.5, 16, ["#fff8e0", "rgba(255,248,224,0)"], 60);
            this.say("", words.MIRAGE[(this.isle.fooled!.filter((k) => k < 9).length - 1) % 4]);
        });
    }

    // ── Drawing ───────────────────────────────────────────────────────────

    protected extras(stand: (p: Spot, s: Sprite, o?: object) => void) {
        const { desert, props } = this.art, r = this.route;
        this.land.stones.forEach((s, i) => {
            const a = Math.atan2(r[i + 2].y - r[i + 1].y, r[i + 2].x - r[i + 1].x) + (this.turns[i] / STOPS) * Math.PI * 2;
            // Six drawings of the mirror turning, and their reflections.
            const k = Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
            stand(s, desert.stones[[0, 1, 2, 1, 0, 3, 4, 3][k]], { flip: k > 2 && k < 6 });
        });
        stand(this.glass, desert.glass);
        this.land.mirages.forEach((m, i) => { if (!this.isle.fooled!.includes(i)) stand({ x: m.x + Math.sin(this.clock * 3 + i) * 0.05, y: m.y }, props.chests[0], { alpha: this.chart.at(m.x, m.y) * (0.72 + Math.sin(this.clock * 2.3 + i) * 0.14) }); });
    }
    protected above() {
        // Bright where you've been, and faint over blank paper.
        for (const [a, b] of this.beams()) {
            const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4), at = (k: number): Spot => ({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
            for (let k = 0; k < n; k++) {
                const p = at(k), q = at(k + 1), { x, y } = this.camera.pos;
                if (Math.abs((p.x + q.x) / 2 - x / TILE) > 18 || Math.abs((p.y + q.y) / 2 - y / TILE) > 12) continue;
                ray(p.x, p.y, q.x, q.y, 0.25 + 0.6 * clamp(this.chart.at((p.x + q.x) / 2, (p.y + q.y) / 2 + UP), 0, 1) + Math.sin(this.clock * 3 + k) * 0.05);
            }
        }
    }
    protected chartMarks(at: (p: Spot) => readonly [number, number]) {
        for (const [a, b] of this.beams()) { const [x, y] = at(a), [u, v] = at(b); ray(x / TILE, y / TILE, u / TILE, v / TILE, 0.6); }
        this.land.stones.forEach((s, i) => { if (this.chart.knows(s) || this.reached >= i) { const [x, y] = at(s); put(this.art.desert.stones[2], x, y + 3, { scale: 0.34 }); } });
    }
}
