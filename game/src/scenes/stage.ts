import {
    actionDown, actionPressed, clamp, clear, createCamera, drawLine, drawRect, drawSprite, emitParticles, gamepadStick, music, playSound, rand, Scene, sfx, vec2, type Camera, type Sequencer,
} from "@ujjwalvivek/tinyts/core";
import { Hero, STEP } from "../actors/hero";
import { Hook } from "../actors/hook";
import { Slime, type Foe, type Spit } from "../actors/slimes";
import { INK } from "../art/ink";
import { put, type Sprite } from "../art/sheet";
import type { Art } from "../main";
import { step } from "../pick";
import { newIsle, store, type Isle, type Save } from "../save";
import * as story from "../story/common";
import { Speech, VIEW } from "../ui";
import { TILE } from "../world/land";
import { Dark, type Light } from "../world/dark";
import type { Spot } from "../world/town";

export type Travel = (run: Save) => void;
export const GOLD: [string, string] = ["#f3bf4a", "rgba(243,191,74,0)"];

/** Light, laid over whatever it crosses. */
export function ray(ax: number, ay: number, bx: number, by: number, strength = 1) {
    const a = vec2(ax * TILE, ay * TILE), b = vec2(bx * TILE, by * TILE);
    for (const [w, o] of [[17, 0.16], [9, 0.3], [3.2, 0.95]]) drawLine(a, b, w < 4 ? `rgba(255,249,224,${o * strength})` : `rgba(243,191,74,${o * strength})`, w);
}
interface Drop extends Spot { kind: "oil" | "heart"; t: number }

/** What the island and the cellar share: the hero, the sword, the hook, things that drop, talk, and the paper it's all on. */
export abstract class Stage extends Scene {
    readonly hero: Hero;
    readonly hook: Hook;
    readonly camera: Camera;
    foes: Foe[] = [];
    speech: Speech | null = null;
    map: { draw(): void } | null = null;
    drops: Drop[] = [];
    protected scraps: { x: number; y: number; vx: number; vy: number; z: number; vz: number; s: Sprite; t: number }[] = [];
    protected splats: (Spot & { s: Sprite; t: number })[] = [];
    shots: Spit[] = [];
    protected trail: (Spot & { a: number })[] = [];
    protected clock = 0;
    protected freeze = 0;
    /** Seconds into fainting. */
    fading = 0;
    /** Seconds into walking through to the other place, or out of arriving. */
    private leaving = 0;
    private arriving = 0.5;
    private saveIn = 6;
    protected near: { text: () => void; x: number; y: number } | null = null;
    protected song: Sequencer | null = null;
    /** Seconds since the lantern last breathed fire, and where it was pointing. */
    private flame = { t: 9, x: 0, y: 0, fx: 0, fy: 0, done: new Set<object>() };
    private dark = new Dark();
    private last = 0;

    constructor(name: string, protected art: Art, readonly run: Save, protected travel: Travel, w: number, h: number) {
        super(name);
        this.hero = new Hero(art.hero);
        this.hook = new Hook(art.cellar.anchor);
        this.hero.slick = (x, y) => this.icy(x, y);
        this.camera = createCamera({ size: vec2(VIEW.w, VIEW.h), bounds: { pos: vec2(0, 0), size: vec2(w * TILE, h * TILE) } });
        Object.assign(this.hero, { hp: run.hp, maxHp: run.maxHp });
    }

    /** What's been done on this island. */
    get isle(): Isle { return (this.run.isles[this.run.isle] ??= newIsle()); }
    get stage() { return this.isle.stage as story.Stage; }
    set stage(s: story.Stage) { this.isle.stage = s; }
    get oil() { return this.run.oil; }
    set oil(n: number) { this.run.oil = n; }

    protected play(song: Sequencer) { this.song?.stop(); this.song = song; song.play(); }
    onEnter() { this.save(); }
    onExit() { this.song?.stop(); this.save(); }

