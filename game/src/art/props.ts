import { blot, CREAM, dot, hatch, INK, pen, RED, ring, shape, steady, wobble, type Ctx, type Pt } from "./ink";
import type { Sheet, Sprite } from "./sheet";
import { TILE } from "../world/land";
import { TOWNS, type House } from "../world/town";

// Everything that stands still on the island, and the paper the menus are on.

const LEAF = ["#7da35a", "#5f9160", "#94ad52", "#d3893f"];
const ROOF = ["#d2573f", "#5b87b0", "#d9a441"];
const LINE = "#4d8088"; // the blue pen, for water

function tree(g: Ctx, i: number) {
    const c = 34;
    if (i % 4 === 1) {
        const t: Pt[] = [[c, 6], [c + 12, 28], [c + 7, 28], [c + 18, 50], [c + 9, 50], [c + 22, 70], [c - 22, 70], [c - 9, 50], [c - 18, 50], [c - 7, 28], [c - 12, 28]];
        pen(g, [[c - 2, 70], [c - 2, 81]], 2.4);
        pen(g, [[c + 3, 70], [c + 3, 81]], 2.4);
        shape(g, t, LEAF[1]);
        hatch(g, c + 2, 44, 16, 20, 6);
        return;
    }
    pen(g, [[c - 4, 52], [c - 5, 80]], 2.6);
    pen(g, [[c + 5, 52], [c + 6, 80]], 2.6);
    pen(g, [[c - 9, 81], [c + 12, 80]], 1.8);
    const crown: Pt[] = [];
    for (let l = 0; l < 9; l++) for (let k = 0; k < 5; k++) {
        const a = ((l + k / 5) / 9) * Math.PI * 2;
        const r = 22 + 4.5 * Math.sin((k / 5) * Math.PI) + (i % 3);
        crown.push([c + Math.cos(a) * r * 1.08, 33 + Math.sin(a) * r]);
    }
    shape(g, crown, LEAF[i === 7 ? 3 : i % 3], 2.3);
    for (let n = 0; n < 8; n++) {
        const a = wobble(-0.5, 1.7), r = wobble(9, 20), x = c + Math.cos(a) * r, y = 33 + Math.sin(a) * r;
        pen(g, [[x - 4, y], [x, y + 3], [x + 4, y]], 1.3);
    }
}

function house(g: Ctx, b: House) {
    const w = b.w * TILE, x0 = 16, x1 = 16 + w, eave = 76, floor = 128, top = x1 - 26, c = (x0 + x1) / 2;
    shape(g, [[x0 + 6, eave], [x1 - 6, eave], [x1 - 6, floor], [x0 + 6, floor]], "#f7e8c6", 2.6, 1);
    hatch(g, x0 + 8, eave + 3, w - 18, 9, Math.round(w / 6));
    shape(g, [[top - 22, 8], [top - 6, 7], [top - 6, 40], [top - 22, 40]], "#c9b8a8", 2.3, 1);
    pen(g, [[top - 25, 9], [top - 3, 7]], 3);
    shape(g, [[x0 + 22, 28], [top + 4, 24], [x1 + 5, eave + 5], [x0 - 5, eave + 7]], ROOF[b.roof], 3);
    for (let r = 1; r < 5; r++) {
        const k = r / 5, y = 27 + (eave - 22) * k, l = x0 + 22 - 27 * k, e = top + 4 + (x1 + 1 - top) * k;
        for (let x = l + 6 + (r & 1) * 7; x < e - 8; x += 15) if (wobble(0, 1) < 0.82) pen(g, [[x, y - 3], [x + 5, y], [x + 11, y - 3]], 1.4);
    }
    hatch(g, top - 8, 32, 26, 34, 6);
    shape(g, [[c - 12, floor], [c - 12, eave + 20], [c, eave + 13], [c + 12, eave + 20], [c + 12, floor]], "#a36f45");
    dot(g, c + 6, floor - 14, 2);
    for (const x of [x0 + 22, x1 - 42]) {
        shape(g, [[x, eave + 16], [x + 20, eave + 16], [x + 20, eave + 36], [x, eave + 36]], "#f3bf4a", 2.1, 1);
        pen(g, [[x + 10, eave + 16], [x + 10, eave + 36]], 1.5);
        pen(g, [[x, eave + 26], [x + 20, eave + 26]], 1.5);
        pen(g, [[x - 3, eave + 39], [x + 23, eave + 39]], 2.4);
    }
    pen(g, [[x0, floor + 2], [x1 + 4, floor + 3]], 1.8);
    if (b.shop) {
        shape(g, [[x1 - 4, eave + 8], [x1 + 18, eave + 8], [x1 + 18, eave + 30], [x1 - 4, eave + 30]], "#fff4d8", 2, 1);
        shape(g, ring(x1 + 7, eave + 21, 5, 6, 9), ROOF[1], 1.6);
        pen(g, [[x1 + 7, eave + 11], [x1 + 7, eave + 15]], 3);
    }
}

