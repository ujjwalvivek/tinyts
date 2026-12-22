import { blot, dot, hatch, INK, pen, RED, ring, shape, steady, wobble, type Ctx, type Pt } from "./ink";
import type { Facing } from "./people";
import type { Sheet, Sprite } from "./sheet";
import { TILE } from "../world/land";
import type { House } from "../world/town";

// The last island, the Works under it, and what lives at the bottom.

const WEED = "#5c8068", SLATE = "#6f8a8c", STONE = "#8d8a9c", WOOD = "#96806a", GOLD = "#f3bf4a", BRONZE = "#a98a5a", WATER = "#7ab2ba", FOAM = "#eef5ee", DEEP = "#4a6276", SKIN = "#5f7f8c";

const weed = (g: Ctx, x: number, y: number, l: number, w = 2) => { pen(g, [[x, y], [x + wobble(-3, 3), y + l * 0.5], [x + wobble(-4, 4), y + l]], w + 1.6); pen(g, [[x, y], [x + wobble(-2, 2), y + l * 0.5], [x + wobble(-3, 3), y + l - 1]], w, WEED); };
const barnacles = (g: Ctx, spots: number[][]) => { for (const [x, y] of spots) { dot(g, x, y, 3.4, 2.8); dot(g, x, y, 2.3, 1.8, "#e4dccb"); dot(g, x, y, 0.9, 0.7); } };

/** Trees that grew up standing in the sea, on their own knees. */
function mangrove(g: Ctx, i: number) {
    const c = 35;
    if (i % 4 === 3) {
        // This one used to be a mast.
        pen(g, [[c - 2, 82], [c + 3, 20]], 8); pen(g, [[c - 2, 81], [c + 3, 21]], 4.4, WOOD);
        pen(g, [[c - 15, 38], [c + 18, 33]], 5); pen(g, [[c - 14, 38], [c + 17, 33]], 2.2, WOOD);
        for (const x of [-11, -3, 7, 14]) weed(g, c + x, 37 - x * 0.15, wobble(10, 22));
        return;
    }
    for (const [a, b] of [[-17, 82], [-8, 84], [9, 84], [18, 81]]) { pen(g, [[c, 52], [c + a * 0.7, 62], [c + a, b]], 5); pen(g, [[c, 52], [c + a * 0.7, 62], [c + a, b - 1]], 2.2, WOOD); }
    pen(g, [[c, 60], [c - 2, 34]], 7.4); pen(g, [[c, 60], [c - 2, 34]], 3.8, WOOD);
    const crown: Pt[] = [];
    for (let l = 0; l < 8; l++) for (let k = 0; k < 4; k++) { const a = ((l + k / 4) / 8) * Math.PI * 2, r = 1 + 0.2 * Math.sin((k / 4) * Math.PI); crown.push([c - 1 + Math.cos(a) * 27 * r, 27 + Math.sin(a) * 15 * r]); }
    shape(g, crown, [WEED, "#6f9484", "#4f7468"][i % 3], 2.4, 1, 0);
    for (let n = 0; n < 6; n++) { const x = c + wobble(-19, 17), y = 27 + wobble(-8, 7); pen(g, [[x - 4, y], [x, y + 3], [x + 4, y]], 1.3); }
    for (const x of [-20, -9, 8, 19]) weed(g, c + x, 37, wobble(6, 15), 1.6);
}

