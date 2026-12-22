import { actionPressed, clamp, music, playSound, rand, renderParticles, sfx, type Sequencer } from "@ujjwalvivek/tinyts/core";
import type { Boss } from "../actors/boss";
import { Crab, Thistle } from "../actors/cellarfoes";
import { Eye, Scarab, Scorpion } from "../actors/desertfoes";
import { Frostling, Moth, Snowman } from "../actors/snowfoes";
import { Barnacle, Flounder } from "../actors/tidefoes";
import { STEP } from "../actors/hero";
import type { Catch } from "../actors/hook";
import { Slime, type Foe } from "../actors/slimes";
import { INK } from "../art/ink";
import { put, type Sprite } from "../art/sheet";
import type { Art } from "../main";
import type { Deep, Save } from "../save";
import * as words from "../story/common";
import type { DungeonWords } from "../story/common";
import { CellarMap, VIEW } from "../ui";
import { CellarFloor } from "../world/cellar";
import type { Light } from "../world/dark";
import { DH, DW, doorLine, FLOAT, ICE, inDoor, makeDungeon, TIDE, WALL, WATER, type Door, type Dungeon, type FoeKind, type Room, type Side } from "../world/dungeon";
import { Chart } from "../world/explore";
import { solved, trace, type Beam, type Statue, type Way } from "../world/light";
import { blocked, TILE } from "../world/land";
import type { Spot } from "../world/town";
import { GOLD, ray, Stage, type Travel } from "./stage";

const WAY: Record<string, Way> = { right: 0, down: 1, left: 2, up: 3 };

/** How long a torch burns, in seconds. */
const BURN = 13;

/** A dungeon: rooms that ink in as you enter them, keys, locks, puzzles and a boss. */
export abstract class Under extends Stage {
    protected abstract readonly words: DungeonWords;
    protected abstract makeBoss(arena: Room): Boss;
    protected abstract tune(): Sequencer;
    /** The treasure's picture and whether you have it. */
    protected abstract treasure(): [Sprite, boolean];
    readonly plan: Dungeon;
    readonly chart = new Chart();
    readonly deep: Deep;
    readonly floor: CellarFloor;
    /** The same floor with the water up, laid over it as it rises. */
    private wet?: CellarFloor;
    boss: Boss;
    here: Room;
    crate: Spot | null = null;
    private from: Spot;
    private spread = 0;
    private pots: (Spot & { v: number })[];
    private pans: (Spot & { t: number; vx: number; vy: number; s: Sprite })[] = [];
    /** This room's statues, and where its light goes just now. */
    private statues: Statue[] = [];
    private beams: Beam[] = [];
    private shining = 0;
    /** The water in the Works, 0 out to 1 in, and how far round the wheels have gone. */
    private water = 1;
    /** How long each torch in here has left. */
    private fires: number[] = [];
    private keepers: Spot | null = null;
    /** What the hook is bringing you. */
    private hauled: Spot | null = null;

    constructor(art: Art, run: Save, travel: Travel) {
        super("under", art, run, travel, DW, DH);
        this.plan = makeDungeon(run.seed, run.isle);
        this.floor = new CellarFloor(this.plan, run.isle);
        if (this.plan.wheels) this.wet = new CellarFloor(this.plan, run.isle, true);
        const { start, rooms } = this.plan;
        this.water = this.isle.deep?.low ? 0 : 1;
        this.deep = this.isle.deep ??= { ...start, keys: 0, bosskey: false, boss: false, plate: false, opened: [], got: [], cleared: [], seen: [] };
        const arena = rooms.find((r) => r.role === "boss")!;
        this.boss = this.makeBoss(arena);
        if (this.deep.boss) { this.boss.mood = "gone"; if (this.stage < 3) this.keepers = { x: this.boss.x, y: this.boss.y + 1 }; }
        this.pots = this.plan.pots.map((p, i) => ({ ...p, v: i }));
        Object.assign(this.hero, { x: this.deep.x, y: this.deep.y });
        this.here = this.roomAt(this.hero) ?? rooms[0];
        // Never wake up in the ring with it.
        if (this.here === arena && !this.deep.boss) { Object.assign(this.hero, start); this.here = rooms[0]; }
        this.from = { ...this.hero };
        for (const id of this.deep.seen) this.chart.revealBox(...box(rooms[id]), this.from, 999);
        this.chart.settle();
        this.enter(this.here);
        this.camera.pos.set(this.focus().x * TILE, this.focus().y * TILE - 20);
        this.camera.update(0);
    }

    onEnter() { super.onEnter(); this.play(this.tune()); }

