import { actionDown, actionPressed, clamp, drawSprite, gamepadStick, playSound, renderParticles, sfx, vec2 } from "@ujjwalvivek/tinyts/core";
import { STEP } from "../actors/hero";
import type { Catch } from "../actors/hook";
import { Jelly } from "../actors/seafoes";
import { INK, RED } from "../art/ink";
import { put, type Sprite } from "../art/sheet";
import type { Art } from "../main";
import { newIsle, type Save } from "../save";
import { sailing } from "../songs";
import { WAKE } from "../story/common";
import * as words from "../story/sea";
import { VIEW } from "../ui";
import { Chart } from "../world/explore";
import { H, TILE, W } from "../world/land";
import { floe, FOG, foggy, makeSea, MELT, Ocean, PACK, packed, REEF, type Sea as Plan } from "../world/sea";
import type { Spot } from "../world/town";
import { Stage, type Travel } from "./stage";

const TOP = 6.4; // tiles a second

/** Finn's boat, and the sea between the islands. */
export class Sea extends Stage {
    readonly plan: Plan;
    readonly ocean: Ocean;
    readonly chart = new Chart();
    private v: Spot = { x: 0, y: 0 };
    private tilt = 0;
    private left = false;
    private bump = 0;
    private shouted: Record<string, boolean> = {};
    private wake_: (Spot & { t: number })[] = [];

    constructor(art: Art, run: Save, travel: Travel) {
        super("sea", art, run, travel, W, H);
        this.plan = makeSea(run.seed);
        this.ocean = new Ocean(this.plan);
        const dock = this.plan.docks[run.isle], first = !run.sea;
        const s = (run.sea ??= { x: dock.x, y: dock.y, chart: "", bottles: [] });
        // Tied up, unless you left the game out here.
        if (run.place !== "sea" || !s.x) Object.assign(s, dock);
        run.place = "sea";
        Object.assign(this.hero, { x: s.x, y: s.y, dir: dock.x < W / 2 ? "right" : "left" });
        if (s.chart) this.chart.unpack(s.chart);
        this.foes = this.plan.jellies.map((p) => new Jelly(art.sea.jelly, p.x, p.y));
        this.camera.pos.set(s.x * TILE, s.y * TILE);
        this.camera.update(0);
        if (first) this.say("Finn", words.START);
        else this.shouted.reef = true;
    }
    onEnter() { super.onEnter(); this.play(sailing()); }

    protected note() { this.run.place = "sea"; Object.assign(this.run.sea!, { x: this.hero.x, y: this.hero.y, chart: this.chart.pack() }); }
    /** Pack ice, less what's been melted. */
    private iced(x: number, y: number, r = MELT) {
        const m = this.run.sea!.melted ?? [];
        if (!packed(x, y)) return false;
        for (let i = 0; i < m.length; i += 2) if (Math.hypot(m[i] - x, m[i + 1] - y) < r) return false;
        return true;
    }
    solid(x: number, y: number) { return this.plan.solid(x, y) || this.iced(x, y); }
    protected stops(x: number, y: number) { return this.solid(x, y); }
    private to = 0;
    /** The desert's light burned the fog off. */
    private get clear() { return this.run.isles[1]?.stage === 4; }
    protected arrive() {
        this.save();
        this.run.isle = this.to;
        this.run.isles[this.to] ??= newIsle();
        this.run.place = "island";
        // Next time, set off from here.
        this.run.sea!.x = 0;
        this.travel(this.run);
    }
    protected wake() {
        Object.assign(this.hero, this.plan.docks[this.run.isle]);
        this.v = { x: 0, y: 0 };
        this.woke = WAKE.raft;
        this.camera.pos.set(this.hero.x * TILE, this.hero.y * TILE);
    }
    protected scorch(x: number, y: number) {
        if (!this.iced(x, y, MELT * 0.7)) return;
        const s = this.run.sea!;
        (s.melted ??= []).push(Math.round(x * 10) / 10, Math.round(y * 10) / 10);
        playSound(sfx.explosion({ volume: 0.18 }));
        this.camera.shake(3);
        this.burst(x, y, 26, ["#eef5f5", "rgba(157,192,204,0)"], 190);
        this.scatter({ x, y }, this.art.snow.chip, 0);
        this.scatter({ x, y }, this.art.snow.chip, 1);
    }
    private shout(key: string, lines: string[]) { if (!this.shouted[key]) { this.shouted[key] = true; this.say("Finn", lines); } }