/** A house that has met the sea before, and got its legs wet once too often. */
function stilts(g: Ctx, b: House) {
    const w = b.w * TILE, x0 = 16, x1 = 16 + w, eave = 66, deck = 110, floor = 130, c = (x0 + x1) / 2;
    for (let x = x0 + 8; x <= x1 - 6; x += (w - 14) / 3) { pen(g, [[x, deck], [x + wobble(-1, 1), floor + 2]], 6); pen(g, [[x, deck], [x, floor + 1]], 2.6, WOOD); }
    pen(g, [[x0 + 8, deck + 4], [x1 - 40, floor - 2]], 2);
    shape(g, [[x0 + 7, eave], [x1 - 7, eave - 1], [x1 - 7, deck], [x0 + 7, deck]], ["#c9b89c", "#b9a894", "#a99a8c"][b.roof], 2.8, 1);
    for (let y = eave + 9; y < deck; y += 9) pen(g, [[x0 + 8, y], [x1 - 8, y + wobble(-1, 1)]], 1.2);
    // The tide mark, with the year scratched next to it.
    pen(g, [[x0 + 8, deck - 10], [x1 - 8, deck - 11]], 3, "rgba(92,128,104,.8)");
    shape(g, [[x0 + 20, 26], [x1 - 22, 22], [x1 + 6, eave + 4], [x0 - 6, eave + 6]], SLATE, 3, 1);
    for (let r = 1; r < 5; r++) { const k = r / 5, y = 25 + (eave - 20) * k; for (let x = x0 + 22 - 26 * k + (r & 1) * 6; x < x1 - 24 + 26 * k; x += 13) if (wobble(0, 1) < 0.75) pen(g, [[x, y], [x + 9, y - 0.5]], 1.4); }
    for (const x of [x0 + 2, x0 + 30, x1 - 34, x1 - 4]) weed(g, x, eave + 4, wobble(7, 16), 2);
    pen(g, [[x1 - 34, 24], [x1 - 34, 8], [x1 - 27, 8]], 6); pen(g, [[x1 - 34, 24], [x1 - 34, 8], [x1 - 28, 8]], 2.6, STONE);
    shape(g, [[x0 - 1, deck], [x1 + 2, deck - 1], [x1 + 2, deck + 6], [x0 - 1, deck + 7]], WOOD, 2.4, 1, 0);
    shape(g, [[c - 11, deck], [c - 11, eave + 12], [c + 11, eave + 12], [c + 11, deck]], "#5f6f7c", 2.4, 1, 0); dot(g, c, eave + 22, 4.6); dot(g, c, eave + 22, 3, 3, GOLD); dot(g, c + 7, deck - 16, 1.8, 1.8, GOLD);
    for (const x of [x0 + 24, x1 - 24]) { dot(g, x, eave + 21, 10.5, 10.5); dot(g, x, eave + 21, 8, 8, GOLD); pen(g, [[x - 8, eave + 21], [x + 8, eave + 21]], 1.5); pen(g, [[x, eave + 13], [x, eave + 29]], 1.5); }
    // A ladder, for the usual way in, and a ring for the other one.
    pen(g, [[c - 6, deck + 5], [c - 8, floor + 3]], 2.6); pen(g, [[c + 6, deck + 5], [c + 8, floor + 3]], 2.6); for (const y of [deck + 11, deck + 18]) pen(g, [[c - 7, y], [c + 7, y]], 2);
    if (b.roof === 1) { pen(g, ring(x1 - 8, deck - 17, 7, 7, 14), 6.4, INK, true); pen(g, ring(x1 - 8, deck - 17, 7, 7, 14), 3.4, RED, true); }
}
function hatchGate(g: Ctx, open: boolean) {
    shape(g, [[4, 116], [6, 44], [20, 18], [55, 6], [90, 18], [104, 44], [106, 116]], STONE, 3.2, 1);
    for (const [x, y, l] of [[10, 60, 14], [10, 84, 13], [88, 66, 14], [86, 92, 14], [24, 26, 12], [74, 24, 12]]) pen(g, [[x, y], [x + l, y + 1]], 1.6);
    dot(g, 55, 74, 37, 40); dot(g, 55, 74, 33.5, 36.5, BRONZE);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; dot(g, 55 + Math.cos(a) * 30, 74 + Math.sin(a) * 33, 2.2); }
    if (open) { dot(g, 55, 75, 27, 30); for (let i = 0; i < 5; i++) pen(g, [[37 + i * 2, 100 - i * 8], [73 - i * 2, 100 - i * 8]], 1.6, "#8fb3b6"); }
    else {
        dot(g, 55, 74, 26, 29); dot(g, 55, 74, 23.5, 26.5, "#7d9a98");
        for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; pen(g, [[55, 74], [55 + Math.cos(a) * 18, 74 + Math.sin(a) * 20]], 4); pen(g, [[55, 74], [55 + Math.cos(a) * 17, 74 + Math.sin(a) * 19]], 1.8, RED); }
        pen(g, ring(55, 74, 18, 20, 22), 5.4, INK, true); pen(g, ring(55, 74, 18, 20, 22), 2.6, RED, true);
        pen(g, [[44, 104], [43, 113]], 2, "#4d8088"); pen(g, [[66, 104], [68, 115]], 2, "#4d8088");
    }
    for (const x of [8, 22, 88, 100]) weed(g, x, 40 - Math.abs(55 - x) * 0.1, wobble(14, 30), 2.4);
    barnacles(g, [[14, 108], [22, 111], [96, 106], [89, 112]]);
}

