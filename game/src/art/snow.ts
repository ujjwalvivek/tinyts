import { blot, dot, hatch, INK, pen, RED, ring, shape, steady, wobble, type Ctx, type Pt } from "./ink";
import type { Facing } from "./people";
import type { Sheet, Sprite } from "./sheet";
import { TILE } from "../world/land";
import type { House } from "../world/town";

// The snow island and what's under it.

const SNOW = "#f3f6f4", ICE = "#b9dbe6", STONE = "#9aa3b8", WOOD = "#a9784c", GOLD = "#f3bf4a", FIRE = "#e8743a", BRONZE = "#b98a52", GREEN = "#5d8a72";

/** Snow lying along the top of something: lumpy above, straight below. */
const drift = (x0: number, x1: number, y: number, h: number): Pt[] => {
    const n = Math.max(4, Math.round((x1 - x0) / 9)), top: Pt[] = Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y - h * (0.6 + 0.4 * Math.sin(i * 2.3 + x0)) * (i === 0 || i === n ? 0.3 : 1)]);
    return [...top, [x1 + 1, y + 3], [x0 - 1, y + 3]];
};
/** A tongue of flame, for sticks, torches and braziers. */
function fire(g: Ctx, x: number, y: number, s: number, i: number) {
    const w = i % 2 ? 1 : -1;
    g.globalAlpha = 0.3; dot(g, x, y - 9 * s, 17 * s, 17 * s, GOLD); g.globalAlpha = 1;
    shape(g, [[x - 7 * s, y], [x - 9 * s, y - 8 * s], [x - 3 * s + w * s, y - 14 * s], [x + w * 3 * s, y - 25 * s], [x + 4 * s, y - 14 * s], [x + 9 * s, y - 9 * s], [x + 6 * s, y]], FIRE, 2.2, 1, 0);
    blot(g, [[x - 3.5 * s, y - 1], [x - 4 * s, y - 6 * s], [x + w * s, y - 14 * s], [x + 4 * s, y - 6 * s], [x + 3 * s, y - 1]], "#ffe08a");
}
function pine(g: Ctx, i: number) {
    const c = 34, bare = i % 4 === 3;
    pen(g, [[c - 3, 66], [c - 3, 81]], 3); pen(g, [[c + 3, 66], [c + 3, 81]], 3);
    if (bare) {
        // Lost its needles, kept its dignity.
        pen(g, [[c, 81], [c - 1, 50], [c + 2, 14]], 5.4); pen(g, [[c, 80], [c - 1, 50], [c + 2, 15]], 2.2, "#8a6a55");
        for (const [y, l, s] of [[56, 20, -1], [46, 19, 1], [36, 15, -1], [28, 12, 1]]) { pen(g, [[c, y], [c + s * l * 0.6, y - 7], [c + s * l, y - 15]], 2.8); shape(g, drift(Math.min(c + s * l * 0.35, c + s * l), Math.max(c + s * l * 0.35, c + s * l), y - 9, 5), SNOW, 1.4, 1, 0); }
        return;
    }
    for (const [y, w, h] of [[72, 25, 26], [54, 20, 24], [36, 14, 24]]) {
        shape(g, [[c, y - h - 8], [c + w * 0.55, y - 9], [c + w, y], [c + w * 0.4, y - 2], [c, y + 2], [c - w * 0.4, y - 2], [c - w, y], [c - w * 0.55, y - 9]], [GREEN, "#4f7d74", "#6a9078"][i % 3], 2.3, 1, 0);
        shape(g, [[c, y - h - 9], [c + w * 0.5, y - 11], [c + w * 0.72, y - 5], [c + w * 0.3, y - 9], [c + 2, y - 5], [c - w * 0.28, y - 10], [c - w * 0.66, y - 5], [c - w * 0.5, y - 11]], SNOW, 1.7, 1, 0);
    }
}
/** Logs, a lot of snow, and one warm window. */
function cabin(g: Ctx, b: House) {
    const w = b.w * TILE, x0 = 16, x1 = 16 + w, eave = 78, floor = 128, c = (x0 + x1) / 2, top = x1 - 28;
    shape(g, [[x0 + 5, eave], [x1 - 5, eave], [x1 - 5, floor], [x0 + 5, floor]], ["#b98a62", "#a97c5a", "#c2966c"][b.roof], 2.8, 1);
    for (let y = eave + 11; y < floor - 4; y += 10) pen(g, [[x0 + 6, y], [x1 - 6, y + wobble(-0.6, 0.6)]], 1.5);
    for (const x of [x0 + 5, x1 - 5]) for (let y = eave + 6; y < floor; y += 10) { shape(g, ring(x, y, 4.4, 4.4, 9), "#d9b48a", 1.7, 1, 0); }
    shape(g, [[top - 20, 8], [top - 4, 7], [top - 4, 42], [top - 20, 42]], STONE, 2.3, 1);
    shape(g, drift(top - 23, top - 1, 9, 7), SNOW, 1.9, 1, 0);
    shape(g, [[x0 + 24, 30], [top + 6, 27], [x1 + 7, eave + 6], [x0 - 7, eave + 8]], SNOW, 3, 1);
    // Long icicles off the eaves, because nobody dares knock them down.
    for (let x = x0 - 2; x < x1 + 4; x += 9) { const l = wobble(5, 14); blot(g, [[x, eave + 6], [x + 5, eave + 6], [x + 2.6, eave + 7 + l]], INK); blot(g, [[x + 1.2, eave + 5], [x + 3.9, eave + 5], [x + 2.6, eave + 3 + l]], ICE); }
    for (let i = 0; i < 4; i++) pen(g, [[x0 + 30 + i * w * 0.17, 42 + i * 5], [x0 + 38 + i * w * 0.17, 40 + i * 5]], 1.3, "rgba(92,120,150,.7)");
    shape(g, [[c - 12, floor], [c - 12, eave + 22], [c, eave + 16], [c + 12, eave + 22], [c + 12, floor]], "#6e4f3c", 2.4, 1, 0); dot(g, c + 6, floor - 14, 2, 2, GOLD);
    for (const x of [x0 + 18, x1 - 38]) { shape(g, [[x, eave + 19], [x + 19, eave + 19], [x + 19, eave + 36], [x, eave + 36]], GOLD, 2.1, 1, 0); pen(g, [[x + 9.5, eave + 19], [x + 9.5, eave + 36]], 1.5); shape(g, drift(x - 2, x + 21, eave + 38, 4), SNOW, 1.4, 1, 0); }
    shape(g, drift(x0 - 6, c - 14, floor + 1, 7), SNOW, 1.8, 1, 0); shape(g, drift(c + 14, x1 + 7, floor + 1, 6), SNOW, 1.8, 1, 0);
    // The inn's sign: a mug, steaming quietly.
    if (b.shop) { shape(g, [[x1 - 4, eave + 10], [x1 + 18, eave + 10], [x1 + 18, eave + 32], [x1 - 4, eave + 32]], "#fff4d8", 2, 1, 0); shape(g, [[x1 + 1, eave + 19], [x1 + 11, eave + 19], [x1 + 10, eave + 29], [x1 + 2, eave + 29]], RED, 1.6, 1, 0); pen(g, [[x1 + 11, eave + 21], [x1 + 14, eave + 24], [x1 + 10, eave + 27]], 1.6); for (const d of [3, 8]) pen(g, [[x1 + d, eave + 17], [x1 + d + 1, eave + 13]], 1); }
}
function iceGate(g: Ctx, open: boolean) {
    shape(g, [[4, 116], [8, 36], [22, 18], [55, 8], [88, 18], [102, 36], [106, 116]], STONE, 3.2, 1);
    for (const [x, y, l] of [[12, 56, 14], [11, 80, 15], [14, 100, 14], [84, 62, 14], [86, 86, 14], [82, 106, 18]]) pen(g, [[x, y], [x + l, y + 1]], 1.6);
    const mouth: Pt[] = [[30, 116], [30, 54], [40, 40], [55, 34], [70, 40], [80, 54], [80, 116]];
    if (open) { blot(g, mouth); pen(g, mouth, 3); for (let i = 0; i < 5; i++) pen(g, [[36 + i, 110 - i * 9], [74 - i, 110 - i * 9]], 1.5, "#a9b7cc"); }
    else {
        shape(g, mouth, ICE, 3.2, 1, 0);
        for (const p of [[[38, 112], [44, 84], [40, 62]], [[60, 112], [66, 90], [58, 70], [64, 48]], [[44, 84], [58, 70]]] as Pt[][]) pen(g, p, 1.6);
        for (const [x, y] of [[48, 56], [70, 76], [50, 100]]) pen(g, [[x, y], [x - 5, y + 11]], 3, "#fffdf6");
    }
    shape(g, [[4, 38], [8, 26], [22, 9], [55, -1], [88, 9], [102, 26], [107, 38], [98, 34], [86, 24], [70, 22], [55, 16], [38, 22], [24, 24], [12, 34]], SNOW, 2.6, 1, 0);
    // A bell over the door.
    shape(g, [[47, 36], [48, 26], [55, 21], [62, 26], [63, 36]], open ? GOLD : "#8b8494", 2.2, 1, 0); dot(g, 55, 38, 2.6, 2.6);
}

