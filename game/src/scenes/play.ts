import { actionPressed, clamp, drawLine, drawSprite, music, playSound, rand, renderParticles, sfx, vec2 } from "@ujjwalvivek/tinyts/core";
import type { Catch } from "../actors/hook";
import { STEP } from "../actors/hero";
import { Slime } from "../actors/slimes";
import type { Facing } from "../art/people";
import { put, type Sprite } from "../art/sheet";
import type { Art } from "../main";
import type { Save } from "../save";
import * as story from "../story";
import { MapScreen, VIEW } from "../ui";
import { Chart } from "../world/explore";
import { Ground } from "../world/ground";
import { H, makeLand, TILE, W, type Land, type Thing } from "../world/land";
import { TOWN, type Spot } from "../world/town";
import { Stage, type Travel } from "./stage";

const LAMP = "#f3bf4a";
interface Folk extends Spot { who: story.Who; face: Facing; flip: boolean }

export class Play extends Stage {
    readonly land: Land;
    readonly chart = new Chart();
    readonly ground: Ground;
    private cut = new Map<Thing, number>();
    private folk: Folk[];
    private litAt = -9;
    private beamAt = -9;
    private shine?: HTMLCanvasElement;

    constructor(art: Art, run: Save, travel: Travel) {
        super("play", art, run, travel, W, H);
        this.land = makeLand(run.seed);
        this.ground = new Ground(this.land);
        if (!run.chests.length) run.chests = this.land.chests.map(() => false);
        const t = (p: Spot) => this.town(p);
        this.folk = [
            { ...t(TOWN.maren), who: "maren", face: "down", flip: false },
            { ...t(TOWN.finn), who: "finn", face: "side", flip: false },
            { ...t(TOWN.odile), who: "odile", face: "down", flip: false },
        ];
        Object.assign(this.hero, run.chart ? { x: run.x, y: run.y } : t(TOWN.hero));
        if (run.chart) this.chart.unpack(run.chart);
        this.foes = this.land.slimes.map((s) => new Slime(art.slime, s.x, s.y, s.big));
        this.camera.pos.set(this.hero.x * TILE, this.hero.y * TILE - 20);
        this.camera.update(0);
    }

    onEnter() { super.onEnter(); this.play(music.adventure({ volume: 0.22, bpm: 88 })); }

    get chests() { return this.run.chests; }
    solid(x: number, y: number) { return this.land.solid(x, y); }
    private town(p: Spot): Spot { return { x: p.x + this.land.town.x, y: p.y + this.land.town.y }; }
    private inTown(p: Spot) { const x = p.x - this.land.town.x, y = p.y - this.land.town.y; return x > 1 && x < 20.5 && y > 3 && y < 16.5; }

    protected note() { Object.assign(this.run, { place: "island", x: this.hero.x, y: this.hero.y, chart: this.chart.pack() }); }
    protected arrive() { this.save(); this.run.place = "cellar"; this.travel(this.run); }
    protected wake() {
        Object.assign(this.hero, this.town(TOWN.hero));
        this.camera.pos.set(this.hero.x * TILE, this.hero.y * TILE - 20);
        this.camera.update(0);
    }

    // ── Things to do ──────────────────────────────────────────────────────

    /** What the E key would do from here. */
    private look() {
        this.near = null;
        const h = this.hero, { land } = this;
        const offer = this.offer.bind(this);
        for (const f of this.folk) offer(f, 1.7, 2.2, () => this.chat(f));
        land.chests.forEach((c, i) => { if (!this.chests[i]) offer(c, 1.4, 1.5, () => this.open(i)); });
        const way = (d: number, a: string, b: string) => (Math.abs(d) < 10 ? "" : d > 0 ? a : b);
        const lx = land.lighthouse.x - land.town.x - 13, ly = land.lighthouse.y - land.town.y - 10;
        offer(this.town(TOWN.sign), 1.4, 1.6, () => this.say("", story.sign([way(ly, "south", "north"), way(lx, "east", "west")].filter(Boolean).join(" and ") || "nearby")));
        offer(this.town(TOWN.well), 1.6, 2.8, () => { h.hp = h.maxHp; playSound(sfx.powerup({ volume: 0.25 })); this.say("", story.WELL); });
        offer({ x: this.town(TOWN.gate).x, y: this.town(TOWN.gate).y + 0.3 }, 1.6, 3.2, () => (this.stage >= 2 ? this.leave() : this.say("", story.GATE_SHUT)));
        offer({ x: land.lighthouse.x, y: land.lighthouse.y + 0.4 }, 1.6, 2.2, () => (this.stage === 3 ? this.say("", story.LIGHT_IT, () => this.beacon()) : this.say("", this.stage === 4 ? story.LIT : story.LIGHTHOUSE)));
    }