/** A bell the size of a door, left standing in the channel. */
function bell(g: Ctx, how: "fallen" | "weed" | "crust" | "free") {
    const x = 48, y = 66;
    const cup = (): void => {
        shape(g, [[x - 24, y], [x - 19, y - 9], [x - 17, y - 27], [x - 8, y - 38], [x + 8, y - 38], [x + 17, y - 27], [x + 19, y - 9], [x + 24, y]], BRONZE, 3, 1, 0.6);
        pen(g, [[x - 18, y - 14], [x + 18, y - 14]], 2); pen(g, [[x - 20, y - 7], [x + 20, y - 7]], 1.7); pen(g, [[x - 10, y - 32], [x - 12, y - 19]], 3, "#dcc08c"); hatch(g, x + 7, y - 33, 9, 16, 3, 1.3);
        dot(g, x, y + 3, 5, 5); dot(g, x, y + 3, 3, 3, BRONZE);
    };
    if (how === "fallen") {
        g.save(); g.translate(x + 14, y - 14); g.rotate(1.25); g.translate(-x - 2, -y + 12); cup(); g.restore();
        pen(g, [[10, y + 7], [40, y + 9], [84, y + 6]], 2.4); for (const a of [14, 78]) weed(g, a, y - 1, 9);
        pen(g, ring(20, y - 14, 5, 5, 10), 3, INK, true);
        return;
    }
    for (const s of [-1, 1]) { pen(g, [[x + s * 31, y + 12], [x + s * 27, y - 52]], 7.4); pen(g, [[x + s * 31, y + 11], [x + s * 27, y - 51]], 3.8, WOOD); }
    pen(g, [[x - 34, y - 48], [x + 34, y - 50]], 8); pen(g, [[x - 33, y - 48], [x + 33, y - 50]], 4.4, WOOD);
    pen(g, [[x, y - 47], [x, y - 37]], 4);
    cup();
    if (how === "weed") for (let i = 0; i < 13; i++) { const a = x - 25 + i * 4.2; weed(g, a, y - 40 + Math.abs(x - a) * 0.5 + wobble(-4, 4), wobble(28, 42), 3.4); }
    if (how === "crust") { for (let i = 0; i < 4; i++) shape(g, ring(x + [-14, 3, 15, -3][i], y - [10, 4, 20, 27][i], 9, 7, 9, 0.18), "#d6cdbd", 2, 1, 0); barnacles(g, [[x - 17, y - 11], [x - 11, y - 8], [x + 2, y - 5], [x + 8, y - 2], [x + 15, y - 21], [x - 3, y - 28], [x + 19, y - 17]]); }
}
function wheel(g: Ctx, turn: number) {
    const x = 32, y = 30;
    shape(g, [[22, 66], [26, 36], [38, 36], [42, 66]], STONE, 2.8, 1, 0.5);
    for (let i = 0; i < 5; i++) { const a = turn + (i / 5) * 6.283; pen(g, [[x, y], [x + Math.cos(a) * 21, y + Math.sin(a) * 19]], 5); pen(g, [[x, y], [x + Math.cos(a) * 20, y + Math.sin(a) * 18]], 2.2, RED); dot(g, x + Math.cos(a) * 25, y + Math.sin(a) * 23, 3.4); }
    pen(g, ring(x, y, 20, 18, 22), 6.6, INK, true); pen(g, ring(x, y, 20, 18, 22), 3.4, RED, true);
    dot(g, x, y, 5); dot(g, x, y, 3, 3, GOLD);
}
/** Shut tight, or about to say something. */
function barnacle(g: Ctx, open: boolean) {
    const x = 32, y = 50;
    shape(g, ring(x, y - 1, 25, 9, 18, 0.05), "#8f8d96", 2.4, 1, 0);
    shape(g, [[x - 23, y], [x - 15, y - 24], [x - 9, y - 30], [x + 9, y - 30], [x + 15, y - 24], [x + 23, y]], "#e4dccb", 3, 1, 0.6);
    for (const [a, b] of [[-14, -7], [-4, -3], [6, 4], [15, 9]]) pen(g, [[x + a, y - 2], [x + b, y - 27]], 1.7);
    dot(g, x, y - 30, 10, 5);
    if (open) { dot(g, x, y - 30, 7, 3.4, "#a4574f"); for (let i = -2; i < 3; i++) { pen(g, [[x + i * 2.4, y - 31], [x + i * 5, y - 41], [x + i * 8, y - 45]], 2.6); pen(g, [[x + i * 2.4, y - 31], [x + i * 5, y - 41]], 1, "#d98a7a"); } }
    else { shape(g, [[x - 8, y - 30], [x, y - 35], [x, y - 28]], "#cfc4b0", 1.8, 1, 0); shape(g, [[x + 8, y - 30], [x, y - 35], [x, y - 28]], "#cfc4b0", 1.8, 1, 0); }
    for (const s of [-1, 1]) { dot(g, x + s * 7, y - 14, open ? 3.4 : 2.2, open ? 3.6 : 1.2); if (open) dot(g, x + s * 7, y - 15, 1.2, 1.2, "#fff"); }
    pen(g, [[x - 4, y - 7], [x + 4, y - 7]], 1.8);
}
/** A flatfish. Not evil, just very direct. */
function flounder(g: Ctx, how: "leap" | "flop" | "flap" | "hurt") {
    const x = 34, y = 30, up = how === "flap" ? -7 : how === "flop" ? 3 : 0;
    shape(g, [[x - 22, y], [x - 33, y - 9 + up], [x - 30, y], [x - 33, y + 9 - up]], "#a88f6c", 2.3, 1, 0);
    shape(g, [[x - 14, y - 6], [x - 2, y - 17 + up * 0.4], [x + 12, y - 12]], "#a88f6c", 2, 1, 0); shape(g, [[x - 12, y + 6], [x, y + 15 - up * 0.4], [x + 12, y + 9]], "#a88f6c", 2, 1, 0);
    shape(g, ring(x, y + up * 0.2, 23, 12, 20, 0.02), "#c2a87e", 2.8, 1, 0.5);
    for (const [a, b] of [[-10, -3], [-3, 5], [3, -5], [-14, 3]]) dot(g, x + a, y + b, 1.9, 1.5, "#8a7050");
    // Both eyes on the one side. It's a look.
    for (const [a, b] of [[10, -7], [16, -3]]) { dot(g, x + a, y + b, 4.4); dot(g, x + a, y + b, 3, 3, "#fff6e0"); if (how === "hurt") pen(g, [[x + a - 2, y + b - 2], [x + a + 2, y + b + 2]], 1.6); else dot(g, x + a + 0.8, y + b, 1.5); }
    pen(g, how === "leap" ? [[x + 13, y + 5], [x + 20, y + 3], [x + 14, y + 8]] : [[x + 14, y + 5], [x + 20, y + 4]], 2);
}

