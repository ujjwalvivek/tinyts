import { createRng, type Rng } from "@ujjwalvivek/tinyts/core";
import { BARE, CRATES, DRY, flip, IH, IW, LAKES, REACH, rows } from "./rooms";
import type { Spot } from "./town";

// The cellar under the meadow island. Rooms sit on a 4 by 4 grid with the
// boss above. The order is always the same: a key, a lock, the hook, places
// only the hook reaches, a second lock, the boss's key. Where it all goes
// comes from the seed. Plain data, so it can be checked without a browser.

export const COLS = 4;
export const ROWS = 4;
const RW = IW + 3;
const RH = IH + 4;
const TOP = 20; // the arena's rows
export const DW = COLS * RW + 3;
export const DH = TOP + ROWS * RH;
export const HOOK_REACH = 8; // tiles

export const WALL = 0, FLOOR = 1, WATER = 2;
export type Side = "n" | "e" | "s" | "w";
export const SIDES: Record<Side, { dx: number; dy: number; back: Side }> = {
    n: { dx: 0, dy: -1, back: "s" }, e: { dx: 1, dy: 0, back: "w" }, s: { dx: 0, dy: 1, back: "n" }, w: { dx: -1, dy: 0, back: "e" },
};
export type Gate = "open" | "lock" | "moat" | "bars" | "boss";
export type Role = "entrance" | "yard" | "keyfight" | "spitters" | "hook" | "crabs" | "lake" | "crate" | "reach" | "vault" | "treat" | "boss";
export type FoeKind = "slime" | "big" | "thistle" | "crab";
export type Prize = "key" | "hook" | "bosskey" | "heart";

export interface Door { id: number; a: number; b: number; side: Side; gate: Gate; /** The middle of the passage. */ x: number; y: number }
export interface Room {
    id: number; c: number; r: number; role: Role; zone: number;
    /** Inside corner and size, in tiles. */
    x: number; y: number; w: number; h: number;
    doors: Partial<Record<Side, number>>;
    moat?: Side;
    foes: (Spot & { kind: FoeKind })[];
    /** Doors shut until everything in here is beaten. */
    fight: boolean;
    prize?: Spot & { kind: Prize; loose: boolean };
    crate?: Spot; plate?: Spot;
    note?: Spot;
}
export interface Dungeon {
    seed: number;
    rooms: Room[];
    doors: Door[];
    tiles: Uint8Array;
    posts: Spot[];
    pots: Spot[];
    start: Spot;
    tile: (x: number, y: number) => number;
}

const has = (r: Room, s: Side) => r.doors[s] !== undefined;