    private chat(f: Folk) {
        const dx = this.hero.x - f.x, dy = this.hero.y - f.y;
        f.face = Math.abs(dx) > Math.abs(dy) ? "side" : dy > 0 ? "down" : "up";
        f.flip = dx < 0;
        const lines = story.talk(f.who, this.stage, this.oil);
        this.say(story.NAMES[f.who], lines, f.who !== "maren" ? undefined : () => {
            if (this.stage === 0) this.stage = 1;
            else if (this.stage === 1 && this.oil >= story.NEED) this.light();
        });
    }

    private light() {
        this.stage = 2;
        this.oil -= story.NEED;
        this.litAt = this.clock;
        this.cheer();
        this.camera.shake(3);
        for (const l of TOWN.lamps.map((p) => this.town(p))) this.burst(l.x, l.y - 1.7, 18, [LAMP, "rgba(232,116,58,0)"], 90);
    }

    /** The end of this island. */
    private beacon() {
        this.stage = 4;
        this.beamAt = this.clock;
        this.cheer();
        this.camera.shake(4);
        const l = this.land.lighthouse;
        this.chart.reveal(l.x, l.y, 24);
        this.burst(l.x, l.y - 5, 40, [LAMP, "rgba(243,191,74,0)"], 160);
        this.say("", story.THE_END);
    }

    private open(i: number) {
        const c = this.land.chests[i];
        this.chests[i] = true;
        playSound(sfx.powerup({ volume: 0.35 }));
        this.burst(c.x, c.y - 0.8, 14, [LAMP, "rgba(243,191,74,0)"], 80);
        if (i % 2 === 0) { this.hero.maxHp++; this.hero.hp = this.hero.maxHp; this.say("", story.FOUND_HEART); }
        else { this.chart.reveal(c.x, c.y, 20); this.say("", story.FOUND_INK); }
    }