    /** Write where you are into the run, then keep it. */
    save() {
        this.run.hp = this.hero.hp || this.hero.maxHp;
        this.run.maxHp = this.hero.maxHp;
        this.note();
        store(this.run);
    }
    protected abstract note(): void;
    abstract solid(x: number, y: number): boolean;
    /** Ice underfoot. */
    protected icy(_x: number, _y: number) { return false; }
    /** How dark it is here, 0 to 1, and what gives off light besides you. */
    protected gloom() { return 0; }
    protected lights(): Light[] { return []; }
    /** The lantern's flame passed here. */
    protected scorch(_x: number, _y: number) {}

    say(name: string, pages: string[], done?: () => void) {
        this.speech = new Speech(this.art.ui, name, pages, () => { this.speech = null; done?.(); this.save(); });
    }
    /** Say something, then wait for an answer. */
    ask(pages: string[], answers: string[], done: (pick: number) => void) {
        const s = new Speech(this.art.ui, "", pages, () => { this.speech = null; done(s.pick); this.save(); }, answers);
        this.speech = s;
    }
    protected offer(p: Spot, r: number, up: number, text: () => void) {
        const h = this.hero;
        if (!this.near && Math.hypot(p.x - h.x, (p.y - h.y) * 1.1) < r) this.near = { text, x: p.x, y: p.y - up };
    }
    protected leave() { this.leaving = 0.001; playSound(sfx.teleport({ volume: 0.12 })); }
    protected abstract arrive(): void;

    protected burst(x: number, y: number, count: number, color: [string, string], speed: number) {
        emitParticles({ pos: vec2(x * TILE, y * TILE), count, life: [0.25, 0.6], speed: [speed * 0.3, speed], size: [3, 6], sizeEnd: [0.5, 1], color, damping: 0.94 });
    }
    protected scatter(p: Spot, art: Sprite[], v: number, fx = 0, fy = 0) {
        for (let i = 0; i < 9; i++) this.scraps.push({ x: p.x + rand(-0.4, 0.4), y: p.y, vx: rand(-2, 2) + fx * 2, vy: rand(-0.8, 0.8) + fy, z: rand(4, 14), vz: rand(50, 130), s: art[v % art.length], t: 0 });
    }

    // ── Steps every place takes ───────────────────────────────────────────

    /** Talk, fading and pauses. Returns true when the world should stand still. */
    protected held(dt: number): boolean {
        this.clock += dt;
        this.arriving = Math.max(0, this.arriving - dt);
        if (this.map) {
            if (actionPressed("map") || actionPressed("act") || actionPressed("slash")) { this.map = null; playSound(sfx.blip({ volume: 0.15 })); }
            return true;
        }
        if (this.leaving) {
            this.leaving += dt;
            if (this.leaving > 0.45) { this.leaving = 0; this.arrive(); }
            return true;
        }
        if (this.speech) {
            if (this.speech.update(dt)) playSound(sfx.blip({ volume: 0.05 }));
            const by = step();
            if (by && this.speech.move(by)) playSound(sfx.blip({ volume: 0.15 }));
            if (actionPressed("act") || actionPressed("slash")) this.speech.next();
            return true;
        }
        if (this.fading) {
            const was = this.fading;
            this.fading += dt;
            if (was < 1.1 && this.fading >= 1.1) {
                const h = this.hero;
                this.hook.drop();
                Object.assign(h, { hp: h.maxHp, safe: 1, dir: "down" });
                this.wake();
                h.update(0.3, 0, 0, (x, y) => this.solid(x, y));
                this.trail = [];
            }
            if (this.fading > 2) { this.fading = 0; this.say("", this.woke); }
            return true;
        }
        if (this.freeze > 0) { this.freeze -= dt; return true; }
        return false;
    }
    /** What to say about it. */
    protected woke = story.WAKE.well;
    /** Put the hero back on their feet somewhere safe. */
    protected abstract wake(): void;