    protected note() { this.run.place = "cellar"; this.deep.x = this.hero.x; this.deep.y = this.hero.y; }
    protected arrive() { this.save(); Object.assign(this.deep, this.plan.start, { low: false }); this.run.place = "island"; this.travel(this.run); }
    protected wake() {
        const { plan, deep } = this, door = plan.doors.find((d) => d.gate === "boss")!;
        const fought = this.here.role === "boss";
        if (fought && !deep.boss) { this.boss = this.makeBoss(this.here); this.play(this.tune()); }
        this.locked = false;
        // Back at the stairs, with the water how it was when you first came down them.
        if (!fought) deep.low = false;
        this.woke = fought ? this.words.door : words.WAKE.stairs;
        // Nobody wants to walk the whole way back for another go at it.
        Object.assign(this.hero, fought ? { x: door.x, y: plan.rooms[door.a].y + 1.2 } : plan.start);
        this.enter(fought ? plan.rooms[door.a] : plan.rooms[0]);
        this.camera.pos.set(this.focus().x * TILE, this.focus().y * TILE - 20);
    }

    private roomAt(p: Spot, m = 0) { return this.plan.rooms.find((r) => p.x > r.x + m && p.x < r.x + r.w - m && p.y > r.y + m && p.y < r.y + r.h - m); }
    /** Look at the middle of the room, leaning towards the hero. */
    private focus(): Spot {
        const r = this.here, h = this.hero, k = 0.5;
        return { x: r.x + r.w / 2 + (h.x - r.x - r.w / 2) * k, y: r.y + r.h / 2 + (h.y - r.y - r.h / 2) * k };
    }

    private enter(r: Room) {
        this.here = r;
        this.from = { x: this.hero.x, y: this.hero.y };
        this.spread = this.deep.seen.includes(r.id) ? 99 : 0;
        if (!this.deep.seen.includes(r.id)) this.deep.seen.push(r.id);
        this.shots = [];
        this.crate = r.crate && !this.deep.plate ? { ...r.crate } : r.plate ? { ...r.plate } : null;
        this.foes = this.deep.cleared.includes(r.id) ? [] : r.foes.map((f) => this.foe(f.kind, f.x, f.y));
        const leans = this.deep.leans?.[r.id];
        this.statues = (r.light?.statues ?? []).map((s, i) => ({ ...s, lean: leans === undefined ? s.lean : ((leans >> i) & 1) as 0 | 1 }));
        this.shining = 0;
        this.fires = (r.fires ?? []).map(() => 0);
    }

    private foe(kind: FoeKind, x: number, y: number): Foe {
        const { cellar, desert, slime, snow } = this.art;
        if (kind === "thistle") return new Thistle(cellar.thistle, x, y);
        if (kind === "crab") return new Crab(cellar, x, y);
        if (kind === "scorpion") return new Scorpion(desert.scorpion, x, y);
        if (kind === "eye") return new Eye(desert.eye, x, y);
        if (kind === "scarab") return new Scarab(desert.scarab, x, y);
        if (kind === "snowman") return new Snowman(snow.snowman, x, y);
        if (kind === "frostling") return new Frostling(slime, snow.shell, x, y);
        if (kind === "moth") return new Moth(snow.moth, x, y);
        if (kind === "barnacle") return new Barnacle(this.art.drowned.barnacle, x, y);
        if (kind === "flounder") return new Flounder(this.art.drowned.flounder, (a, b) => this.flooded(a, b), x, y);
        return new Slime(slime, x, y, kind === "big");
    }

    // ── What's in the way ─────────────────────────────────────────────────

