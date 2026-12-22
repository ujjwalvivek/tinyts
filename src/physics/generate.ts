import { createRng, type Rng } from "../core/random.js";

// ─── Level generators ────────────────────────────────────────────────────────
//  Each generator returns a grid of tile codes plus the places a game needs:
//  where the player starts, where the exit is, and spots for items or enemies.
//  All positions are in tiles. Same seed, same level.
//
//  Tile codes: 0 = empty / floor, 1 = solid wall, 2 = one-way platform
//  (platformer only). Index your TileDef array the same way:
//  `tilemapFromGrid(level.tiles, 16, [floorDef, wallDef, platformDef])`.
// ─────────────────────────────────────────────────────────────────────────────

/** A position in tiles. */
export interface GridPoint {
    x: number;
    y: number;
}

/** A rectangle in tiles. */
export interface GridRoom {
    x: number;
    y: number;
    w: number;
    h: number;
}

/** What every generator returns. */
export interface GeneratedLevel {
    /** Tile codes, `tiles[y][x]`: 0 empty, 1 wall, 2 one-way platform. */
    tiles: number[][];
    width: number;
    height: number;
    /** The seed used; pass it back to get the same level. */
    seed: number;
    /** Empty tile where the player starts. */
    start: GridPoint;
    /** Empty tile for the exit, far from the start and reachable from it. */
    exit: GridPoint;
    /** Empty tiles for items or enemies, away from start and exit. */
    spots: GridPoint[];
    /** Rooms, for `generateDungeon` only. */
    rooms?: GridRoom[];
}

/** Options shared by all generators. */
export interface GenerateOptions {
    /** Seed for a repeatable level. Leave out for a random one. */
    seed?: number;
    /** How many spots to return. */
    spots?: number;
}

const grid = (w: number, h: number, v: number): number[][] =>
    Array.from({ length: h }, () => new Array<number>(w).fill(v));

/** Breadth-first distances over empty tiles; -1 where unreachable. */
function distances(tiles: number[][], from: GridPoint): number[][] {
    const h = tiles.length;
    const w = tiles[0].length;
    const d = grid(w, h, -1);
    const q: number[] = [from.x, from.y];
    d[from.y][from.x] = 0;
    for (let i = 0; i < q.length; i += 2) {
        const x = q[i];
        const y = q[i + 1];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx;
            const ny = y + dy;
            if (tiles[ny]?.[nx] === 0 && d[ny][nx] < 0) {
                d[ny][nx] = d[y][x] + 1;
                q.push(nx, ny);
            }
        }
    }
    return d;
}

/** Farthest reachable empty tile from `from`. */
function farthest(d: number[][]): GridPoint {
    let best = { x: 0, y: 0 };
    let max = -1;
    for (let y = 0; y < d.length; y++)
        for (let x = 0; x < d[y].length; x++)
            if (d[y][x] > max) {
                max = d[y][x];
                best = { x, y };
            }
    return best;
}

/** Pick `n` reachable cells at least `gap` steps from start and exit. */
function pickSpots(
    rng: Rng,
    cells: GridPoint[],
    n: number,
    avoid: GridPoint[],
    gap: number,
): GridPoint[] {
    const free = cells.filter((c) =>
        avoid.every((a) => Math.abs(a.x - c.x) + Math.abs(a.y - c.y) >= gap),
    );
    return rng.shuffle(free).slice(0, n);
}

// ─── Caves ──────────────────────────────────────────────────────────────────

/** Options for {@link generateCaves}. */
export interface CaveOptions extends GenerateOptions {
    /** Share of tiles that start as wall, 0..1. Higher = tighter caves. */
    fill?: number;
    /** Smoothing passes. More = rounder caves. */
    steps?: number;
}

/**
 * Top-down caves (cellular automata). Only the largest open area is kept,
 * so every empty tile can be reached from the start.
 *
 * @example
 * ```ts
 * const cave = generateCaves(60, 40, { seed: 3, spots: 8 });
 * ```
 */
