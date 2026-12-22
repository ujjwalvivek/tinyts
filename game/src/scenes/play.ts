import {
    actionDown, actionPressed, clamp, clear, createCamera, drawLine, drawRect, drawSprite, emitParticles, gamepadStick, music, playSound, rand, renderParticles, Scene, sfx, vec2, type Sequencer,
} from "@ujjwalvivek/tinyts/core";
import { Hero, STEP } from "../actors/hero";
import { Slime } from "../actors/slimes";
import { INK } from "../art/ink";
import type { Facing } from "../art/people";
import { put, type Sprite } from "../art/sheet";
import type { Art } from "../main";
import { store, type Save } from "../save";
import * as story from "../story";
import { MapScreen, Speech, VIEW } from "../ui";
import { Chart } from "../world/explore";
import { Ground } from "../world/ground";
import { H, makeLand, TILE, W, type Land, type Thing } from "../world/land";
import { TOWN, type Spot } from "../world/town";

const LAMP = "#f3bf4a";
interface Drop extends Spot { kind: "oil" | "heart"; t: number }
interface Folk extends Spot { who: story.Who; face: Facing; flip: boolean }

export class Play extends Scene {
    readonly land: Land;
    readonly hero: Hero;
    readonly chart = new Chart();
    readonly ground: Ground;
    readonly camera = createCamera({ size: vec2(VIEW.w, VIEW.h), bounds: { pos: vec2(0, 0), size: vec2(W * TILE, H * TILE) } });
    slimes: Slime[] = [];
    stage: story.Stage = 0;
    oil = 0;
    chests: boolean[];
    speech: Speech | null = null;
    map: MapScreen | null = null;
    private drops: Drop[] = [];
    private cut = new Map<Thing, number>();
    private scraps: { x: number; y: number; vx: number; vy: number; z: number; vz: number; s: Sprite; t: number }[] = [];
    private splats: (Spot & { s: Sprite; t: number })[] = [];
    private trail: (Spot & { a: number })[] = [];
    private folk: Folk[];
    private clock = 0;
    private freeze = 0;
    private fading = 0;
    private saveIn = 6;
    private litAt = -9;
    private song: Sequencer | null = null;
    private near: { text: () => void; x: number; y: number } | null = null;

    constructor(private art: Art, seed: number, saved: Save | null) {
        super("play");
        this.land = makeLand(seed);
        this.ground = new Ground(this.land);
        this.hero = new Hero(art.hero);
        this.chests = saved?.chests ?? this.land.chests.map(() => false);
        const t = (p: Spot) => this.town(p);
        this.folk = [
            { ...t(TOWN.maren), who: "maren", face: "down", flip: false },
            { ...t(TOWN.finn), who: "finn", face: "side", flip: false },
            { ...t(TOWN.odile), who: "odile", face: "down", flip: false },
        ];
        Object.assign(this.hero, t(TOWN.hero));
        if (saved) {
            Object.assign(this.hero, { x: saved.x, y: saved.y, hp: saved.hp, maxHp: saved.maxHp });
            this.stage = saved.stage as story.Stage;
            this.oil = saved.oil;
            this.chart.unpack(saved.chart);
        }
        this.slimes = this.land.slimes.map((s) => new Slime(art.slime, s.x, s.y, s.big));
        this.camera.pos.set(this.hero.x * TILE, this.hero.y * TILE - 20);
        this.camera.update(0);
    }

    onEnter() {
        this.song = music.adventure({ volume: 0.22, bpm: 88 });
        this.song.play();
    }
    onExit() { this.song?.stop(); this.save(); }

    private town(p: Spot): Spot { return { x: p.x + this.land.town.x, y: p.y + this.land.town.y }; }
    private inTown(p: Spot) { const x = p.x - this.land.town.x, y = p.y - this.land.town.y; return x > 1 && x < 20.5 && y > 3 && y < 16.5; }

    save() {
        store({ v: 1, seed: this.land.seed, x: this.hero.x, y: this.hero.y, hp: this.hero.hp || this.hero.maxHp, maxHp: this.hero.maxHp, oil: this.oil, stage: this.stage, chests: this.chests, chart: this.chart.pack() });
    }

