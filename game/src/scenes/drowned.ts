import { playSound, sfx } from "@ujjwalvivek/tinyts/core";
import { Crab } from "../actors/cellarfoes";
import type { Catch } from "../actors/hook";
import { Slime, type Foe } from "../actors/slimes";
import { Barnacle, Flounder } from "../actors/tidefoes";
import { INK, RED } from "../art/ink";
import { put, type Sprite } from "../art/sheet";
import type { Art } from "../main";
import type { End, Save } from "../save";
import { ebb } from "../songs";
import type { Told } from "../story/common";
import * as words from "../story/drowned";
import { VIEW } from "../ui";
import { HIGH } from "../world/land";
import { Tide } from "../world/tide";
import type { Spot } from "../world/town";
import { Island } from "./island";
import { GOLD, type Travel } from "./stage";

/** The last island: ring three bells out on the flats, between one tide and the next. */
export class Drowned extends Island {
    protected readonly words = words;
    readonly tide = new Tide();
    protected woke = ["You wake up in the Keeper's chair. The Keeper is standing up. It's very awkward."];
    /** The last place that's always dry, and how long you've been out of your depth. */
    private dry: Spot = { x: 0, y: 0 };
    private under = 0;

    protected talk(who: string, told: Told) { return words.talk(who as words.Who, told, this.run.end, this.run.sea?.bottles.length); }
    protected told(): Told { return { ...super.told(), turned: this.rung.length }; }
    protected tune() { return ebb(); }
    private get rung() { return this.isle.fires!; }
    private get freed() { return this.isle.turns!; }
    protected populate() { this.isle.fires ??= []; this.isle.turns ??= []; }
    constructor(art: Art, run: Save, travel: Travel) {
        super(art, run, travel);
        // The fish need a tide to be in, so this has to wait for one.
        this.dry = { x: this.hero.x, y: this.hero.y };
        const { slime, cellar, drowned } = this.art, b = this.land.stones[2];
        const wet = (x: number, y: number) => this.wet(x, y);
        this.foes = this.land.slimes.map((s, i): Foe => (i % 4 === 3 ? new Crab(cellar, s.x, s.y) : i % 4 === 1 ? new Slime(slime, s.x, s.y, s.big) : new Slime(slime, s.x, s.y, false)));
        // Fish go where the water goes.
        for (const s of this.land.mirages) this.foes.push(new Flounder(drowned.flounder, wet, s.x, s.y));
        if (!this.freed.includes(2)) for (let k = 0, n = 0; k < 24 && n < 3; k++) {
            const a = k * 2.1, r = 1.9 + (k >> 3) * 0.6, p = { x: b.x + Math.cos(a) * r, y: b.y + Math.sin(a) * r * 0.9 };
            if (this.land.solid(p.x, p.y) || this.crust.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1.6)) continue;
            this.foes.push(new Barnacle(drowned.barnacle, p.x, p.y));
            n++;
        }
        this.tide.still = this.stage === 4 && this.run.end !== "lit";
    }
    private get crust() { return this.foes.filter((f) => f instanceof Barnacle); }
    private onPier(x: number, y: number) { const { pier } = this.land.plan, t = this.land.town; return x > t.x + pier.x0 - 0.6 && x < t.x + pier.x1 && y > t.y + pier.y0 && y < t.y + pier.y1; }
    private wet(x: number, y: number) { const h = this.land.height(x, y); return h < this.tide.level - 0.006 && !this.onPier(x, y); }

    protected centre(): Sprite { return this.art.drowned.chair; }
    protected rest() { this.hero.hp = this.hero.maxHp; playSound(sfx.powerup({ volume: 0.25 })); this.say("", ["You have a sit down. The view's mostly water. It's a good chair, though."]); }
    /** Only fish go in when it's deep. */
    protected bounds(s: Foe, x: number, y: number) { return super.bounds(s, x, y) || (!(s instanceof Flounder) && !this.wet(s.x, s.y) && this.wet(x, y)); }

    protected look() {
        super.look();
        this.land.stones.forEach((s, i) => this.offer({ x: s.x, y: s.y + 0.5 }, 1.7, 2.2, () => {
            if (this.rung.includes(i)) return this.say("", words.HUMMING);
            if (!this.freed.includes(i)) return this.say("", words.STUCK[i]);
            this.toll(i);
        }));
    }
    protected heard(who: string) {
        if (who === "finn") return this.sail();
        if (who === "kay" && this.stage === 0) this.stage = 1;
    }
    private free(i: number) {
        if (this.freed.includes(i)) return;
        const s = this.land.stones[i];
        this.freed.push(i);
        playSound(sfx.explosion({ volume: 0.2 }));
        this.camera.shake(4);
        this.burst(s.x, s.y - 0.8, 24, i === 1 ? ["#e8743a", "rgba(243,191,74,0)"] : ["#d6cdbd", "rgba(120,110,100,0)"], 150);
        this.say("", words.FREED[i]);
    }
    private toll(i: number) {
        const s = this.land.stones[i];
        this.rung.push(i);
        if (this.stage === 0) this.stage = 1;
        // Everything holds its breath, the sea included.
        this.tide.hold();
        this.camera.shake(7);
        playSound(sfx.powerup({ volume: 0.3 }));
        this.burst(s.x, s.y - 1, 40, GOLD, 200);
        this.chart.reveal(s.x, s.y, 15);
        if (this.rung.length === 3) { this.light(); this.say("", words.GATE_OPENS); } else this.say("", words.RUNG[this.rung.length - 1]);
        this.save();
    }
    protected snag(x: number, y: number): Catch | null {
        const s = this.land.stones[0];
        if (this.freed.includes(0) || Math.hypot(s.x - x, s.y - 0.4 - y) > 1.1) return null;
        let n = 0;
        return { kind: "loose", pull: () => { if (++n < 6) return true; this.free(0); return false; } };
    }
    protected scorch(x: number, y: number) {
        super.scorch(x, y);
        const s = this.land.stones[1];
        if (Math.hypot(s.x - x, s.y - 0.4 - y) < 1.2) this.free(1);
    }

    protected live(dt: number) {
        const h = this.hero, { tide, land } = this;
        if (tide.update(dt) && !this.inTown(h)) { playSound(sfx.teleport({ volume: 0.1 })) }
        const ground = land.height(h.x, h.y), deep = this.onPier(h.x, h.y) ? 0 : tide.level - ground;
        if (ground > HIGH + 0.012) this.dry = { x: h.x, y: h.y };
        h.pace = deep > 0.012 ? 0.5 : deep > 0.002 ? 0.75 : 1;
        this.under = deep > 0.03 && !this.hook.flying ? this.under + dt : Math.max(0, this.under - dt * 2);
        if (deep > 0.004 && Math.floor(this.clock * 5) !== Math.floor((this.clock - dt) * 5) && h.walking) this.burst(h.x, h.y, 4, ["#eef5ee", "rgba(122,178,186,0)"], 70);
        if (this.under > 0.75) this.sweep();
        if (!this.freed.includes(2) && this.foes.length && !this.crust.length) this.free(2);
    }
    private sweep() {
        const h = this.hero;
        this.under = 0;
        this.hook.drop();
        this.burst(h.x, h.y - 0.3, 30, ["#eef5ee", "rgba(122,178,186,0)"], 190);
        playSound(sfx.land({ volume: 0.4 }));
        h.safe = 0;
        this.harm(h.x, h.y - 1);
        Object.assign(h, this.dry);
        h.pace = 1;
        this.trail = [];
        if (!this.fading) this.say("", words.SWEPT);
    }
    protected wake() { super.wake(); this.tide.hold(); this.hero.pace = 1; }

    // ── The last light ────────────────────────────────────────────────────

    protected kindleLast() { this.choose(words.LIGHT_IT); }
    private choose(pages: string[]) {
        const all: End[] = (this.run.sea?.bottles.length ?? 0) >= 4 ? ["lit", "dark", "wink"] : ["lit", "dark"];
        this.ask(pages, all.map((e) => words.CHOICES[e]), (i) => {
            this.stage = 4;
            this.run.end = all[i];
            this.save();
            this.run.place = "end";
            this.travel(this.run);
        });
    }
    protected climb() { this.choose(words.AGAIN); }

    // ── Drawing ───────────────────────────────────────────────────────────

    protected submerge(soft: (x: number, y: number) => number) { this.tide.draw(this.camera, this.land, this.clock, soft); }
    protected extras(stand: (p: Spot, s: Sprite, o?: object) => void) {
        const { bells } = this.art.drowned;
        this.land.stones.forEach((s, i) => {
            const hum = this.rung.includes(i) ? Math.sin(this.clock * 26 + i) * 0.012 : 0;
            stand(s, this.freed.includes(i) || this.stage > 1 ? bells.free : [bells.fallen, bells.weed, bells.crust][i], { angle: hum });
        });
    }
    protected chartMarks(at: (p: Spot) => readonly [number, number]) {
        this.land.stones.forEach((s, i) => { if (this.stage > 0) { const [x, y] = at(s); put(this.art.drowned.bells.free, x, y + 4, { scale: 0.32, alpha: this.rung.includes(i) || this.stage > 1 ? 1 : 0.5 }); } });
    }
    /** Which way the water's going. */
    protected panel() {
        super.panel();
        const { ui, props } = this.art, { tide } = this, x = VIEW.w - 158, y = 58, part = tide.part;
        put(ui.tide, x, y);
        ui.small.draw(["Tide's out", "Coming in!", "Tide's in", "Going out"][part], x + 60, y + 14, part === 1 ? RED : INK);
        for (let i = 0; i < 3; i++) put(props.waves[i], x + 32, y + 30 - i * 7, { alpha: tide.full * 3 > i ? 1 : 0.2 });
    }
}