function lighthouse(g: Ctx, lit: boolean) {
    const c = 60, floor = 200;
    const at = (y: number) => 17 + (y - 62) * 0.105;
    const side = (y: number): [Pt, Pt] => [[c - at(y), y], [c + at(y), y]];
    if (lit) { g.globalAlpha = 0.35; dot(g, c, 42, 40, 36, "#f3bf4a"); g.globalAlpha = 1; }
    const [a, b] = side(62), [d, e] = side(floor);
    shape(g, [a, b, e, d], "#fbf0d6", 3, 1);
    for (const y of [82, 122, 162]) {
        const [p, q] = side(y), [r, s] = side(y + 20);
        shape(g, [p, q, s, r], RED, 1.8, 0.9, 0);
    }
    hatch(g, c + 8, 70, at(70) - 8, 24, 3);
    hatch(g, c + 12, 128, at(128) - 12, 26, 4);
    hatch(g, c + 14, 172, at(172) - 13, 22, 4);
    shape(g, [[c - 24, 54], [c + 24, 54], [c + 21, 63], [c - 21, 63]], "#b9b0b4", 2.6, 1);
    shape(g, [[c - 13, 30], [c + 13, 30], [c + 13, 54], [c - 13, 54]], lit ? "#f3bf4a" : "#6d6a78", 2.4, 1, 0);
    pen(g, [[c - 4, 30], [c - 4, 54]], 1.6);
    pen(g, [[c + 5, 30], [c + 5, 54]], 1.6);
    shape(g, [[c - 17, 31], [c, 13], [c + 17, 31]], RED, 2.6);
    pen(g, [[c, 13], [c, 4]], 2.4);
    for (let i = -2; i < 3; i++) pen(g, [[c + i * 11, 46], [c + i * 11, 55]], 1.5);
    pen(g, [[c - 24, 46], [c + 24, 46]], 1.8);
    shape(g, [[c - 11, floor], [c - 11, floor - 24], [c, floor - 32], [c + 11, floor - 24], [c + 11, floor]], "#8a5f40", 2.4, 1);
    shape(g, [[c - 4, 108], [c + 4, 108], [c + 4, 118], [c - 4, 118]], INK, 1.5, 1, 0);
    pen(g, [[c - 40, floor + 2], [c + 42, floor + 1]], 2);
}