    /** Read the controls and move. */
    protected steer(dt: number, solid: (x: number, y: number) => boolean) {
        const h = this.hero;
        if (this.hook.busy) { h.hold(dt); return; }
        if (actionPressed("slash") && h.slash()) playSound(sfx.dash({ volume: 0.16 }));
        if (this.run.hook && actionPressed("hook") && h.free) { this.hook.fire(h); playSound(sfx.jump({ volume: 0.14 })); h.hold(0); return; }
        this.kindling(dt, h.free);
        h.guarding = !!this.run.mirror && actionDown("guard") && h.free;
        const stick = gamepadStick(0);
        const ix = Number(actionDown("right")) - Number(actionDown("left")) + (Math.abs(stick.x) > 0.2 ? stick.x : 0);
        const iy = Number(actionDown("down")) - Number(actionDown("up")) + (Math.abs(stick.y) > 0.2 ? stick.y : 0);
        h.update(dt, ix, iy, solid);
        const last = this.trail[this.trail.length - 1];
        const gap = last ? Math.hypot(h.x - last.x, h.y - last.y) : 9;
        if (gap > 0.72) { this.trail.push({ x: h.x, y: h.y, a: last ? Math.atan2(h.y - last.y, h.x - last.x) : 0 }); if (this.trail.length > 70) this.trail.shift(); }
    }

    /** Breathe fire, if there's a lantern to do it with. */
    protected kindling(dt: number, free = true) {
        const h = this.hero;
        if (this.run.lantern && this.flame.t > 0.55 && actionPressed("flame") && free) {
            const [fx, fy] = STEP[h.dir];
            Object.assign(this.flame, { t: 0, x: h.x, y: h.y, fx, fy });
            this.flame.done.clear();
            playSound(sfx.explosion({ volume: 0.13 }));
        }
        this.breathe(dt);
    }
    /** The flame reaches out about two tiles, and everything on the way feels it. */
    private breathe(dt: number) {
        const f = this.flame, h = this.hero;
        f.t += dt;
        if (f.t > 0.32) return;
        const far = 0.6 + Math.min(1, f.t / 0.2) * 1.8;
        for (let d = 0.6; d <= far; d += 0.3) this.scorch(f.x + f.fx * d, f.y + f.fy * d);
        for (const s of [...this.foes]) {
            const dx = s.x - f.x, dy = s.y - f.y, along = dx * f.fx + dy * f.fy, off = Math.abs(dx * f.fy - dy * f.fx);
            if (s.under || f.done.has(s) || along < 0 || along > far + s.girth || off > 0.75 + s.girth * 0.5) continue;
            f.done.add(s);
            const was = s.burnt ? s.burnt(h.x, h.y) : s.hit(h.x, h.y);
            this.burst(s.x, s.y - 0.5, 14, ["#e8743a", "rgba(243,191,74,0)"], 130);
            if (was === "dead") this.fell(s);
            else if (was === "strip") this.stripped(s);
            if (was !== "clink") playSound(sfx.hit({ volume: 0.25 }));
        }
        for (const s of this.shots) if (!s.light && Math.hypot(s.x - f.x - f.fx * 1.4, s.y - f.y - f.fy * 1.4) < 1.1) s.t = 9;
    }