function plan(rng: Rng): { rooms: Room[]; doors: Door[] } | null {
    const rooms: Room[] = [], doors: Door[] = [];
    const at = (c: number, r: number) => rooms.find((q) => q.c === c && q.r === r && q.role !== "boss");
    const add = (c: number, r: number, role: Role, zone: number) => {
        const room: Room = { id: rooms.length, c, r, role, zone, x: 2 + c * RW, y: TOP + r * RH, w: IW, h: IH, doors: {}, foes: [], fight: false };
        rooms.push(room);
        return room;
    };
    const link = (a: Room, b: Room, side: Side, gate: Gate) => {
        const { dx, dy, back } = SIDES[side];
        const d: Door = { id: doors.length, a: a.id, b: b.id, side, gate, x: a.x + IW / 2 + dx * (IW / 2 + 1.5), y: a.y + IH / 2 + dy * (IH / 2 + 2) };
        doors.push(d);
        a.doors[side] = b.doors[back] = d.id;
        if (gate === "moat") a.moat = side;
    };
    const canDig = (r: Room) => !r.moat && !["lake", "crate", "reach"].includes(r.role);
    /** Put a new room next to one of these. */
    const grow = (from: Room[], role: Role, zone: number, gate: Gate = "open"): Room | null => {
        const spots = from.flatMap((a) => (gate === "moat" && !canDig(a) ? [] : (Object.keys(SIDES) as Side[]).map((s) => ({ a, s, c: a.c + SIDES[s].dx, r: a.r + SIDES[s].dy }))))
            .filter((p) => p.c >= 0 && p.r >= 0 && p.c < COLS && p.r < ROWS && !at(p.c, p.r));
        if (!spots.length) return null;
        const p = rng.pick(spots);
        const b = add(p.c, p.r, role, zone);
        link(p.a, b, p.s, gate);
        return b;
    };
    const zone = (...z: number[]) => rooms.filter((r) => z.includes(r.zone));

    const door = add(rng.int(0, COLS - 1), ROWS - 1, "entrance", 0);
    const yard = grow([door], rng.chance(0.5) ? "yard" : "spitters", 0);
    if (!yard) return null;
    if (!grow(zone(0), "keyfight", 0)) return null;
    const spit = grow(zone(0), "spitters", 1, "lock");
    const hook = spit && grow([spit], "hook", 1);
    const crabs = hook && grow([hook], "crabs", 2, "moat");
    const lake = crabs && grow([crabs], "lake", 2);
    const crate = lake && grow([lake, crabs], "crate", 2);
    const reach = crate && grow([crate], "reach", 2, "bars");
    const vault = reach && grow([crabs, lake, crate, reach], "vault", 3, "lock");
    if (!vault) return null;
    // Something to come back for once you have the hook.
    if (!grow(zone(0, 1), "treat", 2, "moat")) return null;

    const top = rooms.filter((r) => r.r === 0 && !["entrance", "vault"].includes(r.role));
    if (!top.length) return null;
    const under = rng.pick(top);
    const cx = under.x + IW / 2;
    const boss: Room = { ...add(under.c, -1, "boss", 4), x: Math.max(2, Math.min(DW - 26, cx - 12)), y: 3, w: 24, h: 13 };
    rooms[boss.id] = boss;
    doors.push({ id: doors.length, a: under.id, b: boss.id, side: "n", gate: "boss", x: cx, y: (16 + TOP) / 2 });
    under.doors.n = boss.doors.s = doors.length - 1;

    // A few extra ways round, so it isn't a tree. None of them skips a lock.
    for (const a of rooms) for (const s of ["e", "s", "n", "w"] as Side[]) {
        const b = a.role === "boss" ? undefined : at(a.c + SIDES[s].dx, a.r + SIDES[s].dy);
        if (!b || has(a, s) || b.zone < a.zone || [a, b].some((r) => ["treat", "vault", "reach", "hook"].includes(r.role))) continue;
        if (a.zone === b.zone && a.id < b.id && rng.chance(0.6)) link(a, b, s, "open");
        else if (a.zone < 2 && b.zone === 2 && canDig(a) && rng.chance(0.5)) link(a, b, s, "moat");
    }
    return { rooms, doors };
}

/** Dig water round one door, with a post on each bank. */
function dig(shape: string[], side: Side): string[] {
    const g = shape.map((l) => [...l]);
    const set = (x: number, y: number, c: string) => { g[y][x] = c; };
    const across = side === "e" || side === "w";
    for (let y = 0; y < IH; y++) for (let x = 0; x < IW; x++) {
        // Measured as if the door were east, or north.
        const u = side === "w" ? IW - 1 - x : x, v = side === "s" ? IH - 1 - y : y;
        if (across) { if (u >= 10) g[y][x] = u >= 13 && y >= 3 && y <= 6 ? "." : "~"; }
        else if (u >= 4 && u <= 11 && v <= 5) g[y][x] = u >= 6 && u <= 9 && v <= 2 ? "." : "~";
    }
    if (across) { const f = (x: number) => (side === "w" ? IW - 1 - x : x); set(f(14), 3, "o"); set(f(8), 3, "o"); }
    else { const f = (y: number) => (side === "s" ? IH - 1 - y : y); set(6, f(1), "o"); set(6, f(7), "o"); }
    return g.map((l) => l.join(""));
}