/** Only ever moves when you've got your back to it. */
function snowman(g: Ctx, mood: "calm" | "awake" | "hurt", nose: boolean, i: number) {
    const x = 38, y = 74, tip = mood === "awake" ? (i ? 3 : -3) : 0;
    shape(g, ring(x, y - 13, 19, 15, 18, 0.02), SNOW, 2.8, 1, 0.6);
    shape(g, ring(x + tip * 0.5, y - 34, 14, 12, 16, 0.02), SNOW, 2.6, 1, 0.4);
    for (const d of [-39, -32, -17]) dot(g, x + tip * 0.4, y + d, 1.9);
    const up = mood === "awake";
    for (const s of [-1, 1]) { const e: Pt = [x + s * 29, y - (up ? 50 : 34) + (up && i ? s * 4 : 0)]; pen(g, [[x + s * 12, y - 36], e], 2.8); pen(g, [e, [e[0] + s * 5, e[1] - 5]], 2); pen(g, [e, [e[0] + s * 6, e[1] + 1]], 2); }
    const hx = x + tip, hy = y - 53;
    shape(g, ring(hx, hy, 11, 10, 14, 0.02), SNOW, 2.6, 1, 0.3);
    for (const s of [-1, 1]) {
        if (mood === "hurt") { pen(g, [[hx + s * 4 - 2, hy - 4], [hx + s * 4 + 2, hy]], 1.7); pen(g, [[hx + s * 4 + 2, hy - 4], [hx + s * 4 - 2, hy]], 1.7); }
        else dot(g, hx + s * 4, hy - 2, up ? 2.3 : 1.7, up ? 2.9 : 1.7);
        if (up) pen(g, [[hx + s * 7.5, hy - 8], [hx + s * 2, hy - 5]], 1.7);
    }
    if (nose) shape(g, [[hx - 1, hy + 0.5], [hx + 13, hy + 3], [hx - 1, hy + 5]], "#e8883a", 1.7, 1, 0);
    pen(g, up ? [[hx - 5, hy + 7], [hx, hy + 5], [hx + 5, hy + 7]] : [[hx - 4, hy + 6], [hx, hy + 7.5], [hx + 4, hy + 6]], 1.6);
    shape(g, [[hx - 8, hy - 9], [hx - 7, hy - 20], [hx + 7, hy - 20], [hx + 8, hy - 9]], "#5a5468", 2.2, 1, 0); shape(g, ring(hx, hy - 9, 13, 3, 12), "#5a5468", 2, 1, 0);
    pen(g, [[hx - 7, hy - 12], [hx + 7, hy - 12]], 2.6, RED);
    pen(g, [[x - 12, y - 45], [x + 12 + tip, y - 44]], 5.4); pen(g, [[x - 11, y - 45], [x + 11 + tip, y - 44]], 2.8, RED);
}
function moth(g: Ctx, up: boolean) {
    const x = 28, y = 24, k = up ? -10 : 5;
    for (const s of [-1, 1]) {
        shape(g, [[x + s * 2, y - 2], [x + s * 12, y - 11 + k], [x + s * 24, y - 9 + k], [x + s * 21, y + 2 + k * 0.4], [x + s * 6, y + 4]], "#cbb9a4", 2.3, 1, 0);
        shape(g, [[x + s * 2, y + 2], [x + s * 15, y + 4 + k * 0.2], [x + s * 13, y + 12], [x + s * 4, y + 9]], "#b7a48f", 2, 1, 0);
        dot(g, x + s * 16, y - 5 + k * 0.8, 3, 2.8); dot(g, x + s * 16, y - 5 + k * 0.8, 1.4, 1.3, GOLD);
        pen(g, [[x + s * 2, y - 7], [x + s * 6, y - 14]], 1.5);
    }
    shape(g, ring(x, y + 1, 4.4, 9, 12), "#8f7c6a", 2.2, 1, 0);
    for (const s of [-1, 1]) dot(g, x + s * 2.4, y - 5, 1.7, 1.9, "#fff3c4");
}
/** What a frozen slime wears. */
function shell(g: Ctx, crack: boolean) {
    const x = 36, y = 48;
    g.globalAlpha = 0.78;
    blot(g, [[x - 24, y + 4], [x - 26, y - 12], [x - 15, y - 28], [x + 4, y - 32], [x + 20, y - 24], [x + 26, y - 8], [x + 23, y + 4]], ICE);
    g.globalAlpha = 1;
    pen(g, [[x - 24, y + 4], [x - 26, y - 12], [x - 15, y - 28], [x + 4, y - 32], [x + 20, y - 24], [x + 26, y - 8], [x + 23, y + 4]], 2.7, INK, true);
    pen(g, [[x - 15, y - 28], [x - 8, y - 12], [x - 24, y + 2]], 1.3); pen(g, [[x + 20, y - 24], [x + 12, y - 10], [x + 23, y + 3]], 1.3);
    pen(g, [[x - 5, y - 26], [x + 6, y - 27]], 3.2, "#fffdf6");
    if (crack) pen(g, [[x + 2, y - 31], [x - 3, y - 18], [x + 5, y - 9], [x, y + 3]], 2.2);
}
const GLOW = (g: Ctx, x: number, y: number, r: number) => { g.globalAlpha = 0.35; dot(g, x, y, r, r, GOLD); g.globalAlpha = 1; };
/** A stone bowl on a leg, with or without a fire in it. */
function brazier(g: Ctx, lit: number) {
    const x = 30;
    if (lit) GLOW(g, x, 26, 28);
    pen(g, [[x - 10, 66], [x, 50], [x + 10, 66]], 4); pen(g, [[x, 66], [x, 48]], 4);
    if (lit) fire(g, x, 42, 1.15, lit); else for (const [a, b] of [[-9, -4], [0, -7], [8, -4]]) pen(g, [[x - a, 42], [x + a * 0.6, 42 + b]], 3, "#5a4a44");
    shape(g, [[x - 17, 39], [x + 17, 39], [x + 11, 53], [x - 11, 53]], STONE, 2.7, 1, 0);
    pen(g, [[x - 18, 39], [x + 18, 39]], 3.4);
}
/** The Frozen Bell. How much ice is still on it: 3 all of it, 0 none. */
function bell(g: Ctx, ice: number, mood: "calm" | "ring" | "open" | "hurt") {
    const x = 80, y = 92, body: Pt[] = [[x - 58, y + 26], [x - 46, y + 8], [x - 40, y - 24], [x - 27, y - 48], [x, y - 58], [x + 27, y - 48], [x + 40, y - 24], [x + 46, y + 8], [x + 58, y + 26]];
    pen(g, ring(x, y - 64, 11, 10, 14), 6, INK, true); pen(g, ring(x, y - 64, 11, 10, 14), 2.6, BRONZE, true);
    if (mood === "open") { GLOW(g, x, y + 20, 48); }
    shape(g, body, BRONZE, 4, 1, 0.8);
    blot(g, ring(x, y + 27, 57, 11, 26)); if (mood === "open" || mood === "hurt") { g.globalAlpha = 0.7; dot(g, x, y + 28, 44, 7, GOLD); g.globalAlpha = 1; }
    pen(g, ring(x, y + 27, 57, 11, 26), 3.4, INK, true);
    pen(g, [[x - 43, y - 8], [x, y - 3], [x + 43, y - 8]], 2.6); pen(g, [[x - 47, y + 7], [x, y + 12], [x + 47, y + 7]], 2.2);
    pen(g, [[x - 26, y - 38], [x - 32, y - 18]], 4, "#e6c48c");
    hatch(g, x + 20, y - 40, 16, 26, 4, 1.4);
    // A face cast into it, by someone in a bad mood.
    for (const s of [-1, 1]) {
        if (mood === "hurt") { pen(g, [[x + s * 15 - 5, y - 27], [x + s * 15 + 5, y - 17]], 3); pen(g, [[x + s * 15 + 5, y - 27], [x + s * 15 - 5, y - 17]], 3); }
        else { dot(g, x + s * 15, y - 22, 6, mood === "ring" ? 7.5 : 4.4); dot(g, x + s * 15, y - 22, 3, mood === "ring" ? 4 : 2, mood === "open" ? "#fff3c4" : GOLD); pen(g, [[x + s * 24, y - 34], [x + s * 6, y - 29]], 3.4); }
    }
    if (!ice) return;
    const n = [0, 0.45, 0.72, 1][ice];
    g.globalAlpha = 0.72; blot(g, [[x - 40 - 10 * n, y - 24], [x - 30, y - 56], [x, y - 68], [x + 30, y - 56], [x + 40 + 10 * n, y - 24], ...(ice > 1 ? [[x + 60, y + 24 * n], [x + 20, y + 14 + 14 * n], [x - 20, y + 10 + 14 * n], [x - 60, y + 24 * n]] as Pt[] : [[x + 18, y - 28], [x - 6, y - 34], [x - 22, y - 24]] as Pt[])], ICE); g.globalAlpha = 1;
    pen(g, [[x - 40 - 10 * n, y - 24], [x - 30, y - 56], [x, y - 68], [x + 30, y - 56], [x + 40 + 10 * n, y - 24]], 2.6);
    for (let i = 0; i < 4 + ice * 2; i++) { const a = x - 52 * n + ((104 * n) / (3 + ice * 2)) * i, b = y - 24 + 42 * n, l = 8 + ((i * 7) % 11) * n; blot(g, [[a - 4, b], [a + 4, b], [a, b + l + 4]]); blot(g, [[a - 2.4, b], [a + 2.4, b], [a, b + l]], ICE); }
    pen(g, [[x - 22, y - 50], [x - 34, y - 26]], 4, "#fffdf6");
}