function gate(g: Ctx, open: boolean) {
    shape(g, [[8, 116], [8, 34], [24, 12], [55, 4], [86, 12], [102, 34], [102, 116]], "#c9bfae", 3.2, 1);
    const mouth: Pt[] = [[32, 116], [32, 52], [42, 38], [55, 33], [68, 38], [78, 52], [78, 116]];
    blot(g, mouth);
    pen(g, mouth, 3);
    for (const [x, y, l] of [[12, 52, 17], [12, 74, 14], [14, 96, 16], [82, 60, 16], [84, 84, 14], [80, 104, 18], [28, 22, 12], [70, 18, 12]]) pen(g, [[x, y], [x + l, y + 1]], 1.6);
    if (open) for (let i = 0; i < 5; i++) pen(g, [[38 + i, 110 - i * 9], [72 - i, 110 - i * 9]], 1.5, "#b7a98d");
    else {
        for (let i = 0; i < 5; i++) pen(g, [[37 + i * 9, 114], [37 + i * 9, i === 0 || i === 4 ? 52 : 40]], 3.2, "#a59a88");
        for (const y of [62, 92]) pen(g, [[34, y], [76, y]], 3.2, "#a59a88");
    }
    shape(g, [[55, 12], [61, 21], [55, 28], [49, 21]], open ? "#f3bf4a" : "#8b8494", 2, 1, 0);
    for (const x of [20, 90]) {
        pen(g, [[x, 46], [x, 58]], 3);
        shape(g, open ? [[x, 30], [x + 5, 40], [x, 46], [x - 5, 40]] : [[x - 3, 42], [x + 3, 42], [x + 2, 46], [x - 2, 46]], open ? "#e8743a" : "#6d6a78", 1.8, 1, 0);
    }
}

function lamp(g: Ctx, lit: boolean) {
    if (lit) { g.globalAlpha = 0.4; dot(g, 20, 19, 18, 18, "#f3bf4a"); g.globalAlpha = 1; }
    pen(g, [[20, 27], [20, 73]], 3);
    pen(g, [[14, 74], [26, 74]], 2.6);
    shape(g, [[14, 11], [26, 11], [24, 27], [16, 27]], lit ? "#f3bf4a" : "#8b8494", 2.2, 1, 0.5);
    pen(g, [[12, 10], [20, 5], [28, 10]], 2.2);
}

function boat(g: Ctx) {
    pen(g, [[60, 4], [61, 98]], 3.4);
    shape(g, [[65, 10], [92, 34], [104, 62], [104, 80], [65, 82]], "#fbf0d6", 2.5, 1);
    shape(g, [[65, 42], [97, 44], [101, 56], [65, 56]], RED, 1.5, 0.9, 0);
    shape(g, [[55, 24], [55, 82], [24, 82]], "#fbf0d6", 2.4, 1);
    hatch(g, 42, 66, 12, 14, 4);
    shape(g, [[6, 96], [122, 94], [108, 122], [26, 123]], "#a36f45", 3, 1);
    pen(g, [[12, 105], [116, 104]], 1.7);
    pen(g, [[2, 128], [30, 126], [60, 129], [92, 126], [124, 129]], 1.8, LINE);
}

function pier(g: Ctx, w: number) {
    for (let x = 14; x < w; x += 44) {
        pen(g, [[x, 42], [x, 68]], 3.4);
        pen(g, [[x + 7, 42], [x + 7, 64]], 2);
        pen(g, [[x - 7, 69], [x + 14, 69]], 1.2, LINE);
    }
    shape(g, [[2, 4], [w + 4, 4], [w + 4, 46], [2, 46]], "#cf9e66", 2.8, 0.9);
    for (let x = 14; x < w; x += 13) pen(g, [[x, 5], [x + wobble(-1, 1), 45]], 1.5);
    pen(g, [[3, 51], [w + 3, 51]], 1.8);
}