    // ── The sword and the hook ────────────────────────────────────────────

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
        const got = this.grab(x, y);
        if (got) return got;
        for (const t of this.around()) if (Math.hypot(t.x - x, t.y - y) < 0.55) {
            if (t.kind === "tree") return { kind: "post", x: t.x, y: t.y };
            if (t.kind === "bush" && !this.cut.has(t)) { this.chop(t, 0, 0); return null; }
        }
        return this.solid(x, y) ? { kind: "stop" } : null;
    }

    /** The trees, bushes and rocks near the camera. */
    private *around(): Generator<Thing> {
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
            this.map = { draw: () => m.draw(ui, props, h, this.chests, this.clock, this.stage) };
            playSound(sfx.blip({ volume: 0.2 }));
            return;
        }
        this.look();
        if (this.near && !this.hook.busy && (actionPressed("act") || (actionPressed("slash") && this.folk.some((f) => Math.hypot(f.x - h.x, f.y - h.y) < 1.7)))) return this.near.text();
        this.steer(dt, land.solid);
        this.ring(this.hook.update(dt, h, (x, y) => this.find(x, y), land.solid));
        if (h.striking) this.strike();
        this.chart.reveal(h.x, h.y, 10.5);

        for (const s of this.foes) {
            if (Math.hypot(s.x - h.x, s.y - h.y) > 16) continue;
            const kept = (x: number, y: number) => land.solid(x, y) || this.inTown({ x, y });
            s.update(dt, h, this.inTown(s) ? land.solid : kept, !this.inTown(h), () => {});
            if (s.z < 15 && Math.hypot(s.x - h.x, (s.y - h.y) * 1.2) < s.reach) this.harm(s.x, s.y);
        }
        this.tidy(dt, h);
    }

    // ── Drawing ───────────────────────────────────────────────────────────

    render() {
        const { props, folk } = this.art;
        const { camera: cam, land, hero, clock, chart } = this;
        cam.apply();
        this.ground.draw(cam);
        chart.draw(cam);
        this.bearings();

        const soft = (x: number, y: number) => { const v = clamp((chart.at(x, y) - 0.3) / 0.6, 0, 1); return v * v * (3 - 2 * v); };
        const seen = (p: Spot, m = 3) => Math.abs(p.x * TILE - cam.pos.x) < VIEW.w / 2 + m * TILE && p.y * TILE > cam.pos.y - VIEW.h / 2 - TILE && p.y * TILE < cam.pos.y + VIEW.h / 2 + m * 2 * TILE;
        const at = (s: Sprite, p: Spot, o = {}) => put(s, p.x * TILE, p.y * TILE, { alpha: soft(p.x, p.y), ...o });

        for (const w of land.waves) if (seen(w, 1)) at(props.waves[w.v % 3], { x: w.x + Math.sin(clock * 0.5 + w.v) * 0.25, y: w.y }, { alpha: soft(w.x, w.y) * Math.max(0, Math.sin(clock * 0.9 + w.v * 2.1 + w.x)) * 0.8 });
        this.drawTrail();
        for (const s of this.splats) at(s.s, s, { alpha: clamp((9 - s.t) / 3, 0, 1) * 0.8 });
        const pier = this.town({ x: TOWN.pier.x0, y: TOWN.pier.y0 });
        put(props.pier, pier.x * TILE, pier.y * TILE - 2, { alpha: soft(pier.x + 1, pier.y + 0.5) });

        // Everything that stands up, back to front.
        const list: { y: number; draw: () => void }[] = [];
        const stand = (p: Spot, s: Sprite, o = {}) => { if (seen(p, 4)) list.push({ y: p.y, draw: () => at(s, p, o) }); };
        for (const t of this.around()) {
            if (t.kind === "tree") {
                const hides = Math.abs(t.x - hero.x) < 1 && t.y - hero.y > 0.05 && t.y - hero.y < 2.4;
                stand(t, props.trees[t.v % 8], { angle: Math.sin(clock * 1.1 + t.x * 0.7) * 0.013, ...(hides && { alpha: 0.45 }) });
            } else if (t.kind === "rock") stand(t, props.rock);
            else if (!this.cut.has(t)) stand(t, props.bushes[t.v % 3]);
        }
        TOWN.houses.forEach((b, i) => stand(this.town(b), props.houses[i]));
        const lit = this.stage >= 2;
        stand(this.town(TOWN.well), props.well);
        stand(this.town(TOWN.sign), props.sign);
        stand({ ...this.town(TOWN.gate), y: this.town(TOWN.gate).y + 0.02 }, props.gates[lit ? 1 : 0]);
        TOWN.lamps.forEach((l, i) => stand(this.town(l), props.lamps[lit && clock - this.litAt > i * 0.25 ? 1 : 0]));
        const boat = this.town(TOWN.boat);
        stand({ x: boat.x, y: boat.y + Math.sin(clock * 1.5) * 0.05 }, props.boat, { angle: Math.sin(clock * 1.2) * 0.02, alpha: soft(pier.x + 3, pier.y) });
        stand(land.lighthouse, props.lighthouses[this.stage === 4 ? 1 : 0]);
        land.chests.forEach((c, i) => stand(c, props.chests[this.chests[i] ? 1 : 0]));
        const g = this.town({ x: TOWN.garden.x0, y: TOWN.garden.y0 }), gw = TOWN.garden.x1 - TOWN.garden.x0;
        for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) stand({ x: g.x + 0.35 + i * 0.58, y: g.y + 0.6 + r * 0.66 }, props.crops[r]);
        for (let x = 0; x < gw - 0.1; x++) { stand({ x: g.x + x + 0.5, y: g.y }, props.fence); stand({ x: g.x + x + 0.5, y: g.y + 2.45 }, props.fence); }
        for (const f of this.folk) stand(f, folk[f.who][f.face][Math.floor(clock * 1.7 + f.x) % 2], { flip: f.flip, alpha: f.who === "finn" ? soft(pier.x + 3, pier.y) : soft(f.x, f.y) });
        for (const s of this.foes) if (seen(s)) list.push({ y: s.y, draw: () => s.draw(props.shadow, soft(s.x, s.y), clock) });
        this.small(list);
        list.sort((a, b) => a.y - b.y);
        for (const o of list) o.draw();
        TOWN.houses.forEach((b, i) => {
            const p = this.town(b), t = (clock * 0.35 + i * 0.4) % 1;
            for (const k of [t, (t + 0.5) % 1]) put(props.smoke, (p.x + b.w / 2) * TILE - 38 + Math.sin(k * 5 + i) * 5, (p.y - 3.9) * TILE - k * 34, { alpha: soft(p.x, p.y) * Math.sin(k * Math.PI) * 0.7, scale: 0.5 + k * 0.7 });
        });
        renderParticles();
        if (this.stage === 4) this.beam();
        this.prompt();
        cam.end();
        this.overlay();
    }

    /** Paper grain, and the thin lines old charts carry from a compass on the shore. */
    private bearings() {
        this.grain();
        const c = this.town({ x: 29, y: 15 });
        for (let i = 0; i < 32; i++) {
            const a = (i / 32) * Math.PI * 2;
            drawLine(vec2(c.x * TILE, c.y * TILE), vec2(c.x * TILE + Math.cos(a) * 4600, c.y * TILE + Math.sin(a) * 4600), i % 8 ? "rgba(43,37,54,0.07)" : "rgba(200,64,47,0.16)", i % 8 ? 1 : 1.4);
        }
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
function twoBeams() {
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