    /** Is this inside the sword's swing? */
    protected inSwing(p: Spot, r: number) {
        const h = this.hero, [fx, fy] = STEP[h.dir];
        const dx = p.x - h.x, dy = p.y - (h.y - 0.2), d = Math.hypot(dx, dy);
        return d < 1.55 + r && (d < 0.55 + r * 0.5 || (dx * fx + dy * fy) / d > 0.15);
    }
    /** Swing at everything alive. Returns true if it met something. */
    protected fight(): boolean {
        const h = this.hero;
        let hit = false;
        for (const s of [...this.foes]) {
            if (s.under || !this.inSwing(s, s.girth)) continue;
            hit = true;
            const was = s.hit(h.x, h.y);
            if (was === "clink") { playSound(sfx.coin({ volume: 0.18 })); this.burst(s.x, s.y - 0.7, 6, ["#f7ead0", "rgba(247,234,208,0)"], 150); continue; }
            this.burst(s.x, s.y - 0.5, was === "dead" ? 22 : 10, ["#5f9f7c", "rgba(43,37,54,0)"], was === "dead" ? 190 : 130);
            if (was === "hurt") playSound(sfx.hit({ volume: 0.3 }));
            else this.fell(s);
        }
        // Burrs go back where they came from. Light doesn't care about swords.
        for (const s of this.shots) if (!s.back && !s.light && this.inSwing(s, 0.5)) {
            const dx = s.from.x - s.x, dy = s.from.y - 0.3 - s.y, d = Math.hypot(dx, dy) || 1;
            Object.assign(s, { back: true, vx: (dx / d) * 13, vy: (dy / d) * 13, t: 0 });
            playSound(sfx.bounce({ volume: 0.3 }));
            this.freeze = 0.05;
        }
        if (hit) { this.freeze = 0.055; this.camera.shake(2.5); }
        return hit;
    }
    protected fell(s: Foe) {
        const [fx, fy] = STEP[this.hero.dir];
        playSound(sfx.enemyDeath({ volume: 0.3 }));
        this.foes.splice(this.foes.indexOf(s), 1);
        this.splats.push({ x: s.x, y: s.y, s: this.art.props.splats[this.splats.length % 3], t: 0 });
        if (s instanceof Slime && s.big) for (const a of [-0.8, 0.8]) {
            const k = new Slime(this.art.slime, s.x, s.y, false);
            k.hit(s.x - fx + fy * a, s.y - fy + fx * a);
            k.hp = 2;
            this.foes.push(k);
        }
        else if (s.oily) this.drops.push({ x: s.x, y: s.y, kind: "oil", t: 0 });
        else if (rand(0, 1) < 0.5) this.drops.push({ x: s.x, y: s.y, kind: "heart", t: 0 });
    }

    /** Take a hit from something at x, y. */
    protected harm(x: number, y: number) {
        const h = this.hero;
        if (this.hook.flying || h.safe > 0) return false;
        if (h.covers(x, y)) { this.blocked(); return false; }
        if (!h.hurt(x, y)) return false;
        this.hook.drop();
        playSound(sfx.hit({ volume: 0.45 }));
        this.camera.shake(6);
        this.freeze = 0.07;
        if (h.hp <= 0) { this.fading = 0.001; playSound(sfx.death({ volume: 0.35 })); }
        return true;
    }

    /** Something met the shield. */
    protected blocked() {
        this.hero.safe = Math.max(this.hero.safe, 0.25);
        playSound(sfx.bounce({ volume: 0.25 }));
        this.camera.shake(2);
        const [fx, fy] = STEP[this.hero.dir];
        this.burst(this.hero.x + fx * 0.6, this.hero.y - 0.5 + fy * 0.5, 7, ["#fff8e0", "rgba(243,191,74,0)"], 110);
    }
    /** Move everything that's alive, and see if it touched you. */
    protected prowl(dt: number, solid: (s: Foe) => (x: number, y: number) => boolean, awake: boolean) {
        const h = this.hero, spit = (s: Spit) => { this.shots.push(s); playSound(s.light ? sfx.laser({ volume: 0.1 }) : sfx.jump({ volume: 0.12 })); };
        for (const s of this.foes) {
            if (Math.hypot(s.x - h.x, s.y - h.y) > 18) continue;
            s.update(dt, h, solid(s), awake, spit);
            if (s.under || s.z > 15 || Math.hypot(s.x - h.x, (s.y - h.y) * 1.2) >= s.reach) continue;
            if (h.covers(s.x, s.y) && !this.hook.flying) s.bumped?.(h.x, h.y);
            this.harm(s.x, s.y);
        }
        this.fly(dt);
    }
    /** What stops something flying low. */
    protected abstract stops(x: number, y: number): boolean;
    private fly(dt: number) {
        const h = this.hero;
        for (const s of [...this.shots]) {
            s.t += dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            const gone = () => { this.shots.splice(this.shots.indexOf(s), 1); this.burst(s.x, s.y, 7, s.light ? GOLD : ["#c07fae", "rgba(43,37,54,0)"], 80); };
            if (s.back) {
                const f = this.foes.find((q) => !q.under && Math.hypot(q.x - s.x, q.y - 0.3 - s.y) < q.girth + 0.35);
                if (f) { gone(); if (f.hit(s.x - s.vx, s.y - s.vy) === "dead" || f.spits) { if (this.foes.includes(f)) this.fell(f); } continue; }
            } else if (Math.hypot(h.x - s.x, h.y - 0.35 - s.y) < 0.55 && !this.hook.flying) {
                if (h.covers(s.x - s.vx, s.y - s.vy)) {
                    const [fx, fy] = STEP[h.dir];
                    Object.assign(s, { back: true, x: h.x + fx * 0.6, y: h.y - 0.35 + fy * 0.6, vx: fx * 12, vy: fy * 12, t: 0 });
                    this.blocked();
                    continue;
                }
                this.harm(s.x - s.vx, s.y - s.vy); gone(); continue;
            }
            if (s.t > 4 || this.stops(s.x, s.y + 0.2)) gone();
        }
    }