export function makeDungeon(seed: number): Dungeon {
    const rng = createRng(seed * 7919 + 17);
    let made: ReturnType<typeof plan> = null;
    while (!made) made = plan(rng);
    const { rooms, doors } = made;
    const tiles = new Uint8Array(DW * DH);
    const posts: Spot[] = [], pots: Spot[] = [];
    const set = (x: number, y: number, t: number) => { tiles[y * DW + x] = t; };
    const tile = (x: number, y: number) => (x < 0 || y < 0 || x >= DW || y >= DH ? WALL : tiles[Math.floor(y) * DW + Math.floor(x)]);

    for (const r of rooms) {
        const mid = (x: number, y: number): Spot => ({ x: r.x + x + 0.5, y: r.y + y + 0.5 });
        if (r.role === "boss") {
            for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
                const corner = Math.min(x, r.w - 1 - x) + Math.min(y, r.h - 1 - y);
                if (corner >= 3) set(r.x + x, r.y + y, FLOOR);
            }
            for (const [x, y] of [[2, 4], [21, 4], [4, 10], [19, 10]]) posts.push(mid(x, y));
            continue;
        }
        const from = r.role === "lake" ? LAKES : r.role === "reach" ? REACH : r.role === "crate" ? CRATES : r.moat || r.role === "hook" || r.role === "treat" || r.role === "entrance" ? BARE : DRY;
        let shape = flip(rows(rng.pick(from)), rng.chance(0.5), rng.chance(0.5));
        if (r.moat) shape = dig(shape, r.moat);
        shape.forEach((line, y) => [...line].forEach((ch, x) => {
            set(r.x + x, r.y + y, ch === "#" ? WALL : ch === "~" || ch === "k" ? WATER : FLOOR);
            if (ch === "o") posts.push(mid(x, y));
            if (ch === "p") pots.push(mid(x, y));
            if (ch === "C") r.crate = mid(x, y);
            if (ch === "=") r.plate = mid(x, y);
            if (ch === "t") r.foes.push({ ...mid(x, y), kind: "thistle" });
            if (ch === "k") r.prize = { ...mid(x, y), kind: "key", loose: true };
        }));

        // Open floor well away from doors, water and each other.
        const free: Spot[] = [];
        for (let y = 1; y < IH - 1; y++) for (let x = 1; x < IW - 1; x++) {
            if (shape[y][x] !== "." || (r.moat && beyond(r.moat, x, y))) continue;
            const byDoor = (Math.abs(x - 7.5) < 2 && (y < 3 || y > 6)) || (Math.abs(y - 4.5) < 2 && (x < 3 || x > 12));
            const tight = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => shape[y + j][x + i] !== ".");
            if (!byDoor && !tight && !(r.crate && Math.abs(r.y + y + 0.5 - r.crate.y) < 1)) free.push(mid(x, y));
        }
        rng.shuffle(free);
        const taken: Spot[] = [];
        const take = (gap = 2): Spot => {
            const i = Math.max(0, free.findIndex((p) => taken.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= gap)));
            const p = free.splice(i, 1)[0];
            taken.push(p);
            return p;
        };
        const foes = (...kinds: FoeKind[]) => { for (const kind of kinds) if (free.length) r.foes.push({ ...take(), kind }); };
        const chest = (kind: Prize) => { r.prize = { ...take(), kind, loose: false }; };
        if (r.role === "yard") foes("slime", "slime", "slime");
        if (r.role === "keyfight") { chest("key"); foes("slime", "slime", "big"); r.fight = true; }
        if (r.role === "spitters") foes("thistle", "thistle", "slime");
        if (r.role === "hook") chest("hook");
        if (r.role === "crabs") { foes("crab", "crab"); r.fight = true; }
        if (r.role === "crate") foes("thistle");
        if (r.role === "reach") foes("thistle", "crab");
        if (r.role === "vault") { chest("bosskey"); foes("crab", "crab", "thistle"); r.fight = true; }
        if (r.role === "treat") chest("heart");
        if (["entrance", "hook", "crabs", "vault"].includes(r.role)) {
            const x = [3, 12, 2, 13].find((q) => shape[0][q] === ".");
            if (x !== undefined) r.note = mid(x, 0);
        }
        if (r.role !== "lake" && !r.moat) for (let i = rng.int(0, 3); i > 0 && free.length; i--) pots.push(take(1.5));
    }

    // Passages, two tiles wide.
    for (const d of doors) {
        const a = rooms[d.a], b = rooms[d.b];
        if (d.side === "n" || d.side === "s") {
            const [u, l] = d.side === "n" ? [b, a] : [a, b];
            for (let y = u.y + u.h; y < l.y; y++) { set(d.x - 1, y, FLOOR); set(d.x, y, FLOOR); }
        } else {
            const [l, r] = d.side === "e" ? [a, b] : [b, a];
            for (let x = l.x + l.w; x < r.x; x++) { set(x, d.y - 1, FLOOR); set(x, d.y, FLOOR); }
        }
    }
    const e = rooms[0];
    for (let y = e.y + IH; y < DH; y++) { set(e.x + 7, y, FLOOR); set(e.x + 8, y, FLOOR); }
    return { seed, rooms, doors, tiles, posts, pots, tile, start: { x: e.x + 8, y: e.y + IH - 1.2 } };
}

