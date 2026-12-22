import { actionPressed, clamp, drawLine, drawSprite, music, playSound, rand, renderParticles, sfx, vec2 } from "@ujjwalvivek/tinyts/core";
import type { Foe } from "../actors/slimes";
import type { Catch } from "../actors/hook";
import { STEP } from "../actors/hero";
import type { Facing } from "../art/people";
import { put, type Sprite } from "../art/sheet";
import type { Art } from "../main";
import type { Save } from "../save";
import * as words from "../story/common";
import type { Told } from "../story/common";
import { MapScreen, VIEW } from "../ui";
import { Chart } from "../world/explore";
import { Ground } from "../world/ground";
import { blocked, H, makeLand, TILE, W, type Land, type Thing } from "../world/land";
import { inTown, type Spot } from "../world/town";
import { GOLD, Stage, type Travel } from "./stage";

export const LAMP = "#f3bf4a";
export interface Folk extends Spot { who: string; face: Facing; flip: boolean }
/** Lines that every island has its own version of. */
export interface IslandWords { NAMES: Record<string, string>; LIGHTHOUSE: string[]; GATE_SHUT: string[]; LIGHT_IT: string[]; THE_END: string[] }

/** An island: a town, the wild around it, a gate that opens, and a lighthouse to light. */
export abstract class Island extends Stage {
    protected abstract readonly words: IslandWords;
    protected abstract talk(who: string, told: Told): string[];
    protected abstract populate(): void;
    protected abstract tune(): ReturnType<typeof music.adventure>;
    readonly land: Land;
    readonly chart = new Chart();
    readonly ground: Ground;
    private cut = new Map<Thing, number>();
    protected folk: Folk[];
    protected litAt = -9;
    private beamAt = -9;
    private shine?: HTMLCanvasElement;

    constructor(art: Art, run: Save, travel: Travel) {
        super("island", art, run, travel, W, H);
        this.land = makeLand(run.seed, run.isle);
        this.ground = new Ground(this.land);
        const isle = this.isle, TOWN = this.land.plan;
        if (!isle.chests.length) isle.chests = this.land.chests.map(() => false);
        const t = (p: Spot) => this.town(p);
        this.folk = Object.entries(TOWN.folk).map(([who, p]) => ({ ...t(p), who, face: who === "finn" ? "side" as const : "down" as const, flip: false }));
        // First time here: off the boat, or out of bed.
        Object.assign(this.hero, isle.chart ? { x: isle.x, y: isle.y } : run.isle ? this.landing : t(TOWN.hero));
        // An island can have been redrawn since you were last here. Never wake up inside a rock.
        if (blocked(this.hero.x, this.hero.y, this.land.solid)) Object.assign(this.hero, run.isle ? this.landing : t(TOWN.hero));
        if (isle.chart) this.chart.unpack(isle.chart);
        this.populate();
        this.camera.pos.set(this.hero.x * TILE, this.hero.y * TILE - 20);
        this.camera.update(0);
    }

    onEnter() { super.onEnter(); this.play(this.tune()); }

    get chests() { return this.isle.chests; }
    solid(x: number, y: number) { return this.land.solid(x, y); }
    protected icy(x: number, y: number) { return this.land.ice(x, y) > 0; }
    protected stops(x: number, y: number) { return this.solid(x, y) && this.land.height(x, y) > 0.01; }
    protected town(p: Spot): Spot { return { x: p.x + this.land.town.x, y: p.y + this.land.town.y }; }
    protected inTown(p: Spot) { return inTown(this.land.plan, p.x - this.land.town.x, p.y - this.land.town.y); }
    /** Where the boat puts you down. */
    get landing(): Spot { const { pier, flip } = this.land.plan; return this.town({ x: flip ? pier.x1 - 2.2 : pier.x0 + 2.2, y: (pier.y0 + pier.y1) / 2 }); }