/** Old Low, from the shoulders up. There's a lot more of it further down. */
function low(g: Ctx, how: "lurk" | "rear" | "snap" | "dazed" | "content") {
    const x = 170, y = 150, rear = how === "rear" ? -16 : how === "dazed" ? 12 : 0, flat = how === "dazed" ? 0.86 : 1;
    const top = y + rear;
    // Flippers over the edge of the pool.
    for (const s of [-1, 1]) { const p: Pt[] = [[x + s * 96, top + 22], [x + s * 132, top + 34], [x + s * 156, top + 62], [x + s * 138, top + 70], [x + s * 106, top + 58]]; if (how !== "snap") { shape(g, p, DEEP, 3.4, 1, 0); for (const k of [0, 1]) pen(g, [[x + s * (128 + k * 12), top + 44 + k * 8], [x + s * (140 + k * 9), top + 66]], 1.7); } }
    const body: Pt[] = [];
    for (let i = 0; i <= 24; i++) { const a = Math.PI + (i / 24) * Math.PI; body.push([x + Math.cos(a) * 122, top + 58 + Math.sin(a) * 136 * flat]); }
    shape(g, [...body, [x + 116, top + 74], [x + 60, top + 86], [x, top + 90], [x - 60, top + 86], [x - 116, top + 74]], SKIN, 4.4, 1, 1);
    // Lighter underneath, like most of us.
    shape(g, [[x - 96, top + 30], [x - 60, top + 44], [x, top + 48], [x + 60, top + 44], [x + 96, top + 30], [x + 106, top + 66], [x + 56, top + 82], [x, top + 86], [x - 56, top + 82], [x - 106, top + 66]], "#a9c0b8", 2, 1, 0);
    for (const s of [-1, 1]) for (const k of [0, 1, 2]) pen(g, [[x + s * (36 + k * 20), top + 56 - k * 3], [x + s * (34 + k * 19), top + 76 - k * 3]], 1.6);
    barnacles(g, [[x - 74, top - 34], [x - 64, top - 42], [x - 82, top - 22], [x + 70, top - 40], [x + 80, top - 28]]);
    for (const [a, b, r] of [[-30, -56, 5], [18, -62, 7], [44, -48, 4], [-52, -40, 4], [-8, -46, 3]]) { if (how === "dazed" && b < -46) continue; g.globalAlpha = 0.4; dot(g, x + a, top + b, r * 1.4, r, DEEP); g.globalAlpha = 1; }
    hatch(g, x + 74, top - 18, 30, 40, 6, 1.6);
    // Eyes, wide apart and rather sad.
    for (const s of [-1, 1]) {
        const ex = x + s * 58, ey = top - 4;
        if (how === "dazed") { for (const r of [15, 9, 4]) pen(g, ring(ex, ey, r, r, 14), 2.4, INK, true); continue; }
        dot(g, ex, ey, 21, how === "content" ? 15 : 21); dot(g, ex, ey, 17.6, how === "content" ? 11.6 : 17.6, "#f7f0d6");
        const glad = how === "content" ? 2 : 0, px = how === "snap" ? s * -5 : 0;
        dot(g, ex + px, ey + 3 - glad, how === "rear" ? 6 : 10, how === "rear" ? 8 : 10.5); dot(g, ex + px - 3, ey - 1, 3.2, 3.2, "#fff"); dot(g, ex + px + 3, ey + 7, 1.6, 1.6, "#fff");
        shape(g, how === "snap" || how === "rear" ? [[ex - 23, ey - (s < 0 ? 20 : 11)], [ex + 23, ey - (s < 0 ? 11 : 20)], [ex + 22, ey - (s < 0 ? 3 : 14)], [ex - 22, ey - (s < 0 ? 14 : 3)]] : [[ex - 23, ey - (s < 0 ? 9 : 17)], [ex, ey - 22], [ex + 23, ey - (s < 0 ? 17 : 9)], [ex + 20, ey - 8], [ex - 20, ey - 8]], SKIN, 2.6, 1, 0);
    }
    if (how === "snap" || how === "rear" || how === "dazed") {
        const h = how === "dazed" ? 20 : 30;
        const m: Pt[] = [[x - 74, top + 30], [x - 40, top + 22], [x, top + 20], [x + 40, top + 22], [x + 74, top + 30], [x + 56, top + 32 + h], [x, top + 38 + h], [x - 56, top + 32 + h]];
        shape(g, m, "#5a3444", 3.6, 1, 0); dot(g, x, top + 28 + h, 34, 8, "#c9707a");
        for (let i = -4; i < 5; i++) { if (i === 1) continue; const tx = x + i * 14.5; blot(g, [[tx - 6, top + 22 + Math.abs(i) * 1.6], [tx + 6, top + 22 + Math.abs(i) * 1.6], [tx, top + 36]]); blot(g, [[tx - 4, top + 22 + Math.abs(i) * 1.6], [tx + 4, top + 22 + Math.abs(i) * 1.6], [tx, top + 32]], "#fbf3dc"); }
    } else pen(g, how === "content" ? [[x - 56, top + 30], [x - 28, top + 42], [x, top + 45], [x + 28, top + 42], [x + 56, top + 30]] : [[x - 62, top + 40], [x - 30, top + 32], [x, top + 30], [x + 30, top + 32], [x + 62, top + 40]], 4);
    // Where the water starts.
    if (how !== "dazed") for (const [a, b] of [[-128, 74], [-60, 88], [20, 90], [92, 80]]) pen(g, [[x + a, y + b], [x + a + 16, y + b - 3], [x + a + 34, y + b]], 2.6, FOAM);
}

