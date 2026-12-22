import { createRng, type Rng } from "@ujjwalvivek/tinyts/core";
import { solved, WAYS, type Puzzle, type Way } from "./light";
import { BARE, BEND, CRATES, DRY, FERRY, flip, IH, IW, LAKES, PRISM, REACH, rows, RAFT, FLATS, SLIDE, SLIDE_MORE, TORCHES, WHEEL, WHEEL_DARK } from "./rooms";
import type { Spot } from "./town";

// What's under each island. Rooms sit on a 4 by 4 grid with the boss above.
// A recipe gives the order, which is always the same: a key, a lock, the
// dungeon's treasure, places you need it for, a second lock, the boss's key.
// Where it all goes comes from the seed. Plain data, so it can be checked without a browser.

export const COLS = 4;
export const ROWS = 4;
const RW = IW + 3;
const RH = IH + 4;
const TOP = 20; // the arena's rows
export const DW = COLS * RW + 3;
export const DH = TOP + ROWS * RH;
export const HOOK_REACH = 8; // tiles

export const WALL = 0, FLOOR = 1, WATER = 2, ICE = 3;
/** In the Works the water goes up and down: a floor that floods, and rafts that only reach when it has. */
export const TIDE = 4, FLOAT = 5;
export type Side = "n" | "e" | "s" | "w";
export const SIDES: Record<Side, { dx: number; dy: number; back: Side }> = {
    n: { dx: 0, dy: -1, back: "s" }, e: { dx: 1, dy: 0, back: "w" }, s: { dx: 0, dy: 1, back: "n" }, w: { dx: -1, dy: 0, back: "e" },
};
export type Gate = "open" | "lock" | "moat" | "bars" | "sun" | "ice" | "boss";
export type Role = "entrance" | "yard" | "keyfight" | "spitters" | "hook" | "crabs" | "lake" | "crate" | "reach" | "vault" | "treat" | "boss" | "sandpit" | "prism" | "den" | "eyes" | "shield" | "gallery" | "ferry" | "snowyard" | "slide" | "dark" | "frost" | "lantern" | "torches" | "slidemore" | "hall" | "wheel" | "wet" | "flats" | "gloom" | "raft";
export type FoeKind = "slime" | "big" | "thistle" | "crab" | "scorpion" | "eye" | "scarab" | "snowman" | "frostling" | "moth" | "barnacle" | "flounder";
export type Prize = "key" | "hook" | "mirror" | "lantern" | "bosskey" | "heart";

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
    note?: Spot & { n: number };
    /** Light every sunstone and the way on opens. */
    light?: Puzzle;
    /** Torches: light them all at once and the way on opens. */
    fires?: Spot[];
    /** Turn one and the water goes up or down everywhere. */
    wheels?: Spot[];
    /** You only see what your light falls on. */
    dark?: boolean;
}
export interface Dungeon {
    seed: number;
    /** You come with the hook, or find it here. */
    hook: boolean;
    /** The same for the other two. */
    mirror: boolean;
    lantern: boolean;
    rooms: Room[];
    doors: Door[];
    tiles: Uint8Array;
    posts: Spot[];
    pots: Spot[];
    /** Rocks frozen into the ice. */
    boulders: Spot[];
    /** There are wheels, so there's water to move. */
    wheels: boolean;
    start: Spot;
    tile: (x: number, y: number) => number;
}

const has = (r: Room, s: Side) => r.doors[s] !== undefined;

/** One room to add: next to one of the rooms named, behind a gate. */
interface Step { name: string; role: Role; or?: Role; by: string; zone: number; gate?: Gate }
interface Recipe {
    steps: Step[];
    /** Rooms with water or a puzzle already, where no moat fits. */
    full: Role[];
    /** Rooms that only ever have the one way in the recipe gives them. */
    apart: Role[];
    /** Extra ways round that need the hook. Only where you find it down there. */
    leaps: boolean;
    /** What you come with. */
    hook: boolean;
    mirror?: boolean;
    lantern?: boolean;
    /** What each room's floor is picked from. The rest are dry. */
    floors: Partial<Record<Role, string[]>>;
    foes: Partial<Record<Role, FoeKind[]>>;
    chests: Partial<Record<Role, Prize>>;
    fights: Role[];
    /** Rooms with a note on the wall, in the order the notes are written. */
    notes: Role[];
    dark?: Role[];
}