    private find(x: number, y: number): Catch | null {
        const { masts } = this.plan, { dir } = this.hero, side = STEP[dir][0] ? 0 : 1;
        const m = masts.find((q) => (side ? Math.abs(q.x - x) < 0.9 && Math.abs(q.y - y) < 0.35 : Math.abs(q.y - y) < 0.9 && Math.abs(q.x - x) < 0.35));
        if (m) return { kind: "post", ...m };
        const j = this.foes.find((q) => Math.hypot(q.x - x, q.y - y) < 0.8);
        if (j) { j.hp = 0; playSound(sfx.enemyDeath({ volume: 0.3 })); this.fell(j); return { kind: "stop" }; }
        const got = this.grab(x, y);
        if (got) return got;
        const b = this.plan.bottles.findIndex((q, i) => !this.run.sea!.bottles.includes(i) && Math.hypot(q.x - x, q.y - y) < 0.8);
        if (b >= 0) { this.fish(b); return { kind: "stop" }; }
        return null;
    }
    private fish(i: number) {
        const { bottles } = this.run.sea!;
        bottles.push(i);
        playSound(sfx.powerup({ volume: 0.3 }));
        const all = bottles.length === 4;
        this.say("", [...words.BOTTLES[bottles.length - 1], ...(all ? words.ALL_BOTTLES : [])]);
        if (all) { this.hero.maxHp++; this.hero.hp = this.hero.maxHp; this.cheer(); }
    }