    /** The room's doors drop while there's a fight on. */
    private locked = false;
    private shut(d: Door) {
        if (d.gate === "lock" || d.gate === "boss" || d.gate === "ice") { if (!this.deep.opened.includes(d.id)) return true; }
        if (d.gate === "bars" && !this.deep.plate) return true;
        if (d.gate === "sun" && !this.deep.lit?.includes(d.a)) return true;
        return this.locked && (d.a === this.here.id || d.b === this.here.id);
    }
    solid(x: number, y: number) {
        const t = this.plan.tile(x, y);
        return t === WALL || t === WATER || (t === TIDE && !this.deep.low) || (t === FLOAT && !!this.deep.low) || this.block(x, y);
    }
    /** Water a fish could use. */
    private flooded(x: number, y: number) { const t = this.plan.tile(x, y); return t === WATER || (t === TIDE && !this.deep.low) || (t === FLOAT && !!this.deep.low); }
    /** With the boss gone its puddles have thawed enough to stand on. */
    protected icy(x: number, y: number) { return this.plan.tile(x, y) === ICE && !(this.here.role === "boss" && this.boss.mood === "gone"); }
    protected gloom() { const r = this.here; return r.dark && !this.deep.lit?.includes(r.id) && !(r.role === "boss" && this.boss.mood === "gone") ? 1 : 0; }
    protected lights(): Light[] {
        const r = this.here, out: Light[] = [];
        this.fires.forEach((t, i) => { if (t > 0) out.push({ x: r.fires![i].x, y: r.fires![i].y - 0.8, r: 4.2 * clamp(t / 2, 0.4, 1) }); });
        if (r.role === "boss") out.push(...(this.boss.lights?.() ?? []));
        // Moths carry a little light about with them, mostly yours.
        for (const f of this.foes) if (f instanceof Moth) out.push({ x: f.x, y: f.y - 0.9, r: 1.1 });
        return out;
    }
    /** Torches catch, ice goes, and pots don't care for it either. */
    protected scorch(x: number, y: number) {
        const r = this.here, { plan, deep } = this;
        r.fires?.forEach((f, i) => {
            if (deep.lit?.includes(r.id) || Math.hypot(f.x - x, f.y - y) > 0.8) return;
            if (this.fires[i] < BURN - 1) { playSound(sfx.powerup({ volume: 0.18 })); this.burst(f.x, f.y - 1, 12, GOLD, 90); }
            this.fires[i] = BURN;
        });
        if (r.role === "boss" && this.boss.burn?.(x, y)) { playSound(sfx.powerup({ volume: 0.18 })); this.burst(x, y - 0.8, 12, GOLD, 90); }
        for (const s in r.doors) {
            const d = plan.doors[r.doors[s as Side]!], at = { x: d.x, y: doorLine(d) };
            if (d.gate !== "ice" || deep.opened.includes(d.id) || Math.hypot(at.x - x, at.y - y) > 1.2) continue;
            deep.opened.push(d.id);
            playSound(sfx.explosion({ volume: 0.25 }));
            this.camera.shake(4);
            this.burst(at.x, at.y - 0.5, 26, ["#dff0f5", "rgba(185,219,230,0)"], 160);
            this.scatter(at, this.art.snow.chip, 0);
            this.save();
        }
        for (const p of [...this.pots]) if (Math.hypot(p.x - x, p.y - y) < 0.5) this.smash(p);
    }
    /** Things that stand on the floor, and closed doors. */
    private block(x: number, y: number) {
        const { plan } = this, on = (p: Spot | null, r: number) => !!p && Math.abs(x - p.x) < r && Math.abs(y - p.y) < r;
        for (const p of plan.posts) if (on(p, 0.36)) return true;
        for (const p of this.pots) if (on(p, 0.38)) return true;
        for (const p of plan.boulders) if (on(p, 0.5)) return true;
        const r = this.here;
        if (r.prize && !r.prize.loose && this.shown(r) && on(r.prize, 0.42)) return true;
        if (!this.deep.plate && on(this.crate, 0.48)) return true;
        if (r.light) for (const q of [...r.light.lamps, ...r.light.suns, ...r.light.statues]) if (on(q, 0.42)) return true;
        if (r.fires) for (const q of r.fires) if (on(q, 0.34)) return true;
        if (r.wheels) for (const q of r.wheels) if (on(q, 0.4)) return true;
        if (r.role === "boss" && this.boss.solid(x, y)) return true;
        for (const s in r.doors) { const d = plan.doors[r.doors[s as Side]!]; if (this.shut(d) && inDoor(d, x, y)) return true; }
        return false;
    }
    /** Chests in a room that locks turn up once it's quiet. */
    private shown(r: Room) { return !r.fight || this.deep.cleared.includes(r.id); }

    // ── Things to do ──────────────────────────────────────────────────────

    private look() {
        this.near = null;
        // No reaching for things on the way past.
        if (this.hero.glide) return;
        const { plan, deep } = this, r = this.here;
        if (r.prize && !r.prize.loose && !deep.got.includes(r.id) && this.shown(r)) this.offer(r.prize, 1.4, 1.5, () => this.take(r));
        if (r.note) this.offer({ x: r.note.x, y: r.note.y + 0.2 }, 1.2, 1.8, () => this.say("", this.words.notes[r.note!.n]));
        if (r.role === "entrance") this.offer({ x: plan.start.x, y: r.y + r.h + 0.8 }, 1.5, 0.4, () => this.leave());
        if (this.keepers) this.offer(this.keepers, 1.4, 1.6, () => {
            this.keepers = null;
            this.stage = 3;
            playSound(sfx.powerup({ volume: 0.35 }));
            this.say("", this.words.keeper);
        });
        else if (r.role === "boss" && this.boss.mood === "gone") this.offer({ x: this.boss.x, y: this.boss.y - 1 }, 2, 2, () => this.leave());
        for (const q of r.wheels ?? []) this.offer({ x: q.x, y: q.y + 0.1 }, 1.65, 1.8, () => {
            deep.low = !deep.low;
            playSound(sfx.explosion({ volume: 0.16 }));
            playSound(sfx.land({ volume: 0.35 }));
            this.camera.shake(5);
            this.stepOff(q);
            this.save();
        });
        this.statues.forEach((q, i) => this.offer({ x: q.x, y: q.y + 0.3 }, 1.35, 1.7, () => {
            q.lean = (q.lean ^ 1) as 0 | 1;
            (deep.leans ??= {})[r.id] = this.statues.reduce((n, p, k) => n | (p.lean << k), 0);
            playSound(sfx.land({ volume: 0.3 }));
            this.burst(this.statues[i].x, this.statues[i].y, 6, ["#d8b48c", "rgba(43,37,54,0)"], 60);
        }));
        for (const s in r.doors) {
            const d = plan.doors[r.doors[s as Side]!];
            if (d.gate === "ice" && !deep.opened.includes(d.id)) this.offer({ x: d.x, y: doorLine(d) }, 1.5, 1.7, () => this.say("", this.run.lantern ? words.ICE_WARM : words.ICE_DOOR));
            if ((d.gate !== "lock" && d.gate !== "boss") || deep.opened.includes(d.id)) continue;
            const p = { x: d.x, y: doorLine(d) + (d.gate === "lock" && (d.side === "e" || d.side === "w") ? 0.3 : 0) };
            this.offer(p, 1.7, 1.7, () => {
                if (d.gate === "boss" ? !deep.bosskey : !deep.keys) return this.say("", d.gate === "boss" ? this.words.bossLocked : this.words.locked);
                if (d.gate === "lock") deep.keys--;
                deep.opened.push(d.id);
                playSound(sfx.menuAccept({ volume: 0.35 }));
                this.camera.shake(2);
                this.burst(p.x, p.y - 0.6, 14, GOLD, 90);
                this.save();
            });
        }
    }