    say(name: string, pages: string[], done?: () => void) {
        this.speech = new Speech(this.art.ui, name, pages, () => { this.speech = null; done?.(); this.save(); });
    }

    // ── Things to do ──────────────────────────────────────────────────────

    /** What the E key would do from here. */
    private look() {
        this.near = null;
        const h = this.hero, { land } = this;
        const offer = (p: Spot, r: number, up: number, text: () => void) => {
            if (!this.near && Math.hypot(p.x - h.x, (p.y - h.y) * 1.1) < r) this.near = { text, x: p.x, y: p.y - up };
        };
        for (const f of this.folk) offer(f, 1.7, 2.2, () => this.chat(f));
        land.chests.forEach((c, i) => { if (!this.chests[i]) offer(c, 1.4, 1.5, () => this.open(i)); });
        const way = (d: number, a: string, b: string) => (Math.abs(d) < 10 ? "" : d > 0 ? a : b);
        const lx = land.lighthouse.x - land.town.x - 13, ly = land.lighthouse.y - land.town.y - 10;
        offer(this.town(TOWN.sign), 1.4, 1.6, () => this.say("", story.sign([way(ly, "south", "north"), way(lx, "east", "west")].filter(Boolean).join(" and ") || "nearby")));
        offer(this.town(TOWN.well), 1.6, 2.8, () => { h.hp = h.maxHp; playSound(sfx.powerup({ volume: 0.25 })); this.say("", story.WELL); });
        offer({ x: this.town(TOWN.gate).x, y: this.town(TOWN.gate).y + 0.3 }, 1.6, 3.2, () => this.say("", this.stage === 2 ? story.GATE_OPEN : story.GATE_SHUT));
        offer({ x: land.lighthouse.x, y: land.lighthouse.y + 0.4 }, 1.6, 2.2, () => this.say("", story.LIGHTHOUSE));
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
        music.victory({ volume: 0.4 }).play();
        this.camera.shake(3);
        for (const l of TOWN.lamps.map((p) => this.town(p))) this.burst(l.x, l.y - 1.7, 18, [LAMP, "rgba(232,116,58,0)"], 90);
    }

    private open(i: number) {
        const c = this.land.chests[i];
        this.chests[i] = true;
        playSound(sfx.powerup({ volume: 0.35 }));
        this.burst(c.x, c.y - 0.8, 14, [LAMP, "rgba(243,191,74,0)"], 80);
        if (i % 2 === 0) { this.hero.maxHp++; this.hero.hp = this.hero.maxHp; this.say("", story.FOUND_HEART); }
        else { this.chart.reveal(c.x, c.y, 20); this.say("", story.FOUND_INK); }
    }

    private burst(x: number, y: number, count: number, color: [string, string], speed: number) {
        emitParticles({ pos: vec2(x * TILE, y * TILE), count, life: [0.25, 0.6], speed: [speed * 0.3, speed], size: [3, 6], sizeEnd: [0.5, 1], color, damping: 0.94 });
    }

    // ── The sword ─────────────────────────────────────────────────────────