    update(dt: number) {
        if (!this.map) this.chart.soak(this.camera, dt);
        if (this.held(dt)) return;
        const h = this.hero, { plan } = this;
        this.near = null;
        if (actionPressed("map")) {
            const m = new SeaMap(this.ocean, this.chart, plan, this.run.isles.length, (p) => this.iced(p.x, p.y));
            this.map = { draw: () => m.draw(this.art, h, this.clock) };
            playSound(sfx.blip({ volume: 0.2 }));
            return;
        }
        plan.docks.forEach((d, i) => this.offer(d, 2.3, 2, () => { this.to = i; this.leave(); }));
        if (this.near && !this.hook.busy && actionPressed("act")) return (this.near as { text: () => void }).text();

        h.safe = Math.max(0, h.safe - dt);
        this.kindling(dt, !this.hook.busy);
        if (!this.hook.busy) {
            const stick = gamepadStick(0);
            let ix = Number(actionDown("right")) - Number(actionDown("left")) + (Math.abs(stick.x) > 0.2 ? stick.x : 0), iy = Number(actionDown("down")) - Number(actionDown("up")) + (Math.abs(stick.y) > 0.2 ? stick.y : 0);
            const l = Math.hypot(ix, iy);
            if (l > 1) { ix /= l; iy /= l; }
            if (l > 0.2) h.dir = Math.abs(ix) > Math.abs(iy) + 0.01 ? (ix > 0 ? "right" : "left") : Math.abs(iy) > Math.abs(ix) + 0.01 ? (iy > 0 ? "down" : "up") : h.dir;
            // Boats have opinions about stopping.
            this.v.x += (ix * TOP - this.v.x) * Math.min(1, dt * (l > 0.2 ? 1.7 : 0.9));
            this.v.y += (iy * TOP - this.v.y) * Math.min(1, dt * (l > 0.2 ? 1.7 : 0.9));
            this.go(this.v.x * dt, this.v.y * dt);
            if (actionPressed("hook")) { this.hook.fire(h); playSound(sfx.jump({ volume: 0.14 })); }
        } else this.v = { x: this.v.x * 0.9, y: this.v.y * 0.9 };
        if (Math.abs(this.v.x) > 0.6) this.left = this.v.x < 0;
        if (this.hook.flying && Math.abs(STEP[h.dir][0])) this.left = h.dir === "left";
        this.ring(this.hook.update(dt, h, (x, y) => this.find(x, y), (x, y) => this.solid(x, y)));
        this.chart.reveal(h.x, h.y, 10.5);
        this.prowl(dt, () => (x, y) => this.solid(x, y), true);
        this.bump = Math.max(0, this.bump - dt);
        plan.bottles.forEach((b, i) => { if (!this.speech && !this.run.sea!.bottles.includes(i) && Math.hypot(b.x - h.x, b.y - h.y) < 1.2) this.fish(i); });
        if (Math.abs(h.x - REEF) < 11 && Math.hypot(this.v.x, this.v.y) > 1) this.shout("reef", words.REEF);
        if (packed(h.x - 2.2, h.y - 2.2)) { if (this.run.lantern) this.shout("melt", words.MELT_IT); else this.shout("ice", words.PACK_ICE); }
        if (this.run.sea!.melted && Math.hypot(h.x - 23, h.y - 11) < 15) this.shout("last", words.LAST);
        if (!this.clear && h.y < FOG + 1.5) { this.v.y = 4; h.y = Math.max(h.y, FOG + 0.6); if (this.shouted.fog) { if (this.clock > 20) this.shout("fog2", words.THICK); } else this.shout("fog", words.FOG); }

        const speed = Math.hypot(this.v.x, this.v.y);
        if (speed > 1.5 && Math.floor(this.clock * 7) !== Math.floor((this.clock - dt) * 7)) this.wake_.push({ x: h.x - this.v.x * 0.12, y: h.y + 0.25, t: 0 });
        for (const w of this.wake_) w.t += dt;
        this.wake_ = this.wake_.filter((w) => w.t < 1.6);
        this.tilt += (clamp(this.v.x * 0.02, -0.12, 0.12) - this.tilt) * Math.min(1, dt * 4);
        this.trail = [];
        this.tidy(dt, { x: h.x + this.v.x * 0.35, y: h.y + this.v.y * 0.3 + 0.6 });
    }
    /** Move, and bounce off what's hard. */
    private go(dx: number, dy: number) {
        const h = this.hero, r = 0.55, hit = (x: number, y: number) => [[r, 0], [-r, 0], [0, r * 0.7], [0, -r * 0.7]].some(([a, b]) => this.solid(x + a, y + b));
        const knock = () => { if (this.bump <= 0 && Math.hypot(this.v.x, this.v.y) > 2.5) { this.bump = 0.6; playSound(sfx.land({ volume: 0.35 })); this.camera.shake(3); this.burst(h.x, h.y + 0.2, 8, ["#b98a58", "rgba(185,138,88,0)"], 120); } };
        if (hit(h.x, h.y)) { h.x += dx; h.y += dy; return; }
        if (hit(h.x + dx, h.y)) { knock(); this.v.x *= -0.45; } else h.x += dx;
        if (hit(h.x, h.y + dy)) { knock(); this.v.y *= -0.45; } else h.y += dy;
    }