    /** The floor you had a foot on has gone, so shuffle in beside the wheel. */
    private stepOff(wheel: Spot) {
        const h = this.hero, solid = (x: number, y: number) => this.solid(x, y);
        if (!blocked(h.x, h.y, solid)) return;
        let best = 99, to: Spot = h;
        for (let y = -1.6; y <= 1.6; y += 0.2) for (let x = -1.6; x <= 1.6; x += 0.2) {
            const p = { x: wheel.x + x, y: wheel.y + y }, d = Math.hypot(p.x - h.x, p.y - h.y) + Math.hypot(x, y) * 0.5;
            if (d < best && !blocked(p.x, p.y, solid)) { best = d; to = p; }
        }
        Object.assign(h, { x: to.x, y: to.y });
    }
    private take(r: Room) {
        const { kind, x, y } = r.prize!;
        this.deep.got.push(r.id);
        playSound(sfx.powerup({ volume: 0.35 }));
        this.burst(x, y - 0.8, 16, GOLD, 90);
        if (kind === "key") this.deep.keys++;
        if (kind === "bosskey") this.deep.bosskey = true;
        if (kind === "hook" || kind === "mirror" || kind === "lantern") { this.run[kind] = true; this.cheer(); }
        if (kind === "heart") { this.hero.maxHp++; this.hero.hp = this.hero.maxHp; }
        this.say("", this.words.prize[kind]);
    }

    // ── The sword and the hook ────────────────────────────────────────────

    private strike() {
        const [fx, fy] = STEP[this.hero.dir];
        this.fight();
        for (const p of [...this.pots]) if (this.inSwing(p, 0.2)) this.smash(p, fx, fy);
        const b = this.boss;
        if (this.here.role !== "boss" || b.mood === "gone" || !this.inSwing(b, b.body)) return;
        const was = b.hit();
        this.freeze = 0.06;
        this.camera.shake(was === "clink" ? 1.5 : 4);
        if (was === "clink") { playSound(sfx.bounce({ volume: 0.25 })); return; }
        playSound(sfx.hit({ volume: 0.4 }));
        this.burst(b.x, b.y - 0.4, 16, GOLD, 170);
        if (was === "round") { playSound(sfx.explosion({ volume: 0.3 })); this.camera.shake(9); this.shots = []; }
        if (was === "dead") this.felled();
    }
    private felled() {
        const b = this.boss;
        playSound(sfx.explosion({ volume: 0.45 }));
        this.camera.shake(14);
        this.freeze = 0.25;
        for (let i = 0; i < 7; i++) this.burst(b.x + rand(-1.6, 1.6), b.y + rand(-1.4, 1), 22, i % 2 ? GOLD : ["#6d8f5a", "rgba(43,37,54,0)"], 220);
        this.scatter(b, this.art.props.scraps, 0);
        this.scatter(b, this.art.props.scraps, 1);
        this.shots = [];
        this.locked = false;
        this.deep.boss = true;
        this.hero.maxHp++;
        this.hero.hp = this.hero.maxHp;
        this.keepers = { x: b.x, y: b.y + 1 };
        this.song?.stop();
        this.cheer();
        this.save();
    }
    private smash(p: Spot & { v: number }, fx = 0, fy = 0) {
        this.pots.splice(this.pots.indexOf(p), 1);
        playSound(sfx.land({ volume: 0.3 }));
        this.scatter(p, this.art.cellar.shards, p.v, fx, fy);
        if (rand(0, 1) < 0.34) this.drops.push({ x: p.x, y: p.y, kind: "heart", t: 0 });
    }
    protected stripped(s: Foe) {
        const dx = this.hero.x - s.x, dy = this.hero.y - s.y, d = Math.hypot(dx, dy) || 1;
        this.pans.push({ x: s.x, y: s.y, t: 0, vx: (dx / d) * 5 - dy / d, vy: (dy / d) * 5 + dx / d, s: s instanceof Scarab ? this.art.desert.scarab.ball : s instanceof Snowman ? this.art.snow.snowman.nose : s instanceof Frostling ? this.art.snow.chip[0] : this.art.cellar.pan });
        playSound(sfx.coin({ volume: 0.25 }));
    }

