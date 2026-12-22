import { CELL, FEET, HERO, HERO_MOVES, person, sweep, type Facing } from "../art/people";
import { put, type Sheet, type Sprite } from "../art/sheet";
import { steady } from "../art/ink";
import { blocked, TILE } from "../world/land";

export type Dir = "down" | "up" | "left" | "right";
export const STEP: Record<Dir, [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
const SPEED = 5.2; // tiles a second

export function makeHeroArt(s: Sheet) {
    const moves: Record<string, Record<Facing, Sprite[]>> = {};
    let seed = 0;
    for (const [name, m] of Object.entries(HERO_MOVES)) {
        const all = {} as Record<Facing, Sprite[]>;
        for (const f of ["down", "up", "side"] as const) all[f] = m.poses.map((p) => s.add(CELL.w, CELL.h, FEET.x, FEET.y, (g) => person(g, HERO, f, p, seed++)));
        moves[name] = all;
    }
    const sweeps = [0, 1, 2].map((i) => s.add(96, 96, 48, 48, (g) => { steady(i); sweep(g, i, i); }));
    return { moves, sweeps };
}
export type HeroArt = ReturnType<typeof makeHeroArt>;

type Solid = (x: number, y: number) => boolean;

/** Which way to sidestep a corner: towards the nearest opening, so it never dithers between two. */
function sidestep(open: (offset: number) => boolean): number {
    for (let o = 0.08; o < 0.45; o += 0.08) for (const side of [-1, 1]) if (open(o * side)) return side * Math.min(o, 0.05);
    return 0;
}

/** Move and slide along whatever is in the way. Shared by everyone who walks. */
export function slide(p: { x: number; y: number }, dx: number, dy: number, solid: Solid) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.12));
    const free = (x: number, y: number) => !blocked(x, y, solid);
    const [sx, sy] = [dx / n, dy / n];
    for (let i = 0; i < n; i++) {
        const across = free(p.x + sx, p.y);
        if (across) p.x += sx;
        const along = free(p.x, p.y + sy);
        if (along) p.y += sy;
        // Head on, or wedged in a corner on the diagonal: step round it.
        if (sx && !across && (!sy || !along)) {
            const o = sidestep((k) => free(p.x + sx, p.y + k));
            if (free(p.x, p.y + o)) p.y += o;
        }
        if (sy && !along && (!sx || !across)) {
            const o = sidestep((k) => free(p.x + k, p.y + sy));
            if (free(p.x + o, p.y)) p.x += o;
        }
    }
}

export class Hero {
    x = 0;
    y = 0;
    dir: Dir = "down";
    hp = 4;
    maxHp = 4;
    /** Seconds left of being untouchable. */
    safe = 0;
    /** Under 1 when something's slowing you down, like the sea. */
    pace = 1;
    private move = "idle";
    private t = 0;
    private push = { x: 0, y: 0, t: 0 };
    /** Behind the shield, facing dir. */
    guarding = false;
    private turned = 0;
    /** Is this spot frozen? */
    slick: Solid = () => false;
    /** Sliding on ice, and which way. */
    glide: [number, number] | null = null;
    /** Set for one update when the sword is at full reach. */
    striking = false;
    private queued = false;

    constructor(private art: HeroArt) {}

    get slashing() { return this.move === "slash"; }
    get walking() { return this.move === "walk"; }
    get frame() {
        const m = HERO_MOVES[this.move], i = Math.floor(this.t * m.fps);
        return m.loop === false ? Math.min(i, m.poses.length - 1) : i % m.poses.length;
    }

    slash() {
        this.guarding = false;
        if (this.slashing) this.queued = this.t > 0.1;
        else if (this.push.t <= 0) { this.move = "slash"; this.t = 0; }
        else return false;
        return this.t === 0;
    }

    /** Ready to do something new. */
    get free() { return !this.slashing && this.push.t <= 0; }
    /** Stand with an arm out while the hook is away. */
    hold(dt: number) { this.guarding = false; this.move = "throw"; this.t = 0; this.striking = false; this.safe = Math.max(0, this.safe - dt); }