const CELLAR: Recipe = {
    steps: [
        { name: "yard", role: "yard", or: "spitters", by: "entrance", zone: 0 },
        { name: "keyfight", role: "keyfight", by: "entrance yard", zone: 0 },
        { name: "spit", role: "spitters", by: "entrance yard keyfight", zone: 1, gate: "lock" },
        { name: "hook", role: "hook", by: "spit", zone: 1 },
        { name: "crabs", role: "crabs", by: "hook", zone: 2, gate: "moat" },
        { name: "lake", role: "lake", by: "crabs", zone: 2 },
        { name: "crate", role: "crate", by: "lake crabs", zone: 2 },
        { name: "reach", role: "reach", by: "crate", zone: 2, gate: "bars" },
        { name: "vault", role: "vault", by: "crabs lake crate reach", zone: 3, gate: "lock" },
        // Something to come back for once you have the hook.
        { name: "treat", role: "treat", by: "entrance yard keyfight spit hook", zone: 2, gate: "moat" },
    ],
    full: ["lake", "crate", "reach"], apart: ["treat", "vault", "reach", "hook"], leaps: true, hook: false,
    floors: { lake: LAKES, reach: REACH, crate: CRATES, hook: BARE, treat: BARE, entrance: BARE },
    foes: { yard: ["slime", "slime", "slime"], keyfight: ["slime", "slime", "big"], spitters: ["thistle", "thistle", "slime"], crabs: ["crab", "crab"], crate: ["thistle"], reach: ["thistle", "crab"], vault: ["crab", "crab", "thistle"] },
    chests: { keyfight: "key", hook: "hook", vault: "bosskey", treat: "heart" },
    fights: ["keyfight", "crabs", "vault"],
    notes: ["entrance", "hook", "crabs", "vault"],
};
const TEMPLE: Recipe = {
    steps: [
        { name: "yard", role: "sandpit", by: "entrance", zone: 0 },
        { name: "prism", role: "prism", by: "entrance yard", zone: 0 },
        { name: "den", role: "den", by: "prism", zone: 0, gate: "sun" },
        { name: "eyes", role: "eyes", by: "entrance yard prism", zone: 1, gate: "lock" },
        { name: "shield", role: "shield", by: "eyes", zone: 1 },
        { name: "gallery", role: "gallery", by: "shield", zone: 2, gate: "sun" },
        { name: "ferry", role: "ferry", by: "gallery", zone: 2 },
        { name: "reach", role: "reach", by: "ferry", zone: 2, gate: "sun" },
        { name: "vault", role: "vault", by: "gallery ferry reach", zone: 3, gate: "lock" },
        { name: "treat", role: "treat", by: "entrance yard eyes gallery", zone: 2, gate: "moat" },
    ],
    full: ["prism", "shield", "ferry", "reach"], apart: ["treat", "vault", "reach", "den", "shield", "ferry"], leaps: false, hook: true,
    floors: { prism: PRISM, shield: BEND, ferry: FERRY, reach: REACH, treat: BARE, entrance: BARE },
    foes: { sandpit: ["scorpion", "scorpion"], prism: ["scorpion"], den: ["scarab", "scarab"], eyes: ["eye", "scorpion"], gallery: ["eye", "eye", "scarab"], reach: ["eye"], vault: ["eye", "scarab", "scarab"] },
    chests: { den: "key", shield: "mirror", vault: "bosskey", treat: "heart" },
    fights: ["den", "gallery", "vault"],
    notes: ["entrance", "prism", "shield", "vault"],
};
const HALLS: Recipe = {
    steps: [
        { name: "yard", role: "snowyard", by: "entrance", zone: 0 },
        { name: "slide", role: "slide", by: "entrance yard", zone: 0 },
        { name: "dark", role: "dark", by: "entrance yard", zone: 0 },
        { name: "frost", role: "frost", by: "entrance yard dark", zone: 1, gate: "lock" },
        { name: "lantern", role: "lantern", by: "frost", zone: 1, gate: "moat" },
        { name: "torches", role: "torches", by: "lantern", zone: 2, gate: "ice" },
        { name: "more", role: "slidemore", by: "torches", zone: 2, gate: "sun" },
        { name: "hall", role: "hall", by: "torches", zone: 2 },
        { name: "vault", role: "vault", by: "torches hall more", zone: 3, gate: "lock" },
        { name: "treat", role: "treat", by: "entrance yard dark frost hall", zone: 2, gate: "ice" },
    ],
    full: ["slide", "slidemore", "torches"], apart: ["slide", "treat", "vault", "lantern", "slidemore"], leaps: false, hook: true,
    floors: { slide: SLIDE, slidemore: SLIDE_MORE, torches: TORCHES, lantern: BARE, treat: BARE, entrance: BARE },
    foes: { snowyard: ["snowman", "snowman"], dark: ["moth", "moth", "slime"], frost: ["frostling", "frostling", "snowman"], torches: ["moth"], hall: ["snowman", "snowman", "moth"], vault: ["frostling", "frostling", "snowman", "snowman"] },
    chests: { slide: "key", lantern: "lantern", slidemore: "key", vault: "bosskey", treat: "heart" },
    fights: ["frost", "vault"],
    notes: ["entrance", "slide", "lantern", "vault"],
    dark: ["dark", "torches", "hall"],
};
const WORKS: Recipe = {
    steps: [
        { name: "wheel", role: "wheel", by: "entrance", zone: 0 },
        { name: "yard", role: "wet", by: "entrance wheel", zone: 0 },
        { name: "flats", role: "flats", by: "wheel yard", zone: 0 },
        { name: "gloom", role: "gloom", by: "wheel yard", zone: 1, gate: "lock" },
        { name: "ferry", role: "ferry", by: "gloom", zone: 2 },
        { name: "raft", role: "raft", by: "ferry", zone: 2, gate: "sun" },
        { name: "torches", role: "torches", by: "gloom", zone: 2, gate: "ice" },
        { name: "more", role: "slidemore", by: "torches", zone: 2, gate: "sun" },
        { name: "vault", role: "vault", by: "gloom torches", zone: 3, gate: "lock" },
    ],
    full: ["ferry", "raft", "torches", "slidemore", "flats", "wheel", "gloom"], apart: ["flats", "ferry", "raft", "slidemore", "vault"], leaps: false, hook: true, mirror: true, lantern: true,
    floors: { wheel: WHEEL, flats: FLATS, gloom: WHEEL_DARK, ferry: FERRY, raft: RAFT, torches: TORCHES, slidemore: SLIDE_MORE, entrance: BARE },
    foes: { wet: ["flounder", "flounder", "crab"], flats: ["flounder"], gloom: ["moth", "flounder", "flounder"], torches: ["crab"], vault: ["barnacle", "barnacle", "flounder", "big"] },
    chests: { flats: "key", raft: "key", slidemore: "heart", vault: "bosskey" },
    fights: ["vault"],
    notes: ["entrance", "wheel", "gloom", "vault"],
    dark: ["gloom"],
};
export const RECIPES = [CELLAR, TEMPLE, HALLS, WORKS];