    private find(x: number, y: number, fx: number, fy: number): Catch | null {
        const off = (p: Spot) => Math.abs((p.x - x) * fy) + Math.abs((p.y - y) * fx), along = (p: Spot) => Math.abs((p.x - x) * fx + (p.y - y) * fy);
        const hits = (p: Spot, side: number) => off(p) < side && along(p) < 0.35;
        for (const p of this.plan.posts) if (hits(p, 0.8)) return { kind: "post", ...p };
        const b = this.boss, r = this.here;
        if (r.role === "boss" && b.mood !== "gone") {
            const v = b.grip(x, y);
            if (v) {
                playSound(sfx.enemyDeath({ volume: 0.35 }));
                this.burst(v.x, v.y, 18, ["#a4679a", "rgba(43,37,54,0)"], 150);
                this.camera.shake(v.big ? 8 : 4);
                this.freeze = 0.08;
                return { kind: "loose", pull: v.pull };
            }
            if (b.solid(x, y)) return { kind: "stop" };
        }
        if (r.prize?.loose && !this.deep.got.includes(r.id) && hits(r.prize, 0.8)) {
            this.hauled = { ...r.prize };
            return { kind: "loose", pull: (a, c) => { this.hauled = { x: a, y: c }; return true; }, done: () => { this.hauled = null; this.take(r); } };
        }
        const c = this.crate;
        if (c && !this.deep.plate && hits(c, 0.6)) return { kind: "loose", pull: (a, q) => this.drag(c, fx ? a : c.x, fy ? q : c.y) };
        const got = this.grab(x, y);
        if (got) return got;
        const pot = this.pots.find((p) => hits(p, 0.5));
        if (pot) { this.smash(pot); return { kind: "stop" }; }
        return this.plan.tile(x, y) === WALL || r.doors && Object.values(r.doors).some((id) => this.shut(this.plan.doors[id!]) && inDoor(this.plan.doors[id!], x, y)) ? { kind: "stop" } : null;
    }
    private drag(c: Spot, x: number, y: number): boolean {
        const p = this.here.plate!, was = { ...c };
        const step = this.plan.tile(x, y);
        if (step === WALL || step === WATER) return false;
        c.x = x; c.y = y;
        const over = (a: number, b: number, m: number) => Math.min(a, b) <= m && Math.max(a, b) >= m;
        if (Math.abs(p.y - y) < 0.3 && over(was.x, x, p.x) && Math.abs(was.x - p.x) < 1.5) {
            Object.assign(c, p);
            this.deep.plate = true;
            playSound(sfx.explosion({ volume: 0.2 }));
            this.camera.shake(5);
            this.burst(p.x, p.y, 16, GOLD, 100);
            this.save();
            return false;
        }
        return true;
    }

    // ── Each step ─────────────────────────────────────────────────────────