    protected note() { this.run.place = "island"; Object.assign(this.isle, { x: this.hero.x, y: this.hero.y, chart: this.chart.pack() }); }
    private to: Save["place"] = "cellar";
    protected arrive() {
        this.save();
        this.run.place = this.to;
        // Come back by boat and you're on the pier.
        if (this.to === "sea") Object.assign(this.isle, this.landing);
        this.travel(this.run);
    }
    protected sail() { this.to = "sea"; this.leave(); }
    protected wake() {
        Object.assign(this.hero, this.town(this.land.plan.hero));
        this.camera.pos.set(this.hero.x * TILE, this.hero.y * TILE - 20);
        this.camera.update(0);
    }

    // ── Things to do ──────────────────────────────────────────────────────

    /** What the E key would do from here. */
    protected look() {
        this.near = null;
        const { land } = this, TOWN = land.plan;
        const offer = this.offer.bind(this);
        for (const f of this.folk) offer(f, 1.7, 2.2, () => this.chat(f));
        land.chests.forEach((c, i) => { if (!this.chests[i]) offer(c, 1.4, 1.5, () => this.open(i)); });
        const way = (d: number, a: string, b: string) => (Math.abs(d) < 10 ? "" : d > 0 ? a : b);
        const lx = land.lighthouse.x - land.town.x - TOWN.square.x, ly = land.lighthouse.y - land.town.y - 10;
        offer(this.town(TOWN.sign), 1.4, 1.6, () => this.say("", words.sign([way(ly, "south", "north"), way(lx, "east", "west")].filter(Boolean).join(" and ") || "nearby")));
        offer(this.town(TOWN.well), 1.6, 2.8, () => this.rest());
        offer({ x: this.town(TOWN.gate).x, y: this.town(TOWN.gate).y + 0.3 }, 1.6, 3.2, () => (this.stage >= 2 ? this.leave() : this.say("", this.words.GATE_SHUT)));
        offer({ x: land.lighthouse.x, y: land.lighthouse.y + 0.4 }, 1.6, 2.2, () => (this.stage === 3 ? this.kindleLast() : this.stage === 4 ? this.climb() : this.say("", this.words.LIGHTHOUSE)));
    }

    /** What stands in the middle of the square, and what it does for you. */
    protected centre(): Sprite { return this.art.props.well; }
    protected rest() {
        this.hero.hp = this.hero.maxHp;
        playSound(sfx.powerup({ volume: 0.25 }));
        this.say("", words.WELL);
    }
    private chat(f: Folk) {
        const dx = this.hero.x - f.x, dy = this.hero.y - f.y;
        f.face = Math.abs(dx) > Math.abs(dy) ? "side" : dy > 0 ? "down" : "up";
        f.flip = dx < 0;
        this.say(this.words.NAMES[f.who], this.talk(f.who, this.told()), () => this.heard(f.who));
    }
    protected told(): Told { return { stage: this.stage, oil: this.oil, hook: !!this.run.hook, mirror: !!this.run.mirror, lantern: !!this.run.lantern, turned: 0 }; }
    /** After someone has said their piece. */
    protected heard(_who: string) {}

    /** The gate opens and the lamps come on. */
    protected light() {
        this.stage = 2;
        this.litAt = this.clock;
        this.cheer();
        this.camera.shake(3);
        for (const l of this.land.plan.lamps.map((p) => this.town(p))) this.burst(l.x, l.y - 1.7, 18, [LAMP, "rgba(232,116,58,0)"], 90);
    }

    /** Up to the lamp again, once it's been dealt with. */
    protected climb() { this.say("", words.LIT); }
    protected kindleLast() { this.say("", this.words.LIGHT_IT, () => this.beacon()); }
    /** The end of this island. */
    protected beacon() {
        this.stage = 4;
        this.beamAt = this.clock;
        this.cheer();
        this.camera.shake(4);
        const l = this.land.lighthouse;
        this.chart.reveal(l.x, l.y, 24);
        this.burst(l.x, l.y - 5, 40, [LAMP, "rgba(243,191,74,0)"], 160);
        this.say("", this.words.THE_END);
    }

    private open(i: number) {
        const c = this.land.chests[i];
        this.chests[i] = true;
        playSound(sfx.powerup({ volume: 0.35 }));
        this.burst(c.x, c.y - 0.8, 14, GOLD, 80);
        if (i % 2 === 0) { this.hero.maxHp++; this.hero.hp = this.hero.maxHp; this.say("", words.FOUND_HEART); }
        else { this.chart.reveal(c.x, c.y, 20); this.say("", words.FOUND_INK); }
    }