    render() {
        const { props, sea, hero: art } = this.art, { camera: cam, chart, clock, plan, hero: h } = this;
        cam.apply();
        this.ocean.draw(cam);
        chart.draw(cam);
        this.grain();
        const soft = (x: number, y: number) => { const v = clamp((chart.at(x, y) - 0.3) / 0.6, 0, 1); return v * v * (3 - 2 * v); };
        const seen = (p: Spot) => Math.abs(p.x * TILE - cam.pos.x) < VIEW.w / 2 + 80 && Math.abs(p.y * TILE - cam.pos.y) < VIEW.h / 2 + 90;
        const { x: cx, y: cy } = cam.pos;
        // Pack ice, each piece bobbing a little.
        for (let j = Math.floor((cy - 300) / TILE / PACK.step); j * PACK.step * TILE < cy + 300; j++) for (let i = Math.floor((cx - 510) / TILE / PACK.step); i * PACK.step * TILE < cx + 510; i++) {
            const { x, y, k, size, lean } = floe(i, j);
            if (this.iced(x, y, MELT + 0.35) && x > 0.5 && y > 0.5) put(sea.floes[k % 3], x * TILE, y * TILE + Math.sin(clock * 1.2 + k) * 1.5, { alpha: soft(x, y), scale: size, angle: lean + Math.sin(clock * 0.7 + k * 2) * 0.04, flip: k % 2 === 0 });
        }
        // Waves everywhere there's open water, from a fixed scatter.
        for (let j = Math.floor((cy - 290) / 74); j * 74 < cy + 290; j++) for (let i = Math.floor((cx - 500) / 96); i * 96 < cx + 500; i++) {
            const k = i * 7 + j * 13, x = (i * 96 + ((k * 37) % 90)) / TILE, y = (j * 74 + ((k * 53) % 66)) / TILE;
            if (!plan.solid(x, y)) put(props.waves[Math.abs(k) % 3], (x + Math.sin(clock * 0.5 + k) * 0.3) * TILE, y * TILE, { alpha: soft(x, y) * (0.35 + 0.5 * Math.max(0, Math.sin(clock * 0.9 + k * 2.1))) });
        }
        for (const w of this.wake_) put(sea.ripple, w.x * TILE, w.y * TILE, { scale: 0.5 + w.t * 0.8, alpha: (1 - w.t / 1.6) * 0.7 });

        const list: { y: number; draw: () => void }[] = [];
        const stand = (p: Spot, s: Sprite, o: object = {}) => { if (seen(p)) list.push({ y: p.y, draw: () => put(s, p.x * TILE, p.y * TILE, { alpha: soft(p.x, p.y), ...o }) }); };
        for (const r of plan.rocks) stand({ x: r.x, y: r.y + 0.2 }, r.v === 3 ? sea.berg : sea.rocks[r.v], { scale: r.size });
        for (const m of plan.masts) stand({ x: m.x, y: m.y + 0.2 }, sea.mast, { angle: Math.sin(clock + m.y) * 0.03 });
        plan.lands.forEach((l, i) => { const c = plan.docks[i]; const a = { x: c.x + (l.lighthouse.x - l.town.x - l.plan.boat.x) / 4.2, y: c.y + (l.lighthouse.y - l.town.y - l.plan.boat.y) / 4.2 }; stand(a, props.lighthouses[this.run.isles[i]?.stage === 4 && this.run.end !== "dark" ? 1 : 0], { scale: 0.42 }); });
        plan.docks.forEach((d) => stand({ x: d.x, y: d.y - 0.4 }, sea.flag));
        plan.bottles.forEach((b, i) => { if (!this.run.sea!.bottles.includes(i)) stand({ x: b.x, y: b.y + Math.sin(clock * 2 + i) * 0.08 }, sea.bottle, { angle: Math.sin(clock * 1.7 + i) * 0.25 }); });
        for (const s of this.foes) if (seen(s)) list.push({ y: s.y, draw: () => s.draw(props.shadow, soft(s.x, s.y), clock) });
        for (const d of this.drops) list.push({ y: d.y, draw: () => put(d.kind === "oil" ? props.oil : props.heart, d.x * TILE, d.y * TILE - Math.abs(Math.sin(d.t * 4)) * 7) });
        list.push({ y: h.y, draw: () => {
            const x = h.x * TILE, y = h.y * TILE + Math.sin(clock * 2.1) * 2, s = this.left ? -1 : 1, up = this.hook.flying ? 14 : 0;
            if (h.dir === "up") this.hook.draw(h);
            if (h.safe > 0.3 && Math.floor(h.safe * 12) % 2) return;
            put(sea.ripple, x, y + 6, { scale: 1.7, alpha: 0.6 });
            put(props.boat, x, y + 14 - up, { scale: 0.62, flip: this.left, angle: this.tilt + Math.sin(clock * 1.7) * 0.03 });
            put(this.art.folk.finn.side[0], x - s * 24, y + 8 - up, { scale: 0.52, flip: this.left });
            const f = h.dir === "up" || h.dir === "down" ? h.dir : "side";
            put(art.moves[this.hook.busy ? "throw" : "idle"][f][0], x + s * 20, y + 8 - up, { scale: 0.56, flip: h.dir === "left" });
            if (h.dir !== "up") this.hook.draw(h);
        } });
        this.tongue(list);
        for (const s of this.scraps) list.push({ y: s.y, draw: () => put(s.s, s.x * TILE, s.y * TILE - s.z, { angle: s.vx + s.t * 6, alpha: clamp((1.1 - s.t) * 3, 0, 1) }) });
        list.sort((a, b) => a.y - b.y);
        for (const o of list) o.draw();
        renderParticles();
        // The fog bank rolls along the top.
        if (!this.clear) for (let i = -9; i < 10; i++) for (const row of [0, 1, 2, 3]) {
            const x = (Math.floor(cx / 110) + i) * 110 + Math.sin(clock * 0.3 + i * 2 + row) * 26, y = (FOG - 1 - row * 3.4) * TILE + Math.sin(clock * 0.4 + i + row) * 10;
            if (y > cy - 380) put(sea.fog, x, y, { alpha: 0.85 * foggy(y / TILE - 1), scale: 1.5 });
        }
        this.prompt();
        cam.end();
        this.overlay();
    }
}