function plan(rng: Rng, recipe: Recipe): { rooms: Room[]; doors: Door[] } | null {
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
    const canDig = (r: Room) => !r.moat && !recipe.full.includes(r.role);

    const named: Record<string, Room> = { entrance: add(rng.int(0, COLS - 1), ROWS - 1, "entrance", 0) };
    for (const s of recipe.steps) {
        // Put it next to one of the rooms it can go by.
        const role = s.or && !rng.chance(0.5) ? s.or : s.role, gate = s.gate ?? "open";
        const spots = s.by.split(" ").map((n) => named[n]).flatMap((a) => (gate === "moat" && !canDig(a) ? [] : (Object.keys(SIDES) as Side[]).map((w) => ({ a, w, c: a.c + SIDES[w].dx, r: a.r + SIDES[w].dy }))))
            .filter((p) => p.c >= 0 && p.r >= 0 && p.c < COLS && p.r < ROWS && !at(p.c, p.r));
        if (!spots.length) return null;
        const p = rng.pick(spots);
        link(p.a, (named[s.name] = add(p.c, p.r, role, s.zone)), p.w, gate);
    }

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
        if (!b || has(a, s) || b.zone < a.zone || [a, b].some((r) => recipe.apart.includes(r.role))) continue;
        if (a.zone === b.zone && a.id < b.id && rng.chance(0.6)) link(a, b, s, "open");
        else if (recipe.leaps && a.zone < 2 && b.zone === 2 && canDig(a) && rng.chance(0.5)) link(a, b, s, "moat");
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

export function makeDungeon(seed: number, isle = 0): Dungeon {
    const rng = createRng(seed * 7919 + 17 + isle * 104729), recipe = RECIPES[isle];
    let made: ReturnType<typeof plan> = null;
    while (!made) made = plan(rng, recipe);
    const { rooms, doors } = made;
    const tiles = new Uint8Array(DW * DH);
    const posts: Spot[] = [], pots: Spot[] = [], boulders: Spot[] = [];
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
            // The pool it lives in.
            if (isle === 3) { r.dark = true; for (let y = 1; y < 6; y++) for (let x = 6 - (y > 1 && y < 5 ? 1 : 0); x < 18 + (y > 1 && y < 5 ? 1 : 0); x++) set(r.x + x, r.y + y, WATER); }
            // Two frozen puddles to fight round.
            if (isle === 2) { r.dark = true; for (let y = 6; y < 9; y++) for (const x0 of [6, 14]) for (let x = 0; x < 4; x++) set(r.x + x0 + x, r.y + y, ICE); }
            continue;
        }
        const from = recipe.floors[r.role] ?? (r.moat ? BARE : DRY);
        let shape = flip(rows(rng.pick(from)), rng.chance(0.5), rng.chance(0.5));
        if (r.moat) shape = dig(shape, r.moat);
        shape.forEach((line, y) => [...line].forEach((ch, x) => {
            const thing = ">v<^".indexOf(ch), wet = "Sab>v<^".includes(ch) && line.includes("~~");
            const rock = ch === "#" && line.includes("i");
            if (rock) boulders.push(mid(x, y));
            set(r.x + x, r.y + y, rock ? ICE : ch === "#" ? WALL : ch === "~" || ch === "k" || wet ? WATER : ch === "i" || (ch === "h" && line.includes("i")) ? ICE : ch === "m" ? TIDE : ch === "r" ? FLOAT : FLOOR);
            if (ch === "W") (r.wheels ??= []).push(mid(x, y));
            if (ch === "f") (r.fires ??= []).push(mid(x, y));
            if (ch === "h") r.prize = { ...mid(x, y), kind: recipe.chests[r.role]!, loose: false };
            if (thing >= 0 || "Sab".includes(ch)) {
                r.light ??= { lamps: [], suns: [], statues: [] };
                if (thing >= 0) r.light.lamps.push({ ...mid(x, y), way: thing as Way });
                else if (ch === "S") r.light.suns.push(mid(x, y));
                else r.light.statues.push({ ...mid(x, y), lean: ch === "a" ? 0 : 1 });
            }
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
            const lit = r.light && [...r.light.lamps, ...r.light.suns, ...r.light.statues].some((q) => Math.abs(q.x - r.x - x - 0.5) < 1 || Math.abs(q.y - r.y - y - 0.5) < 1);
            const hot = r.fires?.some((q) => Math.hypot(q.x - r.x - x - 0.5, q.y - r.y - y - 0.5) < 2.4);
            if (!byDoor && !tight && !lit && !hot && !(r.crate && Math.abs(r.y + y + 0.5 - r.crate.y) < 1)) free.push(mid(x, y));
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
        const prize = recipe.chests[r.role];
        if (prize && !r.prize) chest(prize);
        r.dark = recipe.dark?.includes(r.role);
        foes(...(recipe.foes[r.role] ?? []));
        r.fight = recipe.fights.includes(r.role);
        if (recipe.notes.includes(r.role)) {
            const x = [3, 12, 2, 13].find((q) => shape[0][q] === ".");
            if (x !== undefined) r.note = { ...mid(x, 0), n: recipe.notes.indexOf(r.role) };
        }
        if (!["lake", "ferry", "slide", "slidemore", "flats", "raft", "gloom"].includes(r.role) && !r.moat) for (let i = rng.int(0, 3); i > 0 && free.length; i--) pots.push(take(1.5));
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
    return { seed, hook: recipe.hook, mirror: !!recipe.mirror, lantern: !!recipe.lantern, rooms, doors, tiles, posts, pots, boulders, wheels: rooms.some((r) => r.wheels), tile, start: { x: e.x + 8, y: e.y + IH - 1.2 } };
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
    const lit = (r: Room): Spot[] => (r.light ? [...r.light.lamps, ...r.light.suns, ...r.light.statues] : []);
    const post = new Set(d.posts.map(cell));
    const block = new Set([...post, ...d.boulders.map(cell), ...d.rooms.flatMap((r) => [...(r.prize && !r.prize.loose ? [cell(r.prize)] : []), ...(r.crate ? [cell(r.crate)] : []), ...lit(r).map(cell), ...(r.fires ?? []).map(cell), ...(r.wheels ?? []).map(cell)])]);
    const shut = new Map<number, Door>();
    for (const q of d.doors) if (q.gate !== "open" && q.gate !== "moat") {
        for (let y = Math.floor(q.y - 4); y < q.y + 4; y++) for (let x = Math.floor(q.x - 3); x < q.x + 3; x++) if (inDoor(q, x + 0.5, y + 0.5)) shut.set(y * DW + x, q);
    }
    const steps = [1, -1, DW, -DW];

    /** Everywhere you can get to, turning the wheels as often as you like. */
    const flood = (hook: boolean, open: Set<number>) => {
        const wheels = d.rooms.flatMap((r) => (r.wheels ?? []).map(cell)), high = pour(hook, open, false, [cell(d.start)]);
        if (!wheels.length) return high;
        const seen = [high, new Uint8Array(DW * DH)];
        // From each wheel you can reach, the same again with the water the other way.
        for (let more = true; more; ) {
            more = false;
            for (const low of [0, 1]) {
                const from = wheels.flatMap((w) => steps.map((s) => w + s)).filter((n) => seen[low][n] && !seen[1 - low][n]);
                if (!from.length) continue;
                more = true;
                pour(hook, open, !low, from).forEach((v, n) => { if (v) seen[1 - low][n] = 1; });
            }
        }
        return high.map((v, n) => v | seen[1][n]);
    };
    const pour = (hook: boolean, open: Set<number>, low: boolean, from: number[]) => {
        const seen = new Uint8Array(DW * DH), q = [...from];
        for (const n of q) seen[n] = 1;
        const stand = (n: number) => (d.tiles[n] === FLOOR || d.tiles[n] === ICE || d.tiles[n] === (low ? TIDE : FLOAT)) && !block.has(n) && !(shut.has(n) && !open.has(shut.get(n)!.id));
        const go = (n: number) => { if (!seen[n] && stand(n)) { seen[n] = 1; q.push(n); } };
        for (let i = 0; i < q.length; i++) for (const s of steps) {
            // On ice you go until something stops you, or until there's floor again.
            let to = q[i] + s;
            if (stand(to)) while (d.tiles[to] === ICE && stand(to + s)) to += s;
            go(to);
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

    /** Can you get right up to this door? */
    const at = (q: Door, seen: Uint8Array) => {
        const p = { x: q.x, y: doorLine(q) };
        return steps.some((s) => [0, -1].some((o) => [0, -1].some((u) => seen[cell({ x: p.x + o * 0.6 + 0.1, y: p.y + u * 0.6 + 0.1 }) + s])));
    };
    /** Can this room's light be sent home from somewhere you can stand? */
    const opens = (r: Room, seen: Uint8Array, shield: boolean) => {
        const p = r.light!, stops = (x: number, y: number) => d.tile(x, y) === WALL, n = p.statues.length;
        if (solved(p, stops)) wrong.add(`the ${r.role} starts solved`);
        const turned = (k: number): Puzzle => ({ ...p, statues: p.statues.map((s, i) => ({ ...s, lean: ((k >> i) & 1) as 0 | 1 })) });
        if (p.statues.some((s) => !beside(seen, s))) return false;
        for (let k = 0; k < 1 << n; k++) {
            if (solved(turned(k), stops)) return true;
            if (shield) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (seen[y * DW + x])
                for (const way of WAYS.keys()) if (solved(turned(k), stops, { x: x + 0.5, y: y + 0.5, way: way as Way, shield: true })) return true;
        }
        return false;
    };
    /** Can every torch be lit? Fire from the lantern reaches two tiles, over water too. */
    const burns = (r: Room, seen: Uint8Array) => r.fires!.every((f) => steps.some((s) => seen[cell(f) + s] || (d.tiles[cell(f) + s] !== WALL && !block.has(cell(f) + s) && seen[cell(f) + s * 2])));
    const play = (spent: number[]) => {
        const open = new Set(spent), got = new Set<Prize | number>();
        if (d.mirror) got.add("mirror");
        if (d.lantern) got.add("lantern");
        let seen = flood(d.hook, open), keys = 0, hook = d.hook;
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
            for (const r of d.rooms) if (r.light && !got.has(-10 - r.id) && opens(r, seen, got.has("mirror"))) {
                got.add(-10 - r.id);
                for (const q of d.doors) if (q.gate === "sun" && q.a === r.id) open.add(q.id);
                more = true;
            }
            for (const r of d.rooms) if (r.fires && got.has("lantern") && !got.has(-10 - r.id) && burns(r, seen)) {
                got.add(-10 - r.id);
                for (const q of d.doors) if (q.gate === "sun" && q.a === r.id) open.add(q.id);
                more = true;
            }
            if (got.has("lantern")) for (const q of d.doors) if (q.gate === "ice" && !open.has(q.id) && at(q, seen)) { open.add(q.id); more = true; }
            if (got.has("bosskey")) for (const q of d.doors) if (q.gate === "boss" && !open.has(q.id)) { open.add(q.id); more = true; }
            if (more) seen = flood(hook, open);
        }
        const left = keys - spent.length;
        const next = d.doors.filter((q) => q.gate === "lock" && !open.has(q.id) && at(q, seen));
        if (left > 0 && next.length) { for (const q of next) play([...spent, q.id]); return; }
        const boss = d.rooms.find((r) => r.role === "boss")!;
        if (!seen[cell({ x: boss.x + 12, y: boss.y + 10 })]) wrong.add(`stuck after opening ${spent.length} locks`);
        if (!hook) wrong.add("no hook");
        for (const r of d.rooms) if ((r.light || r.fires) && !got.has(-10 - r.id)) wrong.add(`can't light the ${r.role}`);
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
