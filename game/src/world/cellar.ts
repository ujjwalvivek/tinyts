import { clamp } from "@ujjwalvivek/tinyts/core";
import { hatch, INK, pen, steady, wobble, type Ctx } from "../art/ink";
import { DH, DW, FLOAT, FLOOR, ICE as FROZEN, TIDE, WALL, WATER, type Dungeon } from "./dungeon";
import { cloud, col, fibre, hash, ICE, INKED, mix, Painting, PAPER, SEA, shakeX, shakeY, SIDE, STONE } from "./ground";
import { TILE } from "./land";

// The cellar's floor plan, drawn the way people draw dungeons in the margins
// of a notebook: rooms in ink, the rock around them hatched.

/** How far a wall's face hangs over the floor, in tiles. */
const FACE = 1.25;
/** Two paints for the floor and one for the walls, for each dungeon. */
const FLAGS = [[[216, 203, 178], [198, 184, 164], STONE], [[238, 214, 166], [226, 196, 146], [204, 146, 104]], [[206, 216, 222], [186, 200, 212], [140, 152, 180]], [[196, 204, 190], [174, 188, 180], [122, 124, 144]]];
const MUD = [164, 154, 134], SLIME = [146, 176, 138];

export class CellarFloor extends Painting {
    private paints: number[][];
    private icy: boolean;
    /** With flooded set, it's the same floor with the water up, and only the squares where that shows. */
    constructor(private d: Pick<Dungeon, "tiles" | "tile">, private isle: number, private flooded = false) {
        super(DW, DH);
        this.paints = FLAGS[isle]; this.icy = isle > 1;
        if (flooded) this.d = { tiles: d.tiles.map((t) => (t === TIDE ? WATER : t)), tile: (x, y) => { const t = d.tile(x, y); return t === TIDE ? WATER : t; } };
        for (let i = 0; i < DW * DH; i++) if (d.tiles[i] === TIDE) this.tidal.push([i % DW, (i / DW) | 0]);
    }
    private tidal: [number, number][] = [];
    protected skip(x0: number, y0: number) {
        return this.flooded && !this.tidal.some(([x, y]) => (x + 2) * TILE > x0 && (x - 1) * TILE < x0 + SIDE && (y + 2) * TILE > y0 && (y - 1) * TILE < y0 + SIDE);
    }

    /** How much of a kind of tile is around a point, less a half: above 0 is inside. Kind 0 is anything you can stand in. */
    private field(x: number, y: number, kind: number) {
        const { tiles } = this.d;
        x -= 0.5; y -= 0.5;
        const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
        const at = (a: number, b: number) => {
            if (a < 0 || b < 0 || a >= DW || b >= DH) return 0;
            const t = tiles[b * DW + a];
            // Under a raft it's only water.
            return (kind ? t === kind || (kind === WATER && t === FLOAT) : t !== WALL) ? 1 : 0;
        };
        return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v - 0.5;
    }