export function makeDrowned(s: Sheet) {
    let seed = 3100;
    const add = (w: number, h: number, ox: number, oy: number, f: (g: Ctx) => void): Sprite => { steady(seed++); return s.add(w, h, ox, oy, f); };
    const lots = (n: number, f: (i: number) => Sprite) => Array.from({ length: n }, (_, i) => f(i));
    return {
        bells: { fallen: add(96, 86, 48, 74, (g) => bell(g, "fallen")), weed: add(96, 86, 48, 74, (g) => bell(g, "weed")), crust: add(96, 86, 48, 74, (g) => bell(g, "crust")), free: add(96, 86, 48, 74, (g) => bell(g, "free")) },
        /** Where the Keeper sits. It has been moved eleven times. */
        chair: add(56, 92, 28, 84, (g) => {
            for (const [a, b] of [[10, 84], [46, 84], [16, 78], [40, 78]]) { pen(g, [[a + (28 - a) * 0.2, 46], [a, b]], 5); pen(g, [[a + (28 - a) * 0.2, 46], [a, b - 1]], 2.2, WOOD); }
            pen(g, [[12, 64], [44, 64]], 3); shape(g, [[10, 42], [46, 42], [44, 50], [12, 50]], WOOD, 2.6, 1, 0);
            shape(g, [[12, 42], [14, 12], [42, 12], [44, 42]], "#e8dcc0", 2.6, 1, 0); for (const x of [21, 28, 35]) pen(g, [[x, 13], [x, 41]], 3, RED);
            shape(g, [[2, 14], [28, 0], [54, 14], [28, 18]], RED, 2.6, 1, 0);
        }),
        wheel: lots(3, (i) => add(64, 74, 32, 62, (g) => wheel(g, i * 0.42))),
        icon: add(34, 34, 17, 17, (g) => { for (let i = 0; i < 5; i++) { const a = i * 1.257; pen(g, [[17, 17], [17 + Math.cos(a) * 14, 17 + Math.sin(a) * 14]], 2.6); } pen(g, ring(17, 17, 10, 10, 16), 4.8, INK, true); pen(g, ring(17, 17, 10, 10, 16), 2.2, RED, true); }),
        barnacle: { shut: add(64, 62, 32, 52, (g) => barnacle(g, false)), open: add(64, 62, 32, 52, (g) => barnacle(g, true)) },
        flounder: { leap: add(66, 56, 34, 42, (g) => flounder(g, "leap")), flop: [add(66, 56, 34, 42, (g) => flounder(g, "flop")), add(66, 56, 34, 42, (g) => flounder(g, "flap"))], hurt: add(66, 56, 34, 42, (g) => flounder(g, "hurt")), fin: lots(2, (i) => add(40, 26, 20, 18, (g) => { shape(g, [[8, 18], [16 + i, 5], [26, 3 + i], [30, 18]], "#a88f6c", 2.4, 1, 0); pen(g, [[2, 20], [10, 18 - i], [20, 21], [30, 18 + i], [38, 20]], 2, "#4d8088"); })) },
        raft: lots(3, (i) => add(36, 36, 2, 2, (g) => { for (let k = 0; k < 4; k++) { const y = 3 + k * 8; shape(g, [[2 + wobble(0, 1.5), y], [33 - wobble(0, 1.5), y + wobble(-0.6, 0.6)], [33, y + 7], [2, y + 7]], ["#b08a62", "#a37d58", "#bd986e"][(k + i) % 3], 1.9, 1, 0); } for (const a of [8, 27]) pen(g, [[a, 2], [a, 34]], 1.7, "#e9d9b4"); })),
        foam: add(52, 40, 26, 30, (g) => { shape(g, [[0, 34], [6, 14], [18, 5], [32, 8], [46, 16], [52, 34]], WATER, 2.6, 1, 0); for (const [x, y, r] of [[8, 16, 6], [19, 8, 7], [32, 11, 6], [44, 18, 5]]) { dot(g, x, y, r + 1.6); dot(g, x, y, r, r, FOAM); } pen(g, [[10, 28], [22, 24], [36, 28]], 1.7, "#4d8088"); }),
        lure: { on: add(56, 56, 28, 28, (g) => { g.globalAlpha = 0.3; dot(g, 28, 28, 26, 26, GOLD); g.globalAlpha = 1; shape(g, ring(28, 28, 13, 14, 16), "#ffe9a8", 2.8, 1, 0); dot(g, 24, 23, 3.4, 4.2, "#fffdf0"); pen(g, [[18, 18], [28, 11], [38, 18]], 3.4); }), off: add(56, 56, 28, 28, (g) => { shape(g, ring(28, 28, 13, 14, 16), "#8a90a0", 2.8, 1, 0); dot(g, 24, 23, 3, 4, "#b9c0c6"); pen(g, [[18, 18], [28, 11], [38, 18]], 3.4); }) },
        low: Object.fromEntries((["lurk", "rear", "snap", "dazed", "content"] as const).map((m) => [m, add(340, 248, 170, 236, (g) => low(g, m))])) as Record<"lurk" | "rear" | "snap" | "dazed" | "content", Sprite>,
    };
}
export type DrownedArt = ReturnType<typeof makeDrowned>;