export function makeSnow(s: Sheet) {
    let seed = 2100;
    const add = (w: number, h: number, ox: number, oy: number, f: (g: Ctx) => void): Sprite => { steady(seed++); return s.add(w, h, ox, oy, f); };
    const lots = (n: number, f: (i: number) => Sprite) => Array.from({ length: n }, (_, i) => f(i));
    const torch = (lit: number) => add(48, 78, 24, 64, (g) => {
        if (lit) GLOW(g, 24, 22, 22);
        shape(g, [[14, 72], [17, 60], [31, 60], [34, 72]], STONE, 2.6, 1, 0.5); pen(g, [[24, 62], [24, 36]], 7); pen(g, [[24, 61], [24, 37]], 3.4, WOOD);
        if (lit) fire(g, 24, 34, 0.95, lit);
        shape(g, [[14, 31], [34, 31], [30, 40], [18, 40]], "#6d6a78", 2.4, 1, 0);
    });
    return {
        lantern: add(30, 38, 15, 19, (g) => { pen(g, [[9, 10], [15, 3], [21, 10]], 2.2); shape(g, [[8, 10], [22, 10], [24, 31], [6, 31]], "#ffe9a8", 2.5, 1, 0); shape(g, [[15, 14], [19, 21], [17, 27], [12, 27], [11, 21]], FIRE, 1.6, 1, 0); shape(g, [[5, 31], [25, 31], [25, 35], [5, 35]], BRONZE, 2, 1, 0); shape(g, [[7, 8], [23, 8], [23, 12], [7, 12]], BRONZE, 2, 1, 0); }),
        puff: lots(4, (i) => add(92, 64, 6, 32, (g) => {
            // A breath of fire, drawn pointing right.
            const k = (i + 1) / 4, far = 24 + k * 60, w = 6 + k * 15, thin = i === 3 ? 0.55 : 1;
            g.globalAlpha = i === 3 ? 0.6 : 0.95;
            const p: Pt[] = [[8 + i * 7, 32], [far * 0.5, 32 - w * thin], [far * 0.8, 32 - w * 1.1 * thin], [far + 2, 32 - w * 0.25], [far - 6, 32 + w * 0.3], [far * 0.86, 32 + w * thin], [far * 0.5, 32 + w * 0.9 * thin]];
            shape(g, p, FIRE, 2.4, 1, 0); blot(g, p.map(([x, y]): Pt => [x * 0.84 + 4, 32 + (y - 32) * 0.55]), "#ffe08a"); g.globalAlpha = 1;
        })),
        torch: { off: torch(0), on: [torch(1), torch(2)] },
        brazier: { off: add(60, 72, 30, 62, (g) => brazier(g, 0)), on: lots(2, (i) => add(60, 72, 30, 62, (g) => brazier(g, i + 1))) },
        /** The big fire on the square, which is where all the others come from. */
        hearth: lots(2, (i) => add(104, 96, 52, 80, (g) => {
            GLOW(g, 52, 50, 46);
            for (const [a, b] of [[-22, 14], [22, -14], [-6, 24]]) { pen(g, [[52 + a, 76], [52 + b, 60]], 9); pen(g, [[52 + a, 76], [52 + b, 60]], 5, WOOD); }
            fire(g, 52, 70, 2, i + 1);
            for (let k = 0; k < 9; k++) { const a = Math.PI * (0.02 + (k / 8) * 0.96); shape(g, ring(52 + Math.cos(a) * 36, 74 + Math.sin(a) * 10, 7, 5.5, 9, 0.1), STONE, 2.1, 1, 0); }
        })),
        stick: lots(2, (i) => add(34, 52, 17, 44, (g) => { pen(g, [[17, 46], [17, 26]], 5); pen(g, [[17, 45], [17, 26]], 2.4, WOOD); fire(g, 17, 26, 0.75, i + 1); })),
        block: add(76, 66, 38, 56, (g) => { shape(g, [[4, 58], [3, 18], [14, 5], [40, 8], [62, 3], [73, 20], [72, 59]], ICE, 3.2, 1, 0); pen(g, [[14, 5], [22, 26], [18, 57]], 1.7); pen(g, [[62, 3], [52, 24], [58, 57]], 1.7); pen(g, [[22, 26], [52, 24]], 1.5); for (const [x, y] of [[34, 14], [42, 40], [64, 32]]) pen(g, [[x, y], [x - 5, y + 10]], 3.4, "#fffdf6"); }),
        slab: add(34, 98, 17, 64, (g) => { shape(g, [[5, 6], [27, 3], [31, 40], [28, 94], [4, 95], [3, 44]], ICE, 3, 1, 0); pen(g, [[27, 3], [16, 34], [20, 94]], 1.6); for (const y of [20, 60]) pen(g, [[10, y], [7, y + 14]], 3.2, "#fffdf6"); }),
        /** A chest nobody's getting into without a fire. */
        lump: add(64, 60, 32, 50, (g) => { g.globalAlpha = 1; shape(g, [[16, 28], [20, 18], [44, 18], [48, 28], [48, 48], [16, 48]], "#b9783f", 2, 1, 0); pen(g, [[16, 29], [48, 29]], 1.8); g.globalAlpha = 0.5; const p: Pt[] = [[4, 52], [6, 24], [18, 8], [42, 6], [57, 22], [60, 52]]; blot(g, p, ICE); g.globalAlpha = 1; pen(g, p, 2.8, INK, true); pen(g, [[18, 8], [24, 22]], 1.5); pen(g, [[50, 26], [57, 22]], 1.5); pen(g, [[14, 22], [11, 34]], 3.4, "#fffdf6"); }),
        icicle: add(24, 60, 12, 54, (g) => { shape(g, [[4, 4], [20, 5], [16, 28], [12, 56], [8, 28]], ICE, 2.6, 1, 0); pen(g, [[9, 9], [11, 26]], 2.6, "#fffdf6"); }),
        flake: add(10, 10, 5, 5, (g) => { dot(g, 5, 5, 3.4, 3.4, "rgba(110,140,170,.75)"); dot(g, 5, 5, 2.3, 2.3, "#fff"); }),
        chip: lots(3, () => add(16, 14, 8, 7, (g) => shape(g, ring(8, 7, 5, 4, 5, 0.35), ICE, 1.6, 1, 0))),
        snowman: { calm: [true, false].map((n) => add(76, 92, 38, 76, (g) => snowman(g, "calm", n, 0))), awake: [true, false].map((n) => lots(2, (i) => add(76, 92, 38, 76, (g) => snowman(g, "awake", n, i)))), hurt: add(76, 92, 38, 76, (g) => snowman(g, "hurt", false, 0)), nose: add(24, 14, 12, 7, (g) => shape(g, [[3, 3], [21, 7], [3, 11]], "#e8883a", 1.9, 1, 0)) },
        moth: [true, false].map((u) => add(56, 48, 28, 24, (g) => moth(g, u))),
        shell: [false, true].map((c) => add(72, 60, 36, 52, (g) => shell(g, c))),
        bell: {
            body: [0, 1, 2, 3].map((i) => add(164, 140, 80, 112, (g) => bell(g, i, "calm"))), ring: add(164, 140, 80, 112, (g) => bell(g, 3, "ring")), open: add(164, 140, 80, 112, (g) => bell(g, 0, "open")), hurt: add(164, 140, 80, 112, (g) => bell(g, 0, "hurt")),
            clapper: add(32, 58, 16, 8, (g) => { pen(g, [[16, 4], [16, 38]], 6); pen(g, [[16, 4], [16, 38]], 2.6, BRONZE); shape(g, ring(16, 44, 12, 11, 14), BRONZE, 2.8, 1, 0); pen(g, [[10, 40], [13, 36]], 2.6, "#e6c48c"); }),
            link: add(16, 24, 8, 12, (g) => { pen(g, ring(8, 12, 4.4, 8, 12), 4.6, INK, true); pen(g, ring(8, 12, 4.4, 8, 12), 1.8, STONE, true); }),
        },
    };
}
export type SnowArt = ReturnType<typeof makeSnow>;