    private strike() {
        const h = this.hero, [fx, fy] = STEP[h.dir];
        const cut = (p: Spot, r: number) => {
            const dx = p.x - h.x, dy = p.y - (h.y - 0.2), d = Math.hypot(dx, dy);
            return d < 1.55 + r && (d < 0.55 || (dx * fx + dy * fy) / d > 0.15);
        };
        let hit = false;
        for (const s of [...this.slimes]) {
            if (!cut(s, s.big ? 0.5 : 0.25)) continue;
            hit = true;
            const dead = s.hit(h.x, h.y);
            this.burst(s.x, s.y - 0.5, dead ? 22 : 10, ["#5f9f7c", "rgba(43,37,54,0)"], dead ? 190 : 130);
            if (!dead) { playSound(sfx.hit({ volume: 0.3 })); continue; }
            playSound(sfx.enemyDeath({ volume: 0.3 }));
            this.slimes.splice(this.slimes.indexOf(s), 1);
            this.splats.push({ x: s.x, y: s.y, s: this.art.props.splats[this.splats.length % 3], t: 0 });
            if (s.big) for (const a of [-0.8, 0.8]) {
                const k = new Slime(this.art.slime, s.x, s.y, false);
                k.hit(s.x - fx + fy * a, s.y - fy + fx * a);
                k.hp = 2;
                this.slimes.push(k);
            }
            else this.drops.push({ x: s.x, y: s.y, kind: "oil", t: 0 });
        }
        for (const b of this.around()) {
            if (b.kind !== "bush" || this.cut.has(b) || !cut(b, 0.1)) continue;
            this.cut.set(b, this.clock);
            playSound(sfx.land({ volume: 0.2 }));
            for (let i = 0; i < 9; i++) this.scraps.push({ x: b.x + rand(-0.4, 0.4), y: b.y, vx: rand(-2, 2) + fx * 2, vy: rand(-0.8, 0.8) + fy, z: rand(4, 14), vz: rand(50, 130), s: this.art.props.scraps[b.v % 3], t: 0 });
            if (rand(0, 1) < 0.22) this.drops.push({ x: b.x, y: b.y, kind: "heart", t: 0 });
        }
        if (hit) { this.freeze = 0.055; this.camera.shake(2.5); }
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
        this.clock += dt;
        if (this.map) {
            if (actionPressed("map") || actionPressed("act") || actionPressed("slash")) { this.map = null; playSound(sfx.blip({ volume: 0.15 })); }
            return;
        }
        this.chart.soak(this.camera, dt);
        if (this.speech) {
            if (this.speech.update(dt)) playSound(sfx.blip({ volume: 0.05 }));
            if (actionPressed("act") || actionPressed("slash")) this.speech.next();
            return;
        }
        if (this.fading) return this.faint(dt);
        if (this.freeze > 0) { this.freeze -= dt; return; }
        if (actionPressed("map")) { this.map = new MapScreen(this.land, this.chart); playSound(sfx.blip({ volume: 0.2 })); return; }

        const h = this.hero, solid = this.land.solid;
        this.look();
        if (this.near && (actionPressed("act") || (actionPressed("slash") && this.near.text && this.folk.some((f) => Math.hypot(f.x - h.x, f.y - h.y) < 1.7)))) return this.near.text();
        if (actionPressed("slash") && h.slash()) playSound(sfx.dash({ volume: 0.16 }));

        const stick = gamepadStick(0);
        const ix = Number(actionDown("right")) - Number(actionDown("left")) + (Math.abs(stick.x) > 0.2 ? stick.x : 0);
        const iy = Number(actionDown("down")) - Number(actionDown("up")) + (Math.abs(stick.y) > 0.2 ? stick.y : 0);
        h.update(dt, ix, iy, solid);
        if (h.striking) this.strike();
        this.chart.reveal(h.x, h.y, 10.5);

        // The red line of where you've been.
        const last = this.trail[this.trail.length - 1];
        const gap = last ? Math.hypot(h.x - last.x, h.y - last.y) : 9;
        if (gap > 0.72) { this.trail.push({ x: h.x, y: h.y, a: last ? Math.atan2(h.y - last.y, h.x - last.x) : 0 }); if (this.trail.length > 70) this.trail.shift(); }

        for (const s of this.slimes) {
            if (Math.hypot(s.x - h.x, s.y - h.y) > 16) continue;
            const kept = (x: number, y: number) => solid(x, y) || this.inTown({ x, y });
            s.update(dt, h, this.inTown(s) ? solid : kept, !this.inTown(h));
            if (s.z < 15 && Math.hypot(s.x - h.x, (s.y - h.y) * 1.2) < s.reach && h.hurt(s.x, s.y)) {
                playSound(sfx.hit({ volume: 0.45 }));
                this.camera.shake(6);
                this.freeze = 0.07;
                if (h.hp <= 0) { this.fading = 0.001; playSound(sfx.death({ volume: 0.35 })); }
            }
        }
        for (const d of [...this.drops]) {
            d.t += dt;
            const dx = h.x - d.x, dy = h.y - d.y, r = Math.hypot(dx, dy);
            if (d.t > 0.35 && r < 2.2) { d.x += (dx / r) * dt * 8; d.y += (dy / r) * dt * 8; }
            if (d.t > 0.35 && r < 0.6) {
                this.drops.splice(this.drops.indexOf(d), 1);
                playSound(sfx.coin({ volume: 0.3 }));
                if (d.kind === "oil") this.oil++;
                else h.hp = Math.min(h.maxHp, h.hp + 1);
            }
        }
        for (const s of this.scraps) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z = Math.max(0, s.z + s.vz * dt); s.vz -= 330 * dt; if (!s.z) s.vx = s.vy = 0; }
        this.scraps = this.scraps.filter((s) => s.t < 1.1);
        for (const s of this.splats) s.t += dt;
        this.splats = this.splats.filter((s) => s.t < 9);