    // ── The sword and the hook ────────────────────────────────────────────

    protected scorch(x: number, y: number) {
        for (const b of this.around()) if (b.kind === "bush" && !this.cut.has(b) && Math.hypot(b.x - x, b.y - y) < 0.7) this.chop(b, 0, 0);
    }
    private strike() {
        const [fx, fy] = STEP[this.hero.dir];
        this.fight();
        for (const b of this.around()) if (b.kind === "bush" && !this.cut.has(b) && this.inSwing(b, 0.1)) this.chop(b, fx, fy);
    }
    private chop(b: Thing, fx: number, fy: number) {
        this.cut.set(b, this.clock);
        playSound(sfx.land({ volume: 0.2 }));
        this.scatter(b, this.art.props.scraps, b.v, fx, fy);
        if (rand(0, 1) < 0.22) this.drops.push({ x: b.x, y: b.y, kind: "heart", t: 0 });
    }
    /** Out here the hook holds on to trees, as long as you could have walked there. */
    private find(x: number, y: number): Catch | null {
        const got = this.snag(x, y) ?? this.grab(x, y);
        if (got) return got;
        for (const t of this.around()) if (Math.hypot(t.x - x, t.y - y) < 0.55) {
            if (t.kind === "tree") return { kind: "post", x: t.x, y: t.y };
            if (t.kind === "bush" && !this.cut.has(t)) { this.chop(t, 0, 0); return null; }
        }
        return this.solid(x, y) ? { kind: "stop" } : null;
    }

    /** Anything else the hook can catch on here. */
    protected snag(_x: number, _y: number): Catch | null { return null; }
    /** Ground this can't cross. */
    protected bounds(_s: Foe, x: number, y: number) { return this.land.solid(x, y); }
    /** Standing in water, so no wandering about. */
    protected submerge(_soft: (x: number, y: number) => number) {}

    /** The trees, bushes and rocks near the camera. */
    protected *around(): Generator<Thing> {
        const { x, y } = this.camera.pos, all = this.land.things;
        const top = (y - VIEW.h / 2) / TILE - 1, end = (y + VIEW.h / 2) / TILE + 3, l = (x - VIEW.w / 2) / TILE - 2, r = (x + VIEW.w / 2) / TILE + 2;
        let a = 0, b = all.length;
        while (a < b) { const m = (a + b) >> 1; if (all[m].y < top) a = m + 1; else b = m; }
        for (; a < all.length && all[a].y < end; a++) if (all[a].x > l && all[a].x < r) yield all[a];
    }

    // ── Each step ─────────────────────────────────────────────────────────

    update(dt: number) {
        if (!this.map) this.chart.soak(this.camera, dt);
        if (this.held(dt)) return;
        const h = this.hero, { land } = this;
        if (actionPressed("map")) {
            const m = new MapScreen(land, this.chart), { ui, props } = this.art;
            this.map = { draw: () => m.draw(ui, props, h, this.chests, this.clock, this.stage, (at) => this.chartMarks(at)) };
            playSound(sfx.blip({ volume: 0.2 }));
            return;
        }
        this.look();
        if (this.near && !this.hook.busy && (actionPressed("act") || (actionPressed("slash") && this.folk.some((f) => Math.hypot(f.x - h.x, f.y - h.y) < 1.7)))) return this.near.text();
        this.steer(dt, land.solid);
        this.ring(this.hook.update(dt, h, (x, y) => this.find(x, y), land.solid));
        if (h.striking) this.strike();
        this.chart.reveal(h.x, h.y, 10.5);

        this.prowl(dt, (s) => { const home = this.inTown(s); return (x, y) => this.bounds(s, x, y) || (!home && this.inTown({ x, y })); }, !this.inTown(h));
        this.live(dt);
        this.tidy(dt, h);
    }