    /** Things the hook can bring back anywhere: what dropped, and most of what's alive. */
    protected grab(x: number, y: number) {
        const h = this.hero;
        const d = this.drops.find((q) => Math.hypot(q.x - x, q.y - y) < 0.7);
        if (d) return { kind: "loose" as const, pull: (a: number, b: number) => { d.x = a; d.y = b; return this.drops.includes(d); } };
        const s = this.foes.find((q) => Math.hypot(q.x - x, q.y - 0.2 - y) < q.girth + 0.42);
        if (!s) return null;
        const was = s.hooked(h.x, h.y);
        this.freeze = 0.05;
        this.burst(s.x, s.y - 0.5, 8, ["#f7ead0", "rgba(247,234,208,0)"], 120);
        if (was === "stun") return { kind: "stop" as const };
        if (was === "strip") { this.stripped(s); return { kind: "stop" as const }; }
        return { kind: "loose" as const, pull: (a: number, b: number) => { if (!this.solid(a, b)) { s.x = a; s.y = b; } return this.foes.includes(s); } };
    }
    protected stripped(_s: Foe) {}
    protected ring(note: string) {
        if (note === "catch") playSound(sfx.coin({ volume: 0.16 }));
        if (note === "clink") playSound(sfx.bounce({ volume: 0.2 }));
        if (note === "land") playSound(sfx.land({ volume: 0.22 }));
    }