export function generateCaves(
    width: number,
    height: number,
    opts: CaveOptions = {},
): GeneratedLevel {
    const rng = createRng(opts.seed);
    const fill = opts.fill ?? 0.45;
    const edge = (x: number, y: number) =>
        x === 0 || y === 0 || x === width - 1 || y === height - 1;
    let t = grid(width, height, 0).map((row, y) =>
        row.map((_, x) => (edge(x, y) || rng() < fill ? 1 : 0)),
    );
    for (let i = 0; i < (opts.steps ?? 4); i++) {
        t = t.map((row, y) =>
            row.map((v, x) => {
                if (edge(x, y)) return 1;
                let n = 0;
                for (let dy = -1; dy <= 1; dy++)
                    for (let dx = -1; dx <= 1; dx++)
                        if (dx || dy) n += t[y + dy][x + dx];
                return n > 4 ? 1 : n < 4 ? 0 : v;
            }),
        );
    }

    // Keep the largest region only: fill every other pocket with wall.
    let biggest: GridPoint[] = [];
    const open: GridPoint[] = [];
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) if (!t[y][x]) open.push({ x, y });
    const seen = grid(width, height, 0);
    for (const c of open) {
        if (seen[c.y][c.x]) continue;
        const d = distances(t, c);
        const region = open.filter((o) => d[o.y][o.x] >= 0);
        for (const o of region) seen[o.y][o.x] = 1;
        if (region.length > biggest.length) {
            for (const o of biggest) t[o.y][o.x] = 1;
            biggest = region;
        } else for (const o of region) t[o.y][o.x] = 1;
    }

    // No open area at all: open the centre tile so the level is still usable.
    if (!biggest.length) {
        const c = { x: width >> 1, y: height >> 1 };
        t[c.y][c.x] = 0;
        biggest.push(c);
    }

    // Start at one end of the cave, exit at the far end.
    const a = farthest(distances(t, rng.pick(biggest)));
    const exit = farthest(distances(t, a));
    const gap = Math.max(3, Math.min(width, height) >> 3);
    return {
        tiles: t,
        width,
        height,
        seed: rng.seed,
        start: a,
        exit,
        spots: pickSpots(rng, biggest, opts.spots ?? 6, [a, exit], gap),
    };
}

// ─── Dungeon ────────────────────────────────────────────────────────────────

/** Options for {@link generateDungeon}. */
export interface DungeonOptions extends GenerateOptions {
    /** How many rooms to try to place. */
    rooms?: number;
    /** Smallest room side, in tiles. */
    minRoom?: number;
    /** Largest room side, in tiles. */
    maxRoom?: number;
}

/**
 * Top-down dungeon: rectangular rooms joined by corridors. The start is in the
 * first room and the exit in the room farthest from it.
 *
 * @example
 * ```ts
 * const d = generateDungeon(48, 32, { seed: 9, rooms: 8 });
 * for (const room of d.rooms!) { ... }
 * ```
 */
export function generateDungeon(
    width: number,
    height: number,
    opts: DungeonOptions = {},
): GeneratedLevel {
    const rng = createRng(opts.seed);
    const min = opts.minRoom ?? 4;
    const max = Math.max(min, opts.maxRoom ?? 9);
    const want = opts.rooms ?? 8;
    const t = grid(width, height, 1);
    const rooms: GridRoom[] = [];

    for (let i = 0; i < want * 8 && rooms.length < want; i++) {
        const w = rng.int(min, max);
        const h = rng.int(min, max);
        if (w > width - 2 || h > height - 2) continue;
        const x = rng.int(1, width - w - 1);
        const y = rng.int(1, height - h - 1);
        const hit = rooms.some(
            (r) =>
                x <= r.x + r.w && x + w >= r.x && y <= r.y + r.h && y + h >= r.y,
        );
        if (hit) continue;
        rooms.push({ x, y, w, h });
    }
    if (!rooms.length) {
        const w = Math.max(1, Math.min(max, width - 2));
        const h = Math.max(1, Math.min(max, height - 2));
        rooms.push({ x: 1, y: 1, w, h });
    }

    const centre = (r: GridRoom): GridPoint => ({
        x: r.x + (r.w >> 1),
        y: r.y + (r.h >> 1),
    });
    for (const r of rooms)
        for (let y = r.y; y < r.y + r.h; y++)
            for (let x = r.x; x < r.x + r.w; x++) t[y][x] = 0;

    // Join rooms in left-to-right order with L-shaped corridors.
    const order = [...rooms].sort((p, q) => p.x - q.x);
    for (let i = 1; i < order.length; i++) {
        const a = centre(order[i - 1]);
        const b = centre(order[i]);
        const bend = rng.chance(0.5) ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
        for (const [p, q] of [[a, bend], [bend, b]])
            for (let x = Math.min(p.x, q.x); x <= Math.max(p.x, q.x); x++)
                for (let y = Math.min(p.y, q.y); y <= Math.max(p.y, q.y); y++)
                    t[y][x] = 0;
    }

    const start = centre(rooms[0]);
    const d = distances(t, start);
    let exitRoom = rooms[0];
    for (const r of rooms) {
        const c = centre(r);
        const e = centre(exitRoom);
        if (d[c.y][c.x] > d[e.y][e.x]) exitRoom = r;
    }
    const exit = centre(exitRoom);
    const cells: GridPoint[] = [];
    for (const r of rooms) {
        if (r === rooms[0]) continue;
        for (let y = r.y; y < r.y + r.h; y++)
            for (let x = r.x; x < r.x + r.w; x++) cells.push({ x, y });
    }
    return {
        tiles: t,
        width,
        height,
        seed: rng.seed,
        start,
        exit,
        spots: pickSpots(rng, cells, opts.spots ?? 6, [start, exit], 2),
        rooms,
    };
}

