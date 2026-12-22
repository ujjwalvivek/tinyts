import { playSound, sfx } from "@ujjwalvivek/tinyts/core";
import { Frostling, Snowman } from "../actors/snowfoes";
import { put, type Sprite } from "../art/sheet";
import { hush } from "../songs";
import type { Told } from "../story/common";
import * as words from "../story/snow";
import type { Spot } from "../world/town";
import { VIEW } from "../ui";
import { Island } from "./island";
import { GOLD } from "./stage";

/** Seconds a burning stick lasts. */
const BURN = 24;

/** The third island: carry a flame from the big fire to four braziers before it goes out. */
export class Snow extends Island {
    protected readonly words = words;
    protected woke = ["You wake up by the big fire, with a blanket on. Nobody's saying whose blanket."];
    /** What's left of the stick you're carrying. */
    private stick = 0;
    protected talk(who: string, told: Told) { return words.talk(who as words.Who, told); }
    protected told(): Told { return { ...super.told(), turned: this.lit.length }; }
    protected tune() { return hush(); }
    protected populate() {
        this.isle.fires ??= [];
        this.isle.fooled ??= [];
        const { snow, slime } = this.art;
        this.foes = this.land.slimes.map((s, i) => (i % 3 === 1 ? new Frostling(slime, snow.shell, s.x, s.y) : new Snowman(snow.snowman, s.x, s.y)));
    }
    private get lit() { return this.isle.fires!; }
    protected centre(): Sprite { return this.art.snow.hearth[Math.floor(this.clock * 6) % 2]; }

    protected rest() {
        if (this.stage !== 1 || this.stick > BURN - 4) { this.hero.hp = this.hero.maxHp; playSound(sfx.powerup({ volume: 0.25 })); return this.say("", words.HEARTH); }
        const first = !this.lit.length;
        this.catch();
        if (first) this.say("", words.TAKE_LIGHT);
    }
    private catch() {
        this.stick = BURN;
        playSound(sfx.powerup({ volume: 0.25 }));
        this.burst(this.hero.x, this.hero.y - 1.2, 14, GOLD, 90);
    }

    protected look() {
        super.look();
        this.land.stones.forEach((s, i) => {
            if (this.stage > 1 || this.lit.includes(i)) return this.offer({ x: s.x, y: s.y + 0.4 }, 1.5, 2, () => (this.stage === 1 ? (this.catch(), undefined) : this.say("", words.LIT_ONE)));
            this.offer({ x: s.x, y: s.y + 0.4 }, 1.6, 2, () => (this.stick > 0 ? this.kindle(i) : this.say("", words.NO_LIGHT)));
        });
        this.land.mirages.forEach((m, i) => { if (!this.isle.fooled!.includes(i)) this.offer(m, 1.4, 1.6, () => this.say("", words.LUMP)); });
    }
    private kindle(i: number) {
        const s = this.land.stones[i];
        this.lit.push(i);
        this.catch();
        this.burst(s.x, s.y - 1, 30, GOLD, 150);
        this.chart.reveal(s.x, s.y, 14);
        if (this.lit.length === 4) { this.stick = 0; this.light(); this.say("", words.GATE_OPENS); }
        this.save();
    }
    protected heard(who: string) {
        if (who === "finn") return this.sail();
        if (who === "nell" && this.stage === 0) this.stage = 1;
        else if (who === "nell" && this.stage >= 2 && !this.isle.fooled!.includes(9)) {
            if (this.oil < words.PRICE) return this.say(words.NAMES.nell, words.COCOA_POOR);
            this.oil -= words.PRICE;
            this.isle.fooled!.push(9);
            this.stronger();
            this.say(words.NAMES.nell, words.COCOA);
        }
    }
    private stronger() { this.hero.maxHp++; this.hero.hp = this.hero.maxHp; this.cheer(); }

    protected harm(x: number, y: number) {
        const hit = super.harm(x, y);
        if (hit && this.stick > 0) { this.stick = 0; this.say("", words.DROPPED); }
        return hit;
    }
    protected wake() { super.wake(); this.stick = 0; }

    protected scorch(x: number, y: number) {
        super.scorch(x, y);
        this.land.mirages.forEach((m, i) => {
            const got = this.isle.fooled!;
            if (got.includes(i) || Math.hypot(m.x - x, m.y - y) > 1) return;
            got.push(i);
            const n = got.filter((k) => k < 9).length;
            playSound(sfx.explosion({ volume: 0.2 }));
            this.burst(m.x, m.y - 0.5, 24, ["#dff0f5", "rgba(185,219,230,0)"], 150);
            this.scatter(m, this.art.snow.chip, 0);
            if (n === this.land.mirages.length) { this.stronger(); this.say("", words.THAWED_ALL); return; }
            for (const k of [-0.6, 0, 0.6]) this.drops.push({ x: m.x + k, y: m.y + 0.6 + Math.abs(k) * 0.4, kind: "oil", t: 0 });
            this.say("", words.THAWED[(n - 1) % 3]);
        });
    }

    protected live(dt: number) {
        if (this.stick <= 0) return;
        const was = this.stick;
        this.stick -= dt;
        // Ticks down the last few seconds.
        if (this.stick < 6 && Math.floor(was) !== Math.floor(this.stick)) playSound(sfx.blip({ volume: 0.16 }));
        if (this.stick <= 0) { this.stick = 0; this.say("", words.WENT_OUT); }
    }

    // ── Drawing ───────────────────────────────────────────────────────────

    protected extras(stand: (p: Spot, s: Sprite, o?: object) => void) {
        const { snow } = this.art, h = this.hero, i = Math.floor(this.clock * 7);
        this.land.stones.forEach((s, k) => stand(s, this.lit.includes(k) || this.stage > 1 ? snow.brazier.on[(i + k) % 2] : snow.brazier.off));
        this.land.mirages.forEach((m, k) => { if (!this.isle.fooled!.includes(k)) stand(m, snow.lump); });
        if (this.stick > 0) {
            // Shorter and shorter, then it starts to gutter.
            const k = this.stick / BURN, side = h.dir === "left" ? -1 : 1;
            if (this.stick > 6 || Math.floor(this.clock * 10) % 3) stand({ x: h.x + side * 0.46, y: h.y - 0.3 }, snow.stick[i % 2], { scale: 0.7 + k * 0.45, alpha: 1 });
        }
    }
    protected above() {
        // Snow, falling past the camera and not in any hurry.
        const { x, y } = this.camera.pos, w = VIEW.w + 40, h = VIEW.h + 40;
        for (let i = 0; i < 46; i++) {
            const v = 22 + (i % 5) * 9, px = i * 137.5 + Math.sin(this.clock * 0.8 + i) * 22 - x * (1 + (i % 3) * 0.08), py = i * 61.7 + this.clock * v - y * (1 + (i % 3) * 0.08);
            put(this.art.snow.flake, x - w / 2 + (((px % w) + w) % w), y - h / 2 + (((py % h) + h) % h), { scale: 0.55 + (i % 4) * 0.2, alpha: 0.85 });
        }
    }
    protected chartMarks(at: (p: Spot) => readonly [number, number]) {
        this.land.stones.forEach((s, i) => { const on = this.lit.includes(i) || this.stage > 1; if (this.stage > 0 && (on || this.chart.knows(s))) { const [x, y] = at(s); put(on ? this.art.snow.brazier.on[0] : this.art.snow.brazier.off, x, y + 3, { scale: 0.42 }); } });
    }
}