    protected pixel(px: number, py: number, step: number) {
        col[0] = PAPER[0]; col[1] = PAPER[1]; col[2] = PAPER[2];
        const x = (px + shakeX(px, py) * 0.6) / TILE, y = (py + shakeY(px, py) * 0.6) / TILE;
        const wash = cloud(px, py), e = 0.5 / TILE;
        const edge = (f: (x: number, y: number) => number, v: number, w: number) => {
            if (Math.abs(v) > 0.3) return 0;
            const s = Math.hypot(f(x + e, y) - f(x - e, y), f(x, y + e) - f(x, y - e)) + 1e-5;
            return clamp((w / 2 + 0.5 * step - Math.abs(v) / s) / step, 0, 1);
        };
        const open = (a: number, b: number) => this.field(a, b, 0), wet = (a: number, b: number) => this.field(a, b, WATER), slick = (a: number, b: number) => this.field(a, b, FROZEN);
        const o = open(x, y);
        let ink = 0;
        if (o > 0) {
            const w = wet(x, y);
            if (w > 0) {
                mix(SEA, 0.62 + (wash - 0.5) * 0.5);
                // The bank drops away on the far side.
                if (wet(x, y - 0.34) <= 0) { mix(this.paints[2], 0.75); if (wet(x, y - 0.27) > 0) mix(INKED, 0.18); }
                else for (const [iso, a] of [[0.16, 0.6], [0.3, 0.38], [0.42, 0.24]]) if (Math.abs(w - iso) < 0.016 && hash(px >> 4, py >> 4) > 0.22) ink = Math.max(ink, a);
                mix(INKED, 0.06);
            } else mix(this.paints[wash > 0.5 ? 0 : 1], 0.55 + wash * 0.45);
            const f = this.icy ? slick(x, y) : -1;
            const m = this.isle === 3 ? this.field(x, y, TIDE) : -1;
            if (m > 0) { mix(MUD, 0.6 + (wash - 0.5) * 0.5); if (((px * 0.4 + py * 2) & 63) < 6 && cloud(px + 40, py + 90) > 0.48) mix(SEA, 0.4); }
            if (m > -0.5 && m < 0.3) ink = Math.max(ink, edge((a, b) => this.field(a, b, TIDE), m, 2) * 0.6);
            // Down here it isn't ice, it's algae. Your feet won't care.
            if (f > 0) { mix(this.isle === 3 ? SLIME : ICE, 0.62 + (wash - 0.5) * 0.5); if (((px - py) & 127) < 5 + (cloud(px, py) * 22) && cloud(px + 40, py + 90) > 0.52) mix(PAPER, 0.75); }
            if (f > -0.5) ink = Math.max(ink, edge(slick, f, 2.2) * 0.85);
            ink = Math.max(ink, edge(wet, w, 2.8));
            // Shade under the wall's face.
            if (open(x, y - 0.4) <= 0) mix(INKED, 0.13);
        } else {
            const under = open(x, y + FACE);
            if (under > 0 || open(x, y + FACE * 0.5) > 0) mix(this.paints[2], 0.72);
            ink = edge((a, b) => open(a, b + FACE), under, 3);
        }
        ink = Math.max(ink, edge(open, o, 3.2));
        mix(INKED, ink * 0.92);
        const shade = 1 + (fibre(px, py) - 0.5) * 0.075 + (cloud(px + 99, (py >> 1) + 200) - 0.5) * 0.1;
        col[0] *= shade; col[1] *= shade; col[2] *= shade;
    }

    protected lines(g: Ctx, x0: number, y0: number) {
        const { tile } = this.d, face = (x: number, y: number) => tile(x, y) === WALL && (tile(x, y + 1) !== WALL || tile(x, y + FACE) !== WALL);
        for (let j = Math.floor(y0 / TILE) - 2; j <= (y0 + SIDE) / TILE + 2; j++) for (let i = Math.floor(x0 / TILE) - 2; i <= (x0 + SIDE) / TILE + 2; i++) {
            if (i < 0 || j < 0 || i >= DW || j >= DH) continue;
            const t = tile(i, j), x = i * TILE, y = j * TILE;
            steady(i * 131 + j * 17);
            if (t === FLOOR) {
                // A few joints between the flagstones, never all of them.
                if (hash(i, j) > 0.62 && tile(i + 1, j) === FLOOR) pen(g, [[x + TILE, y + wobble(2, 9)], [x + TILE, y + wobble(18, 30)]], 1.1, "rgba(43,37,54,.42)");
                if (hash(j, i + 50) > 0.58 && tile(i, j + 1) === FLOOR) pen(g, [[x + wobble(2, 9), y + TILE], [x + wobble(18, 30), y + TILE]], 1.1, "rgba(43,37,54,.42)");
                if (hash(i + 9, j + 70) > 0.965) hatch(g, x + 10, y + 12, 14, 8, 3, 1);
            } else if (t === WALL && face(i + 0.5, j + 0.5)) {
                if (tile(i, j + 1) !== WALL) {
                    for (const [r, s] of [[6, 0], [19, 0.5]]) if (hash(i * 3 + r, j) > 0.3) { const a = x + s * 16 + wobble(0, 6); pen(g, [[a, y + r], [a + wobble(10, 18), y + r]], 1.4); pen(g, [[a + 9, y + r], [a + 9, y + r + 9]], 1.3); }
                }
            } else if (t === WALL) {
                // Rock: three strokes at a time, close to the rooms and nowhere else.
                let near = 9;
                for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (tile(i + a, j + b) !== WALL || face(i + a + 0.5, j + b + 0.5)) near = Math.min(near, Math.hypot(a, b));
                if (near > 1.9 || (near > 1.2 && hash(i, j) < 0.45)) continue;
                for (const [u, v] of near < 1.2 ? [[9, 9], [23, 22]] : [[16, 16]]) {
                    const a = wobble(0, Math.PI), [c, s] = [Math.cos(a), Math.sin(a)];
                    for (const k of [-5, 0, 5]) pen(g, [[x + u - c * 8 - s * k, y + v - s * 8 + c * k], [x + u + c * 8 - s * k, y + v + s * 8 + c * k]], 1.5, INK);
                }
            }
        }
    }
}