    /** Would the shield stop something from there? */
    covers(x: number, y: number) {
        if (!this.guarding) return false;
        const [fx, fy] = STEP[this.dir], dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy) || 1;
        return (dx * fx + dy * fy) / d > 0.35;
    }

    hurt(fromX: number, fromY: number, damage = 1): boolean {
        if (this.safe > 0) return false;
        const d = Math.hypot(this.x - fromX, this.y - fromY) || 1;
        this.push = { x: ((this.x - fromX) / d) * 11, y: ((this.y - fromY) / d) * 11, t: 0.2 };
        this.hp = Math.max(0, this.hp - damage);
        this.safe = 1.1;
        this.move = "hurt";
        this.t = 0;
        this.queued = false;
        return true;
    }

    update(dt: number, ix: number, iy: number, solid: Solid) {
        this.t += dt;
        this.safe = Math.max(0, this.safe - dt);
        this.striking = false;
        if (this.push.t > 0) {
            this.push.t -= dt;
            this.glide = null;
            slide(this, this.push.x * dt, this.push.y * dt, solid);
            if (this.push.t <= 0) this.move = "idle";
            return;
        }
        if (this.slashing) {
            const was = Math.floor((this.t - dt) * HERO_MOVES.slash.fps), now = Math.floor(this.t * HERO_MOVES.slash.fps);
            this.striking = was < 1 && now >= 1;
            // A small step into the cut.
            const [fx, fy] = STEP[this.dir];
            if (now >= 1 && now < 3 && !this.slick(this.x, this.y)) slide(this, fx * dt * 4, fy * dt * 4, solid);
            if (this.t < HERO_MOVES.slash.poses.length / HERO_MOVES.slash.fps + 0.03) return;
            this.move = "idle";
            this.t = 0;
            if (this.queued) { this.queued = false; this.slash(); return; }
        }
        const len = Math.hypot(ix, iy), was = this.dir;
        if (this.slick(this.x, this.y)) return this.skate(dt, ix, iy, len, solid);
        this.glide = null;
        if (len > 0.2) {
            if (Math.abs(ix) > Math.abs(iy) + 0.01) this.dir = ix > 0 ? "right" : "left";
            else if (Math.abs(iy) > Math.abs(ix) + 0.01) this.dir = iy > 0 ? "down" : "up";
            if (this.dir !== was) this.turned = 0.2;
            // Behind the shield a tap only turns you, so you can aim without stepping out of the light.
            this.turned = Math.max(0, this.turned - dt);
            const k = ((this.guarding ? (this.turned ? 0 : SPEED * 0.42) : SPEED) * this.pace * dt) / Math.max(1, len);
            slide(this, ix * k, iy * k, solid);
        }
        if (this.guarding) { this.move = "throw"; this.t = 0; return; }
        const next = len > 0.2 ? "walk" : "idle";
        if (next !== this.move) { this.move = next; this.t = 0; }
    }

    /** On ice you go until something stops you. */
    private skate(dt: number, ix: number, iy: number, len: number, solid: Solid) {
        if (!this.glide && len > 0.2) {
            this.dir = Math.abs(ix) > Math.abs(iy) ? (ix > 0 ? "right" : "left") : iy > 0 ? "down" : "up";
            if (!this.guarding) this.glide = STEP[this.dir];
        }
        const next = this.guarding && !this.glide ? "throw" : this.glide ? "skate" : "idle";
        if (next !== this.move) { this.move = next; this.t = 0; }
        if (!this.glide) return;
        const [gx, gy] = this.glide, { x, y } = this, v = 9 * dt;
        // Keep to the middle of the lane, so rocks stop you where you'd expect.
        const off = gx ? Math.floor(y) + 0.5 - y : Math.floor(x) + 0.5 - x, k = Math.max(-5 * dt, Math.min(5 * dt, off));
        slide(this, gx * v + (gx ? 0 : k), gy * v + (gx ? k : 0), solid);
        if (Math.abs(gx ? this.x - x : this.y - y) < v * 0.3) this.glide = null;
    }

    draw(shadow: Sprite, shield: Record<Facing, Sprite>) {
        const x = this.x * TILE, y = this.y * TILE;
        put(shadow, x, y - 1);
        const flip = this.dir === "left";
        const f: Facing = flip || this.dir === "right" ? "side" : (this.dir as Facing);
        const i = this.frame;
        const sweep = () => {
            if (!this.slashing || i < 1) return;
            const a = { right: 0, down: Math.PI / 2, left: 0, up: -Math.PI / 2 }[this.dir];
            put(this.art.sweeps[i - 1], x + (flip ? -5 : this.dir === "right" ? 5 : 0), y - 18, { angle: a, flip });
        };
        const guard = () => { if (this.guarding) put(shield[f], x + (flip ? -13 : f === "side" ? 13 : 0), y - (f === "up" ? 22 : 13), { flip }); };
        if (this.dir === "up") { sweep(); guard(); }
        if (!(this.safe > 0 && this.move !== "hurt" && Math.floor(this.safe * 12) % 2)) put(this.art.moves[this.move][f][i], x, y, { flip });
        if (this.dir !== "up") { sweep(); guard(); }
    }
}