/** The whole sea on one page. */
class SeaMap {
    private c = document.createElement("canvas");
    constructor(ocean: Ocean, chart: Chart, private plan: Plan, private known: number, private iced: (p: Spot) => boolean) {
        const step = 6, im = ocean.small(step);
        chart.mask(im, step);
        this.c.width = im.width; this.c.height = im.height;
        this.c.getContext("2d")!.putImageData(im, 0, 0);
        this.seen = (p) => chart.knows(p);
    }
    private seen: (p: Spot) => boolean;
    draw({ ui, props, sea }: Art, hero: Spot, clock: number) {
        const h = 486, w = (h * W) / H, x0 = 480 - w / 2 + 60, y0 = 30, k = h / H;
        drawSprite(this.c, vec2(x0, y0), vec2(w, h));
        for (const r of this.plan.rocks) if (this.seen(r) && r.y < H - 5) put(r.v === 3 ? sea.berg : sea.rocks[r.v], x0 + r.x * k, y0 + r.y * k, { scale: 0.24 });
        for (let j = 0; j < 18; j++) for (let i = 0; i < 30; i++) { const f = floe(i, j); if (f.k % 3 && this.iced(f) && this.seen(f)) put(sea.floes[f.k % 3], x0 + f.x * k, y0 + f.y * k, { scale: 0.2 * f.size, angle: f.lean }); }
        for (const m of this.plan.masts) if (this.seen(m)) put(sea.mast, x0 + m.x * k, y0 + m.y * k, { scale: 0.36 });
        this.plan.docks.forEach((d, i) => { if (i < this.known) ui.small.draw(words.NAMES[i], x0 + d.x * k, y0 + d.y * k + 8, INK, "center"); });
        put(props.mark, x0 + hero.x * k, y0 + hero.y * k - 3 - Math.abs(Math.sin(clock * 4)) * 5);
        put(ui.compass, 96, 400);
        ui.bold.draw("The sea", 34, 40, RED);
        ui.text.draw("so far", 34, 66, INK);
        ui.small.draw(`Sea no. ${this.plan.seed}`, 34, 106, INK);
        ui.small.draw("M to fold", 34, 500, INK);
    }
}