export function makeProps(s: Sheet) {
    let seed = 100;
    const add = (w: number, h: number, ox: number, oy: number, f: (g: Ctx) => void) => { steady(seed++); return s.add(w, h, ox, oy, f); };
    const lots = (n: number, make: (i: number) => Sprite) => Array.from({ length: n }, (_, i) => make(i));
    const pierW = (TOWNS[0].pier.x1 - TOWNS[0].pier.x0) * TILE;
    return {
        trees: lots(8, (i) => add(70, 88, 35, 81, (g) => tree(g, i))),
        bushes: lots(3, (i) => add(40, 30, 20, 24, (g) => {
            shape(g, ring(20, 16, 15, 10, 16, 0.12), LEAF[i], 2);
            for (let k = 0; k < 3; k++) pen(g, [[13 + k * 6, 18], [17 + k * 6, 21]], 1.3);
            if (i) for (let k = 0; k < 4; k++) dot(g, wobble(11, 29), wobble(11, 19), 1.9, 1.9, RED);
        })),
        rock: add(36, 28, 18, 23, (g) => {
            shape(g, [[5, 23], [8, 11], [17, 5], [27, 9], [32, 22], [18, 25]], "#b9b0b4", 2.2);
            pen(g, [[17, 6], [20, 14], [15, 20]], 1.3);
            hatch(g, 22, 13, 9, 9, 4);
        }),
        houses: TOWNS[0].houses.map((b) => add(b.w * TILE + 40, 136, b.w * TILE / 2 + 16, 128, (g) => house(g, b))),
        well: add(74, 84, 37, 74, (g) => {
            shape(g, [[12, 50], [62, 50], [58, 78], [16, 78]], "#b9b0b4", 2.5);
            shape(g, ring(37, 50, 25, 7), "#7ab2ba", 2.3);
            for (const [x, y] of [[20, 62], [36, 60], [50, 64], [28, 71], [44, 72]]) pen(g, [[x, y], [x + 9, y]], 1.4);
            pen(g, [[16, 50], [16, 22]], 3);
            pen(g, [[58, 50], [58, 22]], 3);
            shape(g, [[37, 4], [68, 26], [6, 26]], ROOF[0], 2.7);
            hatch(g, 42, 12, 18, 12, 4);
        }),
        gates: [false, true].map((open) => add(110, 120, 55, 115, (g) => gate(g, open))),
        lamps: [false, true].map((lit) => add(40, 78, 20, 73, (g) => lamp(g, lit))),
        lighthouses: [false, true].map((lit) => add(120, 206, 60, 200, (g) => lighthouse(g, lit))),
        sign: add(48, 44, 22, 41, (g) => {
            pen(g, [[22, 22], [22, 42]], 3);
            shape(g, [[4, 5], [36, 4], [44, 13], [36, 22], [4, 23]], "#d9a86c");
            pen(g, [[10, 11], [30, 11]], 1.5);
            pen(g, [[10, 16], [25, 16]], 1.5);
        }),
        chests: [false, true].map((open) => add(48, 46, 24, 40, (g) => {
            if (open) {
                shape(g, [[7, 18], [4, 5], [44, 5], [41, 18]], "#a36a38", 2.4, 1);
                blot(g, [[7, 17], [41, 17], [43, 24], [5, 24]]);
            } else shape(g, [[5, 20], [9, 10], [39, 10], [43, 20]], "#c98a4c", 2.6, 1);
            shape(g, [[5, 21], [43, 21], [43, 40], [5, 40]], "#b9783f", 2.6, 1);
            if (!open) shape(g, [[20, 17], [28, 17], [28, 27], [20, 27]], "#f3bf4a", 1.8, 1, 0);
        })),
        pier: add(pierW + 10, 76, 0, 0, (g) => pier(g, pierW)),
        boat: add(128, 134, 64, 118, boat),
        crops: ["#e8743a", RED, "#7da35a"].map((c) => add(24, 26, 12, 22, (g) => {
            for (const x of [7, 12, 18]) pen(g, [[12, 16], [x, 3 + Math.abs(x - 12) * 0.6]], 1.9, "#4f7a4a");
            shape(g, ring(12, 18, 5, 5, 9), c, 1.7, 1);
        })),
        fence: add(34, 28, 17, 25, (g) => {
            pen(g, [[0, 10], [33, 11]], 2);
            pen(g, [[0, 18], [33, 18]], 2);
            shape(g, [[13, 25], [13, 6], [17, 2], [21, 6], [21, 25]], "#d9a86c", 2, 1);
        }),
        waves: lots(3, (i) => add(26, 8, 13, 4, (g) => pen(g, [[2, 5], [7, 2 + i * 0.7], [13, 5], [18, 2.4], [24, 5]], 1.5, LINE))),
        dash: add(16, 8, 8, 4, (g) => pen(g, [[3, 4], [13, 4]], 3.6, RED)),
        more: add(16, 12, 8, 6, (g) => blot(g, [[2, 2], [14, 2.5], [8, 10.5]], RED)),
        shadow: add(40, 16, 20, 8, (g) => dot(g, 20, 8, 17, 5.5, "rgba(43,37,54,.2)")),
        splats: lots(3, () => add(50, 30, 25, 15, (g) => {
            blot(g, ring(25, 15, 13, 7, 16, 0.3), "rgba(110,160,130,.75)");
            for (let k = 0; k < 7; k++) { const a = wobble(0, 6.3), r = wobble(15, 22); dot(g, 25 + Math.cos(a) * r, 15 + Math.sin(a) * r * 0.55, wobble(1, 2.8), undefined, "rgba(110,160,130,.75)"); }
        })),
        scraps: lots(3, (i) => add(12, 10, 6, 5, (g) => blot(g, ring(6, 5, 3.6, 2.2, 7, 0.3), LEAF[i]))),
        oil: add(22, 28, 11, 24, (g) => {
            shape(g, [[11, 3], [16, 11], [18, 18], [14, 24], [8, 24], [4, 18], [6, 11]], "#f3bf4a", 2.2, 1, 0);
            pen(g, [[8, 17], [9.5, 20.5]], 1.8, "#fff8e0");
        }),
        heart: add(28, 26, 14, 20, (g) => heart(g, RED)),
        noHeart: add(28, 26, 14, 20, (g) => heart(g, "#e2d6ba")),
        mark: add(20, 34, 10, 32, (g) => {
            blot(g, [[6, 3], [14, 3], [12, 20], [8, 20]], RED);
            pen(g, [[6, 3], [14, 3], [12, 20], [8, 20]], 1.6, INK, true);
            dot(g, 10, 27, 4, 4, INK);
            dot(g, 10, 27, 2.6, 2.6, RED);
        }),
        smoke: add(22, 22, 11, 11, (g) => { g.globalAlpha = 0.5; pen(g, ring(11, 11, 7, 6, 11, 0.12), 1.5, INK, true); }),
    };
}
export type Props = ReturnType<typeof makeProps>;