export function drownedLook(s: Sheet, houses: House[]) {
    let seed = 3400;
    const add = (w: number, h: number, ox: number, oy: number, f: (g: Ctx) => void): Sprite => { steady(seed++); return s.add(w, h, ox, oy, f); };
    return {
        trees: Array.from({ length: 8 }, (_, i) => add(70, 88, 35, 81, (g) => mangrove(g, i))),
        rock: add(40, 34, 20, 28, (g) => { shape(g, [[4, 28], [7, 14], [17, 6], [30, 9], [36, 27], [20, 30]], STONE, 2.4); shape(g, [[6, 16], [12, 8], [24, 6], [32, 13], [25, 16], [18, 13], [12, 18]], WEED, 1.8, 1, 0); barnacles(g, [[14, 23], [21, 25], [29, 22]]); }),
        bushes: Array.from({ length: 3 }, (_, i) => add(40, 34, 20, 28, (g) => { for (let k = 0; k < 9; k++) { const a = 7 + k * 3.3; pen(g, [[20 + (a - 20) * 0.5, 28], [a, 16 - (k % 3) * 3], [a + (a - 20) * 0.25, 7 + (k % 4) * 2]], 4.6); pen(g, [[20 + (a - 20) * 0.5, 28], [a, 16 - (k % 3) * 3], [a + (a - 20) * 0.25, 8 + (k % 4) * 2]], 2.4, [WEED, "#7d9a68", "#a8743f"][i]); } })),
        houses: houses.map((b) => add(b.w * TILE + 40, 138, b.w * TILE / 2 + 16, 130, (g) => stilts(g, b))),
        gates: [false, true].map((open) => add(110, 120, 55, 115, (g) => hatchGate(g, open))),
    };
}
/** Stands on one leg. Has opinions, keeps them. */
export function heron(g: Ctx, facing: Facing, breath: number) {
    const x = 56, y = 82, side = facing === "side", s = 1, b = breath * 1.2;
    pen(g, [[x, y - 26], [x + 1, y - 13], [x, y]], 2.8); pen(g, [[x - 5, y + 0.5], [x, y - 1], [x + 7, y]], 2.4); if (!breath) pen(g, [[x + 5, y - 26], [x + 9, y - 17], [x + 3, y - 16]], 2.4);
    shape(g, [[x - 21, y - 24], [x - 10, y - 41 - b], [x + 8, y - 42 - b], [x + 14, y - 32], [x + 5, y - 24]], "#9fb0bc", 2.6, 1, 0.5);
    for (const k of [0, 1, 2]) pen(g, [[x - 18 + k * 7, y - 27], [x - 8 + k * 6, y - 35 - b]], 1.5);
    pen(g, [[x + 10, y - 36], [x + 14, y - 48], [x + 6, y - 58], [x + 9, y - 68 - b]], 7.6); pen(g, [[x + 10, y - 36], [x + 14, y - 48], [x + 6, y - 58], [x + 9, y - 68 - b]], 4.4, "#eef0ea");
    shape(g, ring(x + 10, y - 70 - b, 7, 6, 12), "#eef0ea", 2.2, 1, 0);
    pen(g, [[x + 6, y - 73 - b], [x - 4, y - 75 - b], [x - 12, y - 71 - b]], 2.8);
    if (facing !== "up") { shape(g, side ? [[x + 15, y - 72 - b], [x + 36, y - 68 - b], [x + 15, y - 67 - b]] : [[x + 13, y - 71 - b], [x + 29, y - 62 - b], [x + 13, y - 66 - b]], GOLD, 1.9, s, 0); dot(g, x + 12, y - 71 - b, 1.7, 2); }
}