    /** What's going on here and on no other island. */
    protected live(_dt: number) {}
    /** Things to draw flat on the ground, standing up, and over everything. */
    protected flat(_soft: (x: number, y: number) => number) {}
    protected extras(_stand: (p: Spot, s: Sprite, o?: object) => void) {}
    protected above() {}
    /** Marks for the map screen; at turns tiles into pixels. */
    protected chartMarks(_at: (p: Spot) => readonly [number, number]) {}

    // ── Drawing ───────────────────────────────────────────────────────────

    render() {
        const { props } = this.art, folk = this.art.folk as Record<string, Record<Facing, Sprite[]>>;
        const { camera: cam, land, hero, clock, chart } = this, TOWN = land.plan, look = this.art.looks[land.isle];
        cam.apply();
        this.ground.draw(cam);
        chart.draw(cam);
        this.bearings();

        const soft = (x: number, y: number) => { const v = clamp((chart.at(x, y) - 0.3) / 0.6, 0, 1); return v * v * (3 - 2 * v); };
        const seen = (p: Spot, m = 3) => Math.abs(p.x * TILE - cam.pos.x) < VIEW.w / 2 + m * TILE && p.y * TILE > cam.pos.y - VIEW.h / 2 - TILE && p.y * TILE < cam.pos.y + VIEW.h / 2 + m * 2 * TILE;
        const at = (s: Sprite, p: Spot, o = {}) => put(s, p.x * TILE, p.y * TILE, { alpha: soft(p.x, p.y), ...o });

        for (const w of land.waves) if (seen(w, 1)) at(props.waves[w.v % 3], { x: w.x + Math.sin(clock * 0.5 + w.v) * 0.25, y: w.y }, { alpha: soft(w.x, w.y) * Math.max(0, Math.sin(clock * 0.9 + w.v * 2.1 + w.x)) * 0.8 });
        this.flat(soft);
        this.drawTrail();
        for (const s of this.splats) at(s.s, s, { alpha: clamp((9 - s.t) / 3, 0, 1) * 0.8 });
        this.submerge(soft);
        const pier = this.town({ x: TOWN.pier.x0, y: TOWN.pier.y0 });
        put(props.pier, pier.x * TILE, pier.y * TILE - 2, { alpha: soft(pier.x + 1, pier.y + 0.5) });

        // Everything that stands up, back to front.
        const list: { y: number; draw: () => void }[] = [];
        const stand = (p: Spot, s: Sprite, o = {}) => { if (seen(p, 4)) list.push({ y: p.y, draw: () => at(s, p, o) }); };
        for (const t of this.around()) {
            if (t.kind === "tree") {
                const hides = Math.abs(t.x - hero.x) < 1 && t.y - hero.y > 0.05 && t.y - hero.y < 2.4;
                stand(t, look.trees[t.v % 8], { angle: Math.sin(clock * 1.1 + t.x * 0.7) * 0.013, ...(hides && { alpha: 0.45 }) });
            } else if (t.kind === "rock") stand(t, look.rock);
            else if (!this.cut.has(t)) stand(t, look.bushes[t.v % 3]);
        }
        TOWN.houses.forEach((b, i) => stand(this.town(b), look.houses[i]));
        const lit = this.stage >= 2;
        stand(this.town(TOWN.well), this.centre());
        stand(this.town(TOWN.sign), props.sign);
        stand({ ...this.town(TOWN.gate), y: this.town(TOWN.gate).y + 0.02 }, look.gates[lit ? 1 : 0]);
        TOWN.lamps.forEach((l, i) => stand(this.town(l), props.lamps[lit && clock - this.litAt > i * 0.25 ? 1 : 0]));
        const boat = this.town(TOWN.boat);
        stand({ x: boat.x, y: boat.y + Math.sin(clock * 1.5) * 0.05 }, props.boat, { angle: Math.sin(clock * 1.2) * 0.02, alpha: soft(pier.x + 3, pier.y) });
        stand(land.lighthouse, props.lighthouses[this.shining ? 1 : 0]);
        land.chests.forEach((c, i) => stand(c, props.chests[this.chests[i] ? 1 : 0]));
        const plot = TOWN.garden;
        const g = this.town({ x: plot?.x0 ?? 0, y: plot?.y0 ?? 0 }), gw = plot ? plot.x1 - plot.x0 : 0;
        if (plot) for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) stand({ x: g.x + 0.35 + i * 0.58, y: g.y + 0.6 + r * 0.66 }, props.crops[r]);
        for (let x = 0; x < gw - 0.1; x++) { stand({ x: g.x + x + 0.5, y: g.y }, props.fence); stand({ x: g.x + x + 0.5, y: g.y + 2.45 }, props.fence); }
        for (const f of this.folk) stand(f, folk[f.who][f.face][Math.floor(clock * 1.7 + f.x) % 2], { flip: f.flip, alpha: f.who === "finn" ? soft(pier.x + 3, pier.y) : soft(f.x, f.y) });
        this.extras(stand);
        for (const s of this.foes) if (seen(s)) list.push({ y: s.y, draw: () => s.draw(props.shadow, soft(s.x, s.y), clock) });
        this.small(list);
        list.sort((a, b) => a.y - b.y);
        for (const o of list) o.draw();
        if (land.isle !== 1) TOWN.houses.forEach((b, i) => {
            const p = this.town(b), t = (clock * 0.35 + i * 0.4) % 1;
            for (const k of [t, (t + 0.5) % 1]) put(props.smoke, (p.x + b.w / 2) * TILE - 38 + Math.sin(k * 5 + i) * 5, (p.y - 3.9) * TILE - k * 34, { alpha: soft(p.x, p.y) * Math.sin(k * Math.PI) * 0.7, scale: 0.5 + k * 0.7 });
        });
        renderParticles();
        this.above();
        if (this.shining) this.beam();
        this.shade();
        this.prompt();
        cam.end();
        this.overlay();
    }

    /** Paper grain, and the thin lines old charts carry from a compass on the shore. */
    private bearings() {
        this.grain();
        const c = this.town({ x: this.land.plan.boat.x + (this.land.plan.flip ? -2.4 : 2.4), y: 15 });
        for (let i = 0; i < 32; i++) {
            const a = (i / 32) * Math.PI * 2;
            drawLine(vec2(c.x * TILE, c.y * TILE), vec2(c.x * TILE + Math.cos(a) * 4600, c.y * TILE + Math.sin(a) * 4600), i % 8 ? "rgba(43,37,54,0.07)" : "rgba(200,64,47,0.16)", i % 8 ? 1 : 1.4);
        }
    }

    /** The big light's on. */
    protected get shining() {
        if (this.stage !== 4 || this.run.end === "dark") return false;
        // Three short, one long.
        const t = this.clock % 7;
        return this.run.end !== "wink" || (t < 2.4 ? t % 0.8 < 0.4 : t > 2.9 && t < 4.6);
    }
    /** The light goes round, and round again. */
    private beam() {
        const l = this.land.lighthouse, on = clamp((this.clock - this.beamAt) / 1.5, 0, 1), a = this.clock * 0.55;
        // Seen from above and a bit to the south, a circle is flatter than it is wide.
        const c = Math.cos(a), s = Math.sin(a) * 0.55, w = 1 + 899 * on * Math.hypot(c, s), h = 150;
        this.shine ??= twoBeams();
        drawSprite(this.shine, vec2(l.x * TILE - w / 2, (l.y - 4.95) * TILE - h / 2), vec2(w, h), { angle: Math.atan2(s, c) });
    }
}

/** Both beams on one picture, with the lamp in the middle. */
export function twoBeams() {
    const c = document.createElement("canvas"), g = c.getContext("2d")!;
    c.width = 900; c.height = 150;
    const fade = g.createRadialGradient(450, 75, 0, 450, 75, 450);
    fade.addColorStop(0, "rgba(243,191,74,0.3)"); fade.addColorStop(1, "rgba(243,191,74,0)");
    g.fillStyle = fade;
    // Three cones inside each other, so the edges are soft.
    for (const k of [0.55, 0.8, 1]) for (const x of [0, 900]) {
        g.beginPath(); g.moveTo(450, 72); g.lineTo(x, 75 - 72 * k); g.lineTo(x, 75 + 72 * k); g.lineTo(450, 78); g.fill();
    }
    return c;
}