        this.camera.follow(vec2(h.x * TILE, h.y * TILE - 20), { deadZone: vec2(18, 12), speed: 5 });
        this.camera.update(dt);
        if ((this.saveIn -= dt) < 0) { this.saveIn = 6; this.save(); }
    }

    /** Out of hearts: the page washes out and you wake by the well. */
    private faint(dt: number) {
        const was = this.fading;
        this.fading += dt;
        if (was < 1.1 && this.fading >= 1.1) {
            const h = this.hero;
            Object.assign(h, this.town(TOWN.hero), { hp: h.maxHp, safe: 1, dir: "down" });
            h.update(0.3, 0, 0, this.land.solid);
            this.trail = [];
            this.camera.pos.set(h.x * TILE, h.y * TILE - 20);
            this.camera.update(0);
        }
        if (this.fading > 2) { this.fading = 0; this.say("", story.WAKE); }
    }

    // ── Drawing ───────────────────────────────────────────────────────────

    render() {
        const { props, ui, folk } = this.art;
        const { camera: cam, land, hero, clock, chart } = this;
        cam.apply();
        this.ground.draw(cam);
        chart.draw(cam);
        this.bearings();

        const soft = (x: number, y: number) => { const v = clamp((chart.at(x, y) - 0.3) / 0.6, 0, 1); return v * v * (3 - 2 * v); };
        const seen = (p: Spot, m = 3) => Math.abs(p.x * TILE - cam.pos.x) < VIEW.w / 2 + m * TILE && p.y * TILE > cam.pos.y - VIEW.h / 2 - TILE && p.y * TILE < cam.pos.y + VIEW.h / 2 + m * 2 * TILE;
        const at = (s: Sprite, p: Spot, o = {}) => put(s, p.x * TILE, p.y * TILE, { alpha: soft(p.x, p.y), ...o });

        for (const w of land.waves) if (seen(w, 1)) at(props.waves[w.v % 3], { x: w.x + Math.sin(clock * 0.5 + w.v) * 0.25, y: w.y }, { alpha: soft(w.x, w.y) * Math.max(0, Math.sin(clock * 0.9 + w.v * 2.1 + w.x)) * 0.8 });
        this.trail.forEach((d, i) => put(props.dash, d.x * TILE, d.y * TILE, { angle: d.a, alpha: Math.min(0.85, i / 25) }));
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
        const lit = this.stage === 2;
        stand(this.town(TOWN.well), props.well);
        stand(this.town(TOWN.sign), props.sign);
        stand({ ...this.town(TOWN.gate), y: this.town(TOWN.gate).y + 0.02 }, props.gates[lit ? 1 : 0]);
        TOWN.lamps.forEach((l, i) => stand(this.town(l), props.lamps[lit && clock - this.litAt > i * 0.25 ? 1 : 0]));
        const boat = this.town(TOWN.boat);
        stand({ x: boat.x, y: boat.y + Math.sin(clock * 1.5) * 0.05 }, props.boat, { angle: Math.sin(clock * 1.2) * 0.02, alpha: soft(pier.x + 3, pier.y) });
        stand(land.lighthouse, props.lighthouses[0]);
        land.chests.forEach((c, i) => stand(c, props.chests[this.chests[i] ? 1 : 0]));
        const g = this.town({ x: TOWN.garden.x0, y: TOWN.garden.y0 }), gw = TOWN.garden.x1 - TOWN.garden.x0;
        for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) stand({ x: g.x + 0.35 + i * 0.58, y: g.y + 0.6 + r * 0.66 }, props.crops[r]);
        for (let x = 0; x < gw - 0.1; x++) { stand({ x: g.x + x + 0.5, y: g.y }, props.fence); stand({ x: g.x + x + 0.5, y: g.y + 2.45 }, props.fence); }
        for (const f of this.folk) stand(f, folk[f.who][f.face][Math.floor(clock * 1.7 + f.x) % 2], { flip: f.flip, alpha: f.who === "finn" ? soft(pier.x + 3, pier.y) : soft(f.x, f.y) });
        for (const s of this.slimes) if (seen(s)) list.push({ y: s.y, draw: () => s.draw(props.shadow, soft(s.x, s.y), clock) });
        for (const d of this.drops) list.push({ y: d.y, draw: () => { put(props.shadow, d.x * TILE, d.y * TILE, { scale: 0.5 }); put(d.kind === "oil" ? props.oil : props.heart, d.x * TILE, d.y * TILE - Math.abs(Math.sin(d.t * 4)) * 7); } });
        for (const s of this.scraps) list.push({ y: s.y, draw: () => put(s.s, s.x * TILE, s.y * TILE - s.z, { alpha: clamp((1.1 - s.t) * 3, 0, 1), angle: s.vx + s.t * 6 }) });
        list.push({ y: hero.y, draw: () => hero.draw(props.shadow) });
        list.sort((a, b) => a.y - b.y);
        for (const o of list) o.draw();
        TOWN.houses.forEach((b, i) => {
            const p = this.town(b), t = (clock * 0.35 + i * 0.4) % 1;
            for (const k of [t, (t + 0.5) % 1]) put(props.smoke, (p.x + b.w / 2) * TILE - 38 + Math.sin(k * 5 + i) * 5, (p.y - 3.9) * TILE - k * 34, { alpha: soft(p.x, p.y) * Math.sin(k * Math.PI) * 0.7, scale: 0.5 + k * 0.7 });
        });
        renderParticles();
        if (this.near && !this.speech) {
            const y = this.near.y * TILE - 34 + Math.sin(clock * 4) * 2;
            put(ui.key, this.near.x * TILE - 18, y);
            ui.bold.draw("E", this.near.x * TILE, y + 10, INK, "center");
        }
        cam.end();
        this.overlay();
    }

    /** Paper grain, and the thin lines old charts carry from a compass on the shore. */
    private bearings() {
        const { x, y } = this.camera.pos, n = 512;
        for (let j = Math.floor((y - 280) / n); j * n < y + 280; j++) for (let i = Math.floor((x - 490) / n); i * n < x + 490; i++) drawSprite(this.art.grain, vec2(i * n, j * n), vec2(n, n));
        const c = this.town({ x: 29, y: 15 });
        for (let i = 0; i < 32; i++) {
            const a = (i / 32) * Math.PI * 2;
            drawLine(vec2(c.x * TILE, c.y * TILE), vec2(c.x * TILE + Math.cos(a) * 4600, c.y * TILE + Math.sin(a) * 4600), i % 8 ? "rgba(43,37,54,0.07)" : "rgba(200,64,47,0.16)", i % 8 ? 1 : 1.4);
        }
    }

    private overlay() {
        const { props, ui } = this.art, h = this.hero;
        if (this.fading) {
            const a = Math.min(1, Math.sin(clamp(this.fading / 2.2, 0, 1) * Math.PI) * 1.5);
            drawRect(vec2(0, 0), vec2(VIEW.w, VIEW.h), `rgba(243,230,200,${a})`);
        }
        if (this.map) {
            clear("#f1e4c6");
            for (const x of [0, 512]) for (const y of [0, 512]) drawSprite(this.art.grain, vec2(x, y), vec2(512, 512));
            this.map.draw(ui, props, h, this.chests, this.clock);
            return;
        }
        put(ui.hearts[clamp(h.maxHp - 4, 0, 2)], 12, 10);
        for (let i = 0; i < h.maxHp; i++) put(i < h.hp ? props.heart : props.noHeart, 38 + i * 30, 39, { scale: h.hp === 1 && i === 0 ? 1 + Math.sin(this.clock * 9) * 0.08 : 1 });
        if (this.stage > 0) {
            put(ui.oil, VIEW.w - 108, 10);
            put(props.oil, VIEW.w - 84, 43, { scale: 0.95 });
            ui.text.draw(this.stage === 1 ? `${this.oil}/${story.NEED}` : `${this.oil}`, VIEW.w - 64, 25, INK);
        }
        this.speech?.draw(props, this.clock);
    }
}

