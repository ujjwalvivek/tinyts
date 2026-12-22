import { blot, dot, INK, pen, RED, ring, shape, steady, type Ctx, type Pt } from "./ink";
import type { Sheet, Sprite } from "./sheet";

// Things that float, and things that don't.

const LINE = "#4d8088";

export function makeSea(s: Sheet) {
    let seed = 1700;
    const add = (w: number, h: number, ox: number, oy: number, f: (g: Ctx) => void): Sprite => { steady(seed++); return s.add(w, h, ox, oy, f); };
    const lots = (n: number, f: (i: number) => Sprite) => Array.from({ length: n }, (_, i) => f(i));
    return {
        rocks: lots(3, (i) => add(52, 44, 26, 34, (g) => {
            const p: Pt[] = [[[6, 34], [10, 18], [18, 20], [25, 5], [34, 16], [43, 34]], [[5, 34], [14, 12], [24, 22], [36, 8], [46, 34]], [[8, 34], [16, 16], [27, 9], [38, 20], [45, 34]]][i] as Pt[];
            shape(g, p, "#b0a4aa", 2.6, 1, 0.6); pen(g, [p[2], [p[2][0] + 3, 28]], 1.4);
            pen(g, [[2, 37], [14, 35], [26, 38], [38, 35], [50, 37]], 1.8, LINE);
        })),
        mast: add(60, 104, 26, 92, (g) => {
            pen(g, [[26, 94], [28, 8]], 8); pen(g, [[26, 93], [28, 9]], 4.2, "#a36f45");
            pen(g, [[8, 32], [48, 28]], 5.4); pen(g, [[9, 32], [47, 28]], 2.4, "#a36f45");
            shape(g, [[14, 34], [44, 31], [42, 54], [35, 48], [28, 58], [21, 50], [16, 55]], "#efe2c2", 2.2, 1, 0);
            shape(g, [[28, 8], [48, 12], [30, 19]], RED, 2, 1, 0);
            shape(g, [[6, 94], [16, 80], [40, 82], [48, 94]], "#8a6240", 2.6, 1, 0); pen(g, [[0, 97], [16, 95], [30, 98], [44, 95], [58, 97]], 1.8, LINE);
        }),
        flag: add(30, 58, 8, 54, (g) => { pen(g, [[8, 56], [8, 4]], 3); shape(g, [[8, 5], [27, 10], [8, 19]], RED, 2.2, 1, 0); }),
        ripple: add(72, 26, 36, 13, (g) => { g.globalAlpha = 0.8; pen(g, ring(36, 13, 30, 9, 22), 1.7, LINE, true); }),
        bottle: add(30, 40, 15, 34, (g) => { shape(g, [[9, 34], [8, 18], [12, 12], [12, 5], [18, 5], [18, 12], [22, 18], [21, 34]], "#9cc7a0", 2.4, 1, 0); shape(g, [[11, 2], [19, 2], [18, 7], [12, 7]], "#b98a58", 1.8, 1, 0); shape(g, [[11, 19], [19, 18], [19, 29], [11, 30]], "#fbf3dc", 1.5, 1, 0); }),
        jelly: lots(2, (i) => add(56, 62, 28, 44, (g) => {
            for (let k = 0; k < 5; k++) { const x = 14 + k * 7; pen(g, [[x, 28], [x + (k % 2 ? 3 : -3), 38 + i * 5], [x + (k % 2 ? -2 : 2), 46 + i * 9]], 3.4, INK); pen(g, [[x, 28], [x + (k % 2 ? 3 : -3), 38 + i * 5], [x + (k % 2 ? -2 : 2), 45 + i * 9]], 1.5, "#e3a7bb"); }
            const w = i ? 17 : 21, h = i ? 26 : 21, d: Pt[] = [];
            for (let k = 0; k <= 12; k++) { const a = Math.PI + (k / 12) * Math.PI; d.push([28 + Math.cos(a) * w, 30 + Math.sin(a) * h]); }
            shape(g, [...d, [28 + w * 0.5, 33], [28, 29], [28 - w * 0.5, 33]], "#e3a7bb", 2.7, 1, 0);
            for (const s of [-1, 1]) dot(g, 28 + s * 6, 20, 2, 3);
            pen(g, [[25, 26], [28, 28], [31, 26]], 1.7); pen(g, [[16, 20], [20, 13]], 2.2, "#fff3f6");
        })),
        berg: add(96, 104, 48, 88, (g) => {
            shape(g, [[6, 88], [14, 56], [26, 48], [38, 12], [52, 6], [60, 34], [72, 40], [80, 62], [91, 88]], "#dcebee", 3, 1, 0.8);
            pen(g, [[52, 6], [48, 38], [56, 60], [52, 86]], 1.8); pen(g, [[26, 48], [34, 62], [30, 86]], 1.5); pen(g, [[72, 40], [70, 64], [76, 86]], 1.5);
            for (const [x, y] of [[62, 52], [40, 40], [80, 74]]) pen(g, [[x, y], [x - 4, y + 12]], 2.6, "#a9cbd6");
            pen(g, [[2, 92], [20, 89], [40, 94], [62, 90], [94, 93]], 2, LINE);
        }),
        floes: lots(3, (i) => add(72, 62, 36, 32, (g) => {
            const p = [[[5, 30], [16, 9], [40, 5], [64, 14], [67, 38], [48, 54], [18, 51]], [[8, 18], [32, 6], [60, 11], [68, 30], [56, 52], [28, 56], [6, 42]], [[6, 26], [22, 7], [50, 8], [66, 24], [62, 46], [36, 56], [12, 48]]][i] as Pt[];
            shape(g, p.map(([x, y]): Pt => [x, y + 4]), "#9dc0cc", 2.4, 1, 0); shape(g, p, "#eef5f5", 2.6, 1, 0);
            pen(g, [[24, 24], [36, 28], [40, 38]], 1.3); pen(g, [[48, 18], [54, 24]], 1.2);
        })),
        fog: add(170, 96, 85, 48, (g) => {
            const p: Pt[] = [];
            for (let l = 0; l < 9; l++) for (let k = 0; k < 5; k++) { const a = ((l + k / 5) / 9) * Math.PI * 2, r = 1 + 0.16 * Math.sin((k / 5) * Math.PI); p.push([85 + Math.cos(a) * 66 * r, 48 + Math.sin(a) * 34 * r]); }
            g.globalAlpha = 0.93; blot(g, p, "#ece8dc"); g.globalAlpha = 0.5; pen(g, p, 1.6, "#a9a6a6", true); g.globalAlpha = 0.4; pen(g, [[50, 46], [62, 38], [76, 44]], 1.6, "#a9a6a6"); pen(g, [[92, 58], [106, 51], [118, 58]], 1.6, "#a9a6a6");
        }),
    };
}
export type SeaArt = ReturnType<typeof makeSea>;