function beyond(moat: Side, x: number, y: number) {
    return moat === "e" ? x > 8 : moat === "w" ? x < 7 : moat === "n" ? y < 7 : y > 2;
}

/** The passage tiles a door closes. */
export const inDoor = (d: Door, x: number, y: number) =>
    d.side === "n" || d.side === "s" ? Math.abs(x - d.x) < 1 && Math.abs(y - doorLine(d)) < 0.5 : Math.abs(x - d.x) < 0.5 && Math.abs(y - d.y) < 1;
/** Doors between a room and the one above hang on the lower room's wall. */
export const doorLine = (d: Door) => (d.gate === "boss" ? d.y + 1.5 : d.side === "n" || d.side === "s" ? d.y + 1.5 : d.y);

// ── Can it be finished? ───────────────────────────────────────────────────

/**
 * Walk the dungeon tile by tile, trying every order of spending keys.
 * Returns what's wrong, or nothing. Used by `npm run check`.
 */
export function check(d: Dungeon): string[] {
    const wrong = new Set<string>();
    const cell = (p: Spot) => Math.floor(p.y) * DW + Math.floor(p.x);
    const post = new Set(d.posts.map(cell));
    const block = new Set([...post, ...d.rooms.flatMap((r) => [...(r.prize && !r.prize.loose ? [cell(r.prize)] : []), ...(r.crate ? [cell(r.crate)] : [])])]);
    const shut = new Map<number, Door>();
    for (const q of d.doors) if (q.gate !== "open" && q.gate !== "moat") {
        for (let y = Math.floor(q.y - 4); y < q.y + 4; y++) for (let x = Math.floor(q.x - 3); x < q.x + 3; x++) if (inDoor(q, x + 0.5, y + 0.5)) shut.set(y * DW + x, q);
    }
    const steps = [1, -1, DW, -DW];

    const flood = (hook: boolean, open: Set<number>) => {
        const seen = new Uint8Array(DW * DH), q = [cell(d.start)];
        seen[q[0]] = 1;
        const stand = (n: number) => d.tiles[n] === FLOOR && !block.has(n) && !(shut.has(n) && !open.has(shut.get(n)!.id));
        const go = (n: number) => { if (!seen[n] && stand(n)) { seen[n] = 1; q.push(n); } };
        for (let i = 0; i < q.length; i++) for (const s of steps) {
            go(q[i] + s);
            if (!hook) continue;
            for (let k = 1, n = q[i] + s; k <= HOOK_REACH && d.tiles[n] !== WALL; k++, n += s) {
                if (post.has(n)) { go(n - s); break; }
                if (block.has(n) || (shut.has(n) && !open.has(shut.get(n)!.id))) break;
            }
        }
        return seen;
    };
    const beside = (seen: Uint8Array, p: Spot) => steps.some((s) => seen[cell(p) + s]);
    const inLine = (seen: Uint8Array, p: Spot) => steps.some((s) => {
        for (let k = 1, n = cell(p) + s; k < HOOK_REACH && d.tiles[n] !== WALL && !block.has(n); k++, n += s) if (seen[n]) return true;
        return false;
    });

    const play = (spent: number[]) => {
        const open = new Set(spent), got = new Set<Prize | number>();
        let seen = flood(false, open), keys = 0, hook = false;
        for (let more = true; more; ) {
            more = false;
            for (const r of d.rooms) {
                if (r.prize && !got.has(r.id) && (r.prize.loose ? hook && inLine(seen, r.prize) : beside(seen, r.prize))) {
                    got.add(r.id).add(r.prize.kind);
                    if (r.prize.kind === "key") keys++;
                    if (r.prize.kind === "hook") hook = true;
                    more = true;
                }
                if (r.crate && hook && !got.has(-1)) {
                    // Anywhere on the far side of the plate will do.
                    const s = Math.sign(r.plate!.x - r.crate.x);
                    for (let x = r.plate!.x + s, k = Math.abs(x - r.crate.x); k <= HOOK_REACH && d.tile(x, r.crate.y) === FLOOR; x += s, k++)
                        if (seen[cell({ x, y: r.crate.y })]) { got.add(-1); for (const q of d.doors) if (q.gate === "bars") open.add(q.id); more = true; break; }
                }
            }
            if (got.has("bosskey")) for (const q of d.doors) if (q.gate === "boss" && !open.has(q.id)) { open.add(q.id); more = true; }
            if (more) seen = flood(hook, open);
        }
        const left = keys - spent.length;
        const next = d.doors.filter((q) => q.gate === "lock" && !open.has(q.id) && [q.a, q.b].some((r) => {
            const p = { x: q.x, y: doorLine(q) };
            return d.rooms[r] && steps.some((s) => [0, -1].some((o) => [0, -1].some((u) => seen[cell({ x: p.x + o * 0.6 + 0.1, y: p.y + u * 0.6 + 0.1 }) + s])));
        }));
        if (left > 0 && next.length) { for (const q of next) play([...spent, q.id]); return; }
        const boss = d.rooms.find((r) => r.role === "boss")!;
        if (!seen[cell({ x: boss.x + 12, y: boss.y + 10 })]) wrong.add(`stuck after opening ${spent.length} locks`);
        if (!hook) wrong.add("no hook");
        for (const r of d.rooms) {
            if (r.prize && !got.has(r.id)) wrong.add(`can't get the ${r.prize.kind} in the ${r.role}`);
            for (const f of r.foes) if (r.fight && !beside(seen, f)) wrong.add(`can't reach a ${f.kind} in a room that locks`);
        }
        // With everything open, no reachable tile may be a trap.
        const all = flood(true, new Set(d.doors.map((q) => q.id)));
        for (const p of d.posts) if (!beside(all, p)) wrong.add("a post nobody can use");
    };
    play([]);

    // Doors mustn't be shut in by what the seed put in front of them.
    const seen = flood(true, new Set(d.doors.map((q) => q.id)));
    for (const q of d.doors) for (const o of [-1, 0]) {
        const p = q.side === "n" || q.side === "s" ? { x: q.x + o, y: doorLine(q) - 0.1 } : { x: q.x - 0.1, y: q.y + o };
        if (!seen[cell(p)]) wrong.add("a door nobody can walk through");
    }
    return [...wrong];
}