// ─── Platformer ─────────────────────────────────────────────────────────────

/** Options for {@link generatePlatformer}. */
export interface PlatformerOptions extends GenerateOptions {
    /** Widest gap in the ground, in tiles. Keep it within your jump. */
    maxGap?: number;
    /** Tallest step up between ground sections, in tiles. */
    maxStep?: number;
}

/**
 * Side-view platformer level read left to right: ground with gaps and steps,
 * plus one-way platforms (code 2) to collect things from. Start is on the left,
 * exit on the right, both standing on ground; spots float just above a surface.
 *
 * @example
 * ```ts
 * const lvl = generatePlatformer(120, 20, { seed: 1, maxGap: 3 });
 * ```
 */
export function generatePlatformer(
    width: number,
    height: number,
    opts: PlatformerOptions = {},
): GeneratedLevel {
    const rng = createRng(opts.seed);
    const maxGap = opts.maxGap ?? 3;
    const maxStep = opts.maxStep ?? 2;
    const t = grid(width, height, 0);
    const top = Math.max(4, height >> 1);
    const bottom = height - 2;
    const surfaces: GridPoint[] = [];
    let ground = bottom;
    let x = 0;

    const column = (cx: number, gy: number) => {
        for (let y = gy; y < height; y++) t[y][cx] = 1;
        surfaces.push({ x: cx, y: gy - 1 });
    };

    while (x < width) {
        const len = rng.int(4, 9);
        const end = Math.min(width, x + len);
        for (; x < end; x++) column(x, ground);
        if (x >= width - 6) continue;

        if (rng.chance(0.35)) {
            // Gap, sometimes with a platform over it to land on.
            const gap = rng.int(2, maxGap);
            if (gap > 2 && rng.chance(0.5)) {
                const py = Math.max(top - 2, ground - 2);
                for (let i = 0; i < gap; i++) t[py][x + i] = 2;
            }
            x += gap;
        } else if (rng.chance(0.5)) {
            // Floating platform above the next stretch.
            const py = ground - rng.int(3, 4);
            const px = x + rng.int(0, 2);
            const pl = rng.int(3, 5);
            if (py > 1)
                for (let i = 0; i < pl && px + i < width - 1; i++) {
                    t[py][px + i] = 2;
                    surfaces.push({ x: px + i, y: py - 1 });
                }
        }
        ground = Math.min(bottom, Math.max(top, ground + rng.int(-maxStep, maxStep)));
    }
    // Solid sides so nothing walks off the map.
    for (let y = 0; y < height; y++) t[y][0] = t[y][width - 1] = 1;

    const onGround = (cx: number): GridPoint => {
        let y = 0;
        while (y < height - 1 && t[y + 1][cx] === 0) y++;
        return { x: cx, y };
    };
    const start = onGround(2);
    const exit = onGround(width - 3);
    const spots = pickSpots(
        rng,
        surfaces.filter((s) => s.x > 0 && s.x < width - 1 && s.y > 0 && t[s.y][s.x] === 0),
        opts.spots ?? 10,
        [start, exit],
        4,
    ).map((s) =>
        s.y > 1 && t[s.y - 1][s.x] === 0 && rng.chance(0.5) ? { x: s.x, y: s.y - 1 } : s,
    );
    return {
        tiles: t,
        width,
        height,
        seed: rng.seed,
        start,
        exit,
        spots,
    };
}