function heart(g: Ctx, color: string) {
    shape(g, [[14, 23], [4, 12], [5, 5], [10, 3], [14, 8], [19, 3], [24, 5], [24, 12]], color, 2.4, 1, 0);
}

/** A sheet of paper with a ruled edge, for anything the player reads. */
export function paper(s: Sheet, w: number, h: number): Sprite {
    steady(w + h);
    return s.add(w, h, 0, 0, (g) => {
        const p: Pt[] = [[4, 4], [w - 5, 3], [w - 3, h - 5], [3, h - 4]];
        blot(g, p, CREAM);
        pen(g, p, 3, INK, true);
        pen(g, [[9, 9], [w - 10, 8], [w - 9, h - 10], [9, h - 9]], 1, INK, true);
    });
}

export function compass(s: Sheet): Sprite {
    steady(5);
    return s.add(120, 120, 60, 60, (g) => {
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 - Math.PI / 2, l = i % 2 ? 29 : 50;
            const p = (t: number, r: number): Pt => [60 + Math.cos(t) * r, 60 + Math.sin(t) * r];
            blot(g, [p(a, l), p(a + 0.4, 12), [60, 60]], i ? INK : RED);
            pen(g, [[60, 60], p(a, l), p(a - 0.4, 12)], 1.6);
        }
        pen(g, ring(60, 60, 37, 37, 30), 1.3, INK, true);
    });
}