    update(dt: number) {
        if (!this.map) {
            if (this.spread < 40) { this.spread += dt * 15; this.chart.revealBox(...box(this.here), this.from, this.spread); }
            this.chart.soak(this.camera, dt * 1.6);
        }
        if (this.held(dt)) return;
        const h = this.hero, solid = (x: number, y: number) => this.solid(x, y);
        if (actionPressed("map")) {
            const m = new CellarMap(this.plan, this.deep, this.words.name), { ui, props, cellar } = this.art;
            this.map = { draw: () => m.draw(ui, props, cellar, h, this.clock) };
            playSound(sfx.blip({ volume: 0.2 }));
            return;
        }
        this.look();
        if (this.near && !this.hook.busy && actionPressed("act")) return this.near.text();
        this.steer(dt, solid);
        this.ring(this.hook.update(dt, h, (x, y, fx, fy) => this.find(x, y, fx, fy), solid));
        if (h.striking) this.strike();

        const now = this.roomAt(h);
        if (now && now !== this.here && !this.hook.busy) this.enter(now);
        const was = this.locked, r = this.here, inside = !!this.roomAt(h, 0.8);
        if (r.role === "boss") {
            if (this.boss.mood === "asleep" && inside && h.y < r.y + r.h - 1.6) { this.boss.wake(); this.locked = true; this.play(music.battle({ volume: 0.24 })); this.camera.shake(6); }
            else if (this.boss.mood !== "asleep") this.locked = this.boss.mood !== "gone";
        } else this.locked = r.fight && this.foes.length > 0 && (was || inside);
        if (this.locked !== was) { playSound(sfx.land({ volume: 0.4 })); this.camera.shake(3); }

        const inRoom = (x: number, y: number) => solid(x, y) || x < r.x || y < r.y || x > r.x + r.w || y > r.y + r.h;
        const swims = (x: number, y: number) => (solid(x, y) && !this.flooded(x, y)) || x < r.x || y < r.y || x > r.x + r.w || y > r.y + r.h;
        this.water += clamp(Number(!this.deep.low) - this.water, -dt * 1.3, dt * 1.3);
        this.prowl(dt, (s) => (s instanceof Flounder ? swims : inRoom), inside && this.clock > 1);
        if (r.role === "boss") this.boss.update(dt, h, (s) => { this.shots.push(s); playSound(s.light ? sfx.laser({ volume: 0.1 }) : sfx.jump({ volume: 0.12 })); }, (x, y) => this.harm(x, y), (what, x, y) => {
            this.camera.shake(what === "zap" ? 1 : 6);
            playSound(what === "crack" ? sfx.explosion({ volume: 0.3 }) : what === "zap" ? sfx.laser({ volume: 0.14 }) : sfx.land({ volume: 0.4 }));
            this.burst(x, y, what === "crack" ? 26 : 10, GOLD, 170);
        });
        if (r.role === "boss") for (const s of [...this.shots]) if (s.back && this.boss.solid(s.x, s.y)) { this.shots.splice(this.shots.indexOf(s), 1); this.burst(s.x, s.y, 10, GOLD, 120); this.boss.struck?.(); }
        this.shine(dt);
        this.torches(dt);
        if (r.foes.length && !this.foes.length && !this.deep.cleared.includes(r.id)) {
            this.deep.cleared.push(r.id);
            if (r.fight) { music.levelUp({ volume: 0.25 }).play(); if (r.prize) this.burst(r.prize.x, r.prize.y - 0.6, 20, GOLD, 110); }
        }
        for (const p of this.pans) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.95; p.vy *= 0.95; }
        this.pans = this.pans.filter((p) => p.t < 3);
        this.tidy(dt, this.focus());
    }

    protected stops(x: number, y: number) {
        const { light, fires } = this.here;
        return !!fires?.some((p) => Math.hypot(p.x - x, p.y - y) < 0.4) || this.plan.tile(x, y) === WALL || this.plan.posts.some((p) => Math.hypot(p.x - x, p.y - y) < 0.4) || !!light && [...light.lamps, ...light.suns, ...light.statues].some((p) => Math.hypot(p.x - x, p.y - y) < 0.4);
    }

    /** All of them at once, or none of it counts. */
    private torches(dt: number) {
        const r = this.here;
        if (!r.fires || this.deep.lit?.includes(r.id)) return;
        const was = this.fires.filter((t) => t > 0).length;
        this.fires = this.fires.map((t) => Math.max(0, t - dt));
        if (this.fires.filter((t) => t > 0).length < was) playSound(sfx.land({ volume: 0.12 }));
        if (this.fires.some((t) => t <= 0)) return;
        (this.deep.lit ??= []).push(r.id);
        music.levelUp({ volume: 0.25 }).play();
        this.camera.shake(5);
        for (const q of r.fires) this.burst(q.x, q.y - 1, 26, GOLD, 170);
        this.save();
    }
    /** Follow the light round the room, and open the way on when it gets home. */
    private shine(dt: number) {
        const r = this.here, h = this.hero;
        this.beams = [];
        if (!r.light) return;
        const p = { ...r.light, statues: this.statues }, wall = (x: number, y: number) => this.plan.tile(x, y) === WALL;
        const who = this.hook.flying ? undefined : { x: h.x, y: h.y - 0.2, way: WAY[h.dir], shield: h.guarding };
        this.beams = r.light.lamps.map((l) => trace(p, l, wall, who));
        const done = this.deep.lit?.includes(r.id);
        // Hold it there a moment, so it doesn't go off by accident on the way past.
        this.shining = !done && solved(p, wall, who) ? this.shining + dt : 0;
        if (this.shining < 0.45) return;
        (this.deep.lit ??= []).push(r.id);
        playSound(sfx.powerup({ volume: 0.4 }));
        music.levelUp({ volume: 0.25 }).play();
        this.camera.shake(5);
        for (const q of r.light.suns) this.burst(q.x, q.y - 0.5, 26, GOLD, 170);
        this.save();
    }

    // ── Drawing ───────────────────────────────────────────────────────────

    render() {
        const { props, cellar } = this.art, { camera: cam, plan, chart, clock, deep } = this;
        cam.apply();
        this.floor.draw(cam);
        this.wet?.draw(cam, this.water);
        chart.draw(cam);
        this.grain();
        const soft = (x: number, y: number) => { const v = clamp((chart.at(x, y) - 0.3) / 0.6, 0, 1); return v * v * (3 - 2 * v); };
        const seen = (p: Spot) => Math.abs(p.x * TILE - cam.pos.x) < VIEW.w / 2 + 90 && Math.abs(p.y * TILE - cam.pos.y) < VIEW.h / 2 + 90;
        const at = (s: Sprite, p: Spot, o = {}) => put(s, p.x * TILE, p.y * TILE, { alpha: soft(p.x, p.y), ...o });

        for (const r of plan.rooms) if (seen({ x: r.x + 8, y: r.y + 5 }) || r === this.here) {
            if (r.plate) at(cellar.plates[deep.plate ? 1 : 0], { x: r.plate.x, y: r.plate.y + 0.1 });
            // Small waves where the water is.
            for (let i = 0; i < 26; i++) {
                const x = r.x + ((i * 37 + r.id * 11) % (r.w * 4)) / 4 + 0.5, y = r.y + ((i * 23 + r.id * 5) % (r.h * 4)) / 4 + 0.4;
                if (plan.tile(x, y) === WATER && plan.tile(x + 0.5, y) === WATER && plan.tile(x - 0.5, y) === WATER) at(props.waves[i % 3], { x: x + Math.sin(clock * 0.6 + i) * 0.2, y }, { alpha: soft(x, y) * Math.max(0, Math.sin(clock * 1.1 + i * 2.1)) * 0.8 });
            }
        }
        if (plan.wheels) this.drawRafts(soft);
        this.drawTrail();
        for (const s of this.splats) at(s.s, s, { alpha: clamp((9 - s.t) / 3, 0, 1) * 0.8 });
        const e = plan.rooms[0];
        at(cellar.stairs, { x: e.x + 8, y: e.y + e.h + 2.4 });
        if (this.here.role === "boss" && this.boss.mood !== "gone") this.boss.drawFloor(props.dash, cellar.crack, clock);

        const list: { y: number; draw: () => void }[] = [];
        const stand = (p: Spot, s: Sprite, o = {}) => { if (seen(p)) list.push({ y: p.y, draw: () => at(s, p, o) }); };
        for (const d of plan.doors) {
            const side = d.side === "e" || d.side === "w", mine = this.locked && (d.a === this.here.id || d.b === this.here.id);
            if (!this.shut(d)) continue;
            if (d.gate === "ice" && !deep.opened.includes(d.id)) {
                const v = [plan.rooms[d.a], plan.rooms[d.b]].some((r) => deep.seen.includes(r.id)) ? 1 : 0;
                stand({ x: d.x, y: side ? d.y + 0.9 : doorLine(d) + 0.5 }, side ? this.art.snow.slab : this.art.snow.block, { alpha: v });
                continue;
            }
            const kind = mine && (d.gate !== "lock" || deep.opened.includes(d.id)) && !(d.gate === "boss" && !deep.opened.includes(d.id)) ? "bars" : d.gate === "bars" || d.gate === "sun" ? "bars" : d.gate === "boss" ? "boss" : "lock";
            // A door shows as soon as either of its rooms does.
            const near = [plan.rooms[d.a], plan.rooms[d.b]].some((r) => deep.seen.includes(r.id)) ? 1 : 0;
            if (side) stand({ x: d.x, y: d.y + 0.9 }, cellar.edges[kind === "boss" ? "lock" : kind], { alpha: near });
            else stand({ x: d.x, y: doorLine(d) + 0.5 }, cellar.doors[kind], { alpha: near });
        }
        for (const r of plan.rooms) if (deep.seen.includes(r.id) && !r.dark) for (const x of r.role === "boss" ? [5, 9, 15, 19] : [2, 13]) {
            if (plan.tile(r.x + x + 0.5, r.y - 0.5) === WALL && plan.tile(r.x + x + 0.5, r.y + 0.5) !== WALL) stand({ x: r.x + x + 0.5, y: r.y - 0.1 }, cellar.torch[Math.floor(clock * 6 + x) % 2]);
        }
        for (const r of plan.rooms) if (r.light) {
            const { desert } = this.art, facing = (["side", "down", "side", "up"] as const);
            for (const l of r.light.lamps) stand({ x: l.x, y: l.y + 0.3 }, desert.lamp[facing[l.way]], { flip: l.way === 2 });
            const lit = deep.lit?.includes(r.id);
            r.light.suns.forEach((q, i) => stand({ x: q.x, y: q.y + 0.3 }, desert.sun[lit || (r === this.here && this.beams.some((b) => b.hit === i)) ? 1 : 0]));
            const leans = deep.leans?.[r.id];
            (r === this.here ? this.statues : r.light.statues).forEach((q, i) => stand({ x: q.x, y: q.y + 0.25 }, desert.statue[(r === this.here || leans === undefined ? q.lean : (leans >> i) & 1) ? "b" : "a"]));
        }
        for (const r of plan.rooms) if (r.fires) {
            const { torch } = this.art.snow, all = deep.lit?.includes(r.id);
            r.fires.forEach((q, i) => { const t = all ? 9 : r === this.here ? this.fires[i] : 0; stand({ x: q.x, y: q.y + 0.25 }, t > 0 && (t > 3 || Math.floor(clock * 9) % 3) ? torch.on[Math.floor(clock * 7 + i) % 2] : torch.off); });
        }
        for (const r of plan.rooms) for (const q of r.wheels ?? []) stand({ x: q.x, y: q.y + 0.3 }, this.art.drowned.wheel[Math.floor(this.water * 8.99) % 3]);
        for (const p of plan.posts) stand({ x: p.x, y: p.y + 0.2 }, cellar.post);
        for (const p of plan.boulders) stand({ x: p.x, y: p.y + 0.42 }, this.art.looks[2].rock, { scale: 1.12 });
        for (const p of this.pots) stand({ x: p.x, y: p.y + 0.25 }, cellar.pot);
        for (const r of plan.rooms) {
            if (r.note) stand({ x: r.note.x, y: r.note.y - 0.62 }, cellar.note);
            if (!r.prize) continue;
            const got = deep.got.includes(r.id);
            if (!r.prize.loose) { if (this.shown(r)) stand({ x: r.prize.x, y: r.prize.y + 0.2 }, props.chests[got ? 1 : 0]); }
            else if (!got) { const p = r === this.here && this.hauled ? this.hauled : r.prize; stand(p, cellar.key, {}); }
        }
        if (this.crate) stand({ x: this.crate.x, y: this.crate.y + 0.3 }, cellar.crate);
        else for (const r of plan.rooms) if (r.crate && deep.seen.includes(r.id)) stand({ x: (deep.plate ? r.plate! : r.crate).x, y: r.crate.y + 0.3 }, cellar.crate);
        for (const s of this.foes) list.push({ y: s.y, draw: () => s.draw(props.shadow, soft(s.x, s.y), clock) });
        for (const p of this.pans) list.push({ y: p.y, draw: () => put(p.s, p.x * TILE, p.y * TILE - Math.max(0, Math.sin(Math.min(1, p.t * 2) * Math.PI)) * 26, { angle: Math.min(p.t, 0.6) * 9, alpha: clamp((3 - p.t) * 2, 0, 1) }) });
        if (this.keepers) stand(this.keepers, cellar.key, { scale: 1.3 });
        if (this.here.role === "boss" || deep.seen.includes(plan.rooms.findIndex((r) => r.role === "boss"))) this.boss.pieces(list, clock);
        if (this.boss.mood === "gone") stand({ x: this.boss.x, y: this.boss.y - 1.6 }, cellar.stairs);
        this.small(list);
        list.sort((a, b) => a.y - b.y);
        for (const o of list) o.draw();
        if (this.here.light) for (const b of this.beams) for (let i = 1; i < b.points.length; i++) {
            const [p, q] = [b.points[i - 1], b.points[i]], v = soft((p.x + q.x) / 2, (p.y + q.y) / 2);
            if (v > 0.05) ray(p.x, p.y - 0.25, q.x, q.y - 0.25, v * (0.9 + Math.sin(clock * 9) * 0.06));
        }
        if (this.here.role === "boss" && this.boss.mood !== "gone") this.boss.glow?.(clock);
        renderParticles();
        this.shade();
        this.prompt();
        cam.end();
        this.overlay();
    }

    /** Water coming up over the floors, and rafts coming up with it. */
    private drawRafts(soft: (x: number, y: number) => number) {
        const { drowned } = this.art, { x: cx, y: cy } = this.camera.pos, w = this.water;
        for (let y = Math.floor((cy - 290) / TILE); y < (cy + 290) / TILE; y++) for (let x = Math.floor((cx - 500) / TILE); x < (cx + 500) / TILE; x++) {
            const t = this.plan.tile(x, y);
            if (t !== FLOAT) continue;
            const v = soft(x + 0.5, y + 0.5), k = Math.abs(x * 3 + y * 5) % 3;
            put(drowned.raft[k], x * TILE, y * TILE + (1 - w) * 9 + Math.sin(this.clock * 1.6 + x * 0.8) * 1.2 * w, { alpha: v * (0.16 + 0.84 * w) });
        }
    }

    protected panel() {
        const { ui, cellar } = this.art, { deep } = this, x = VIEW.w - 158;
        put(ui.tools, x, 10);
        put(cellar.key, x + 28, 44, { scale: 0.85 });
        ui.text.draw(`${deep.keys}`, x + 44, 25, INK);
        put(cellar.bosskey, x + 84, 43, { scale: 0.72, alpha: deep.bosskey ? 1 : 0.16 });
        const [s, have] = this.treasure();
        put(s, x + 121, 32, { scale: 0.86, alpha: have ? 1 : 0.16 });
    }
}

const box = (r: Room): [number, number, number, number] => [r.x - 2.6, r.y - 4, r.x + r.w + 2.6, r.y + r.h + 2.4];