    /** Drops, scraps, splats, the camera and the save. */
    protected tidy(dt: number, look: Spot) {
        const h = this.hero;
        for (const d of [...this.drops]) {
            d.t += dt;
            const dx = h.x - d.x, dy = h.y - d.y, r = Math.hypot(dx, dy) || 1;
            if (d.t > 0.35 && r < 2.2) { d.x += (dx / r) * dt * 8; d.y += (dy / r) * dt * 8; }
            if (d.t > 0.35 && r < 1) {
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
        this.camera.follow(vec2(look.x * TILE, look.y * TILE - 20), { deadZone: vec2(18, 12), speed: 5 });
        this.camera.update(dt);
        if ((this.saveIn -= dt) < 0) { this.saveIn = 6; this.save(); }
    }

    // ── Drawing ───────────────────────────────────────────────────────────

    protected grain() {
        const { x, y } = this.camera.pos, n = 512;
        for (let j = Math.floor((y - 280) / n); j * n < y + 280; j++) for (let i = Math.floor((x - 490) / n); i * n < x + 490; i++) drawSprite(this.art.grain, vec2(i * n, j * n), vec2(n, n));
    }
    protected drawTrail() {
        this.trail.forEach((d, i) => put(this.art.props.dash, d.x * TILE, d.y * TILE, { angle: d.a, alpha: Math.min(0.85, i / 25) }));
    }
    /** Add drops, scraps and the hero to what's drawn back to front. */
    protected small(list: { y: number; draw: () => void }[]) {
        const { props } = this.art, h = this.hero;
        for (const d of this.drops) list.push({ y: d.y, draw: () => { put(props.shadow, d.x * TILE, d.y * TILE, { scale: 0.5 }); put(d.kind === "oil" ? props.oil : props.heart, d.x * TILE, d.y * TILE - Math.abs(Math.sin(d.t * 4)) * 7); } });
        for (const s of this.shots) list.push({ y: s.y + 0.4, draw: () => {
            put(props.shadow, s.x * TILE, s.y * TILE + 12, { scale: 0.45 });
            if (s.light) { const d = Math.hypot(s.vx, s.vy); ray(s.x, s.y, s.x - (s.vx / d) * 0.7, s.y - (s.vy / d) * 0.7); }
            else put(this.art.cellar.seed, s.x * TILE, s.y * TILE, { angle: this.clock * 9, rgb: s.back ? [1, 0.9, 0.5] : undefined });
        } });
        for (const s of this.scraps) list.push({ y: s.y, draw: () => put(s.s, s.x * TILE, s.y * TILE - s.z, { alpha: clamp((1.1 - s.t) * 3, 0, 1), angle: s.vx + s.t * 6 }) });
        this.tongue(list);
        list.push({ y: h.y, draw: () => { if (h.dir === "up") this.hook.draw(h); h.draw(props.shadow, this.art.desert.shield); if (h.dir !== "up") this.hook.draw(h); } });
    }
    protected tongue(list: { y: number; draw: () => void }[]) {
        const f = this.flame, h = this.hero;
        if (f.t < 0.34) list.push({ y: h.y + (f.fy < 0 ? -0.05 : 0.05), draw: () => put(this.art.snow.puff[Math.min(3, Math.floor(f.t / 0.085))], (f.x + f.fx * 0.35) * TILE - Math.abs(f.fy) * 40, f.y * TILE - 15 + f.fy * 46, { angle: (f.fy * Math.PI) / 2, flip: f.fx < 0 }) });
    }
    /** Lay the dark over everything, less what the lights reach. */
    protected shade() {
        const h = this.hero, own = this.run.lantern ? 4.4 : 2.1, dt = clamp(this.clock - this.last, 0, 0.05), f = this.flame;
        this.last = this.clock;
        const lights: Light[] = [{ x: h.x, y: h.y - 0.4, r: own }, ...this.lights()];
        if (f.t < 0.4) lights.push({ x: f.x + f.fx * 1.6, y: f.y + f.fy * 1.6 - 0.4, r: 3.4 });
        this.dark.draw(this.camera, this.gloom(), lights, dt, this.clock);
    }
    protected prompt() {
        if (!this.near || this.speech) return;
        const { ui } = this.art, y = this.near.y * TILE - 34 + Math.sin(this.clock * 4) * 2;
        put(ui.key, this.near.x * TILE - 18, y);
        ui.bold.draw("E", this.near.x * TILE, y + 10, INK, "center");
    }

    protected overlay() {
        const { props, ui } = this.art, h = this.hero;
        const veil = Math.max(this.leaving / 0.4, this.arriving / 0.5, this.fading ? Math.sin(clamp(this.fading / 2.2, 0, 1) * Math.PI) * 1.5 : 0);
        if (veil > 0) drawRect(vec2(0, 0), vec2(VIEW.w, VIEW.h), `rgba(243,230,200,${Math.min(1, veil)})`);
        if (this.map) {
            clear("#f1e4c6");
            for (const x of [0, 512]) for (const y of [0, 512]) drawSprite(this.art.grain, vec2(x, y), vec2(512, 512));
            this.map.draw();
            return;
        }
        // Two rows once there are more than eight.
        for (let r = 0; r * 8 < h.maxHp; r++) put(ui.hearts[clamp(h.maxHp - r * 8, 1, 8) - 1], 12, 10 + r * 40);
        for (let i = 0; i < h.maxHp; i++) put(i < h.hp ? props.heart : props.noHeart, 38 + (i % 8) * 30, 39 + Math.floor(i / 8) * 40, { scale: h.hp === 1 && i === 0 ? 1 + Math.sin(this.clock * 9) * 0.08 : 1 });
        this.panel();
        this.speech?.draw(props, this.clock);
    }
    /** The corner opposite the hearts. */
    protected panel(need = 0) {
        const { props, ui } = this.art;
        put(ui.oil, VIEW.w - 108, 10);
        put(props.oil, VIEW.w - 84, 43, { scale: 0.95 });
        ui.text.draw(need ? `${this.oil}/${need}` : `${this.oil}`, VIEW.w - 64, 25, INK);
    }
    protected cheer() { music.victory({ volume: 0.4 }).play(); }
}