/** What stands about on the island. */
export function snowLook(s: Sheet, houses: House[]) {
    let seed = 2400;
    const add = (w: number, h: number, ox: number, oy: number, f: (g: Ctx) => void): Sprite => { steady(seed++); return s.add(w, h, ox, oy, f); };
    return {
        trees: Array.from({ length: 8 }, (_, i) => add(70, 88, 35, 81, (g) => pine(g, i))),
        rock: add(40, 34, 20, 28, (g) => { shape(g, [[4, 28], [8, 13], [18, 7], [31, 11], [36, 27], [20, 30]], STONE, 2.4); shape(g, [[6, 17], [9, 9], [18, 3], [30, 7], [35, 17], [27, 14], [18, 15], [11, 14]], SNOW, 1.9, 1, 0); }),
        bushes: Array.from({ length: 3 }, (_, i) => add(40, 32, 20, 26, (g) => { shape(g, ring(20, 18, 15, 9, 16, 0.12), ["#6b8f70", "#5d8a72", "#7d9a78"][i], 2.1, 1, 0); shape(g, drift(8, 33, 14, 8), SNOW, 1.7, 1, 0); for (let k = 0; k < 4; k++) dot(g, wobble(10, 30), wobble(17, 24), 2.1, 2.1, RED); })),
        houses: houses.map((b) => add(b.w * TILE + 40, 136, b.w * TILE / 2 + 16, 128, (g) => cabin(g, b))),
        gates: [false, true].map((open) => add(110, 120, 55, 115, (g) => iceGate(g, open))),
    };
}
/** Pim. Runs the harbour, as far as anyone can tell. */
export function penguin(g: Ctx, facing: Facing, breath: number) {
    const x = 56, y = 82 - breath * 0.6, side = facing === "side", up = facing === "up";
    for (const s of [-1, 1]) dot(g, x + s * 6 + (side ? 3 : 0), 81, 6, 2.8, "#e8883a");
    shape(g, ring(x, y - 20, 15, 20, 20), "#3f4660", 2.7, 1, 0);
    if (!up) shape(g, ring(x + (side ? 5 : 0), y - 17, side ? 9 : 11, 15, 16), "#fbf6e6", 1.8, 1, 0);
    for (const s of side ? [-0.2] : [-1, 1]) shape(g, [[x + s * 13, y - 30], [x + s * 20, y - 14 - breath * 2], [x + s * 13, y - 13]], "#3f4660", 2, 1, 0);
    shape(g, ring(x + (side ? 2 : 0), y - 43, 11, 10, 14), "#3f4660", 2.5, 1, 0);
    if (up) return;
    for (const s of side ? [1] : [-1, 1]) { dot(g, x + s * 4.4, y - 44, 3, 3.3, "#fff"); dot(g, x + s * 4.6, y - 43.6, 1.5, 1.9); }
    shape(g, side ? [[x + 10, y - 43], [x + 21, y - 40], [x + 10, y - 38]] : [[x - 4, y - 41], [x + 4, y - 41], [x, y - 34]], "#e8883a", 1.8, 1, 0);
    // A very small tie. It takes the job seriously.
    if (!side) shape(g, [[x - 2.4, y - 31], [x + 2.4, y - 31], [x + 3.4, y - 19], [x, y - 15], [x - 3.4, y - 19]], RED, 1.6, 1, 0);
}
