import { Color, drawSprite, vec2 } from "@ujjwalvivek/tinyts/core";
import { canvas, pen, RES, steady, type Pt } from "./ink";

// A pen font, stored as strokes. Letters look the same on every device
// because no system font is involved. Units: x-height 10, capitals 15,
// tails to -6. Each stroke is a smooth line; ";" lifts the pen.
const STROKES: Record<string, string> = {
    a: "8,8 5,10 1,7 1,2 4,0 8,4;8,10 8,1.5 10,0", b: "1,16 1,0;1,6 4,10 8,8 8,2 4,0 1,2", c: "8,8 5,10 1,7 1,2 5,0 8,2",
    d: "8,8 5,10 1,7 1,2 4,0 8,4;8.4,16 8,1.5 10,0", e: "1,5 8,6 7,9.4 4,10 1,7 1,2 5,0 8,2", f: "7,15 4.6,16 3,13 3,0;0,9.4 6,9.8",
    g: "8,8 5,10 1,7 1,2 4,0 8,4;8,10 8,-3 4,-6 1,-4", h: "1,16 1,0;1,6 4.6,10 8,8 8,0", i: "1.4,10 1.2,1.4 3,0;1.6,14 1.9,14.3",
    j: "3.4,10 3.2,-3 0,-6;3.6,14 3.9,14.3", k: "1,16 1,0;7,10 1.4,4.4;3,6 8,0", l: "1.6,16 1.2,1.8 3.2,0",
    m: "1,10 1,0;1,6 4,10 7,8 7,0;7,6 10,10 13,8 13,0", n: "1,10 1,0;1,6 4.6,10 8,8 8,0", o: "4.6,10 1,7 1,2.6 4.4,0 8,2.6 8,7 4.6,10 3.6,9.6",
    p: "1,10 1,-6;1,6 4,10 8,8 8,2 4,0 1,2", q: "8,8 5,10 1,7 1,2 4,0 8,4;8,10 8,-6 10,-5", r: "1,10 1,0;1,5.6 3,9 6.4,10",
    s: "7,8.4 4,10 1.2,8 4,5.2 7,2.8 4,0 1,1.6", t: "3.4,14 3,2 5,0 7,1.2;0.4,10 6.6,10.4", u: "1,10 1,2.4 4,0 8,4;8,10 8,1.5 10,0",
    v: "0,10 4,0;4,0 8,10", w: "0,10 3.2,0;3.2,0 6.4,9;6.4,9 9.4,0;9.4,0 12.6,10", x: "0.6,10 8,0;8,10 0.4,0", y: "0.6,10 4.4,1;8.6,10 4.4,1 0.6,-6",
    z: "0.6,10 7.4,10;7.4,10 0.4,0;0.4,0 8,0.2",
    A: "0,0 6,15;6,15 11.4,0;2.2,5 9.6,5", B: "1,15 1,0;1,15 7,15 8.6,11.6 6,8.2 1.4,8;1.4,8 7.4,8 9.8,4 7,0 1,0", C: "10,12.6 6.4,15 1.4,11 1.2,4.4 6,0 10.2,2.4",
    D: "1,15 1,0;1,15 7,14.6 11,8 7,0.4 1,0", E: "9,15 1,15;1,15 1,0;1,8 7.4,8;1,0 9.2,0", F: "9,15 1,15;1,15 1,0;1,8 7,8",
    G: "10,12.6 6.4,15 1.4,11 1.2,4.4 6,0 10,3;10,3 10,7;7,7 11.4,7", H: "1,15 1,0;10,15 10,0;1,7.8 10,7.8", I: "1.6,15 1.6,0", J: "7,15 7,3.4 4,0 0.6,2.4",
    K: "1,15 1,0;9.6,15 1.4,6.4;4,9 10.2,0", L: "1,15 1,0;1,0 8.6,0", M: "1,0 2,15;2,15 7,4;7,4 12,15;12,15 13,0", N: "1,0 1,15;1,15 10,0;10,0 10,15",
    O: "6.4,15 1.4,11 1.2,4.4 6,0 11,4.2 11.2,10.6 6.4,15 5.4,14.6", P: "1,15 1,0;1,15 7.4,14.8 9.4,11 7,7 1.4,6.8", Q: "6.4,15 1.4,11 1.2,4.4 6,0 11,4.2 11.2,10.6 6.4,15;7.4,4 12,-1.6",
    R: "1,15 1,0;1,15 7.4,14.8 9.2,11.2 7,7.6 1.4,7.4;5,7.4 10,0", S: "9.2,12.8 5.4,15 1.4,12 4.6,8.2 9.2,4 5.4,0 0.8,2.2", T: "0,15 11,15;5.6,15 5.4,0",
    U: "1,15 1,4.4 5.4,0 10,4.4 10,15", V: "0,15 5.4,0;5.4,0 11,15", W: "0,15 4,0;4,0 8,13;8,13 12,0;12,0 16,15", X: "0.6,15 10,0;10,15 0.4,0", Y: "0,15 5.4,7.4;11,15 5.4,7.4;5.4,7.4 5.2,0",
    Z: "0.8,15 10,15;10,15 0.6,0;0.6,0 10.4,0",
    0: "5,15 1.2,11 1.2,4 5,0 8.8,4 8.8,11 5,15 4.2,14.6", 1: "1,11.6 4.4,15;4.4,15 4.2,0", 2: "1,11.6 4.4,15 8.4,12 6.4,6.6 0.8,0;0.8,0 9,0.2", 3: "1,13 5,15 8.4,11.6 4,8.2;4,8.2 9,5 5.4,0 0.8,1.8",
    4: "6.8,15 0.6,4.8;0.6,4.8 9.6,4.8;7,9 6.8,0", 5: "8.4,15 2,15;2,15 1.4,8.4;1.4,8.4 6.4,9 8.8,4.6 5,0 0.8,1.8", 6: "7.6,14.4 3,11 1,5 4.6,0 8.8,3.6 5.4,8 1.6,5", 7: "0.6,15 9,15;9,15 3.6,0",
    8: "5,8 1.6,11.4 5,15 8.4,11.4 5,8 1,4 5,0 9,4 5,8", 9: "8.6,10 5,7 1.2,10.6 4.6,15 8.8,11.4 7.6,4 4,0",
    "%": "3,15 1,12.4 3,10 5,12.6 3,15;10,14.6 1.6,0.2;9,5 7,2.4 9,0 11,2.6 9,5",
    ".": "1.2,0.4 1.6,0.7", ",": "1.6,1 0.6,-3", "!": "1.6,15 1.4,4.6;1.4,0.3 1.7,0.6", "?": "0.8,12 4,15 7.4,11.6 3.8,7.6 3.6,4.6;3.6,0.3 3.9,0.6", "'": "1.4,16 1,12.6",
    '"': "1,16 0.8,12.6;4,16 3.8,12.6", "-": "0.6,5.6 5.4,5.8", ":": "1.2,1 1.5,1.3;1.4,8 1.7,8.3", "(": "4,17 1,9 1,4 4,-3", ")": "1,17 4,9 4,4 1,-3", "/": "0,-2 7,16", "+": "0.6,6 8,6;4.3,9.8 4.3,2.2",
};
const SLANT = 0.17;
const SPACE = 5.6;

/** Catmull-Rom through the points, so round letters come out round. */
function smooth(p: Pt[]): Pt[] {
    if (p.length < 3) return p;
    const out: Pt[] = [];
    for (let i = 0; i < p.length - 1; i++) {
        const [a, b, c, d] = [p[i - 1] ?? p[i], p[i], p[i + 1], p[i + 2] ?? p[i + 1]];
        for (let k = 0; k < 6; k++) {
            const t = k / 6;
            const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
            out.push([f(0), f(1)]);
        }
    }
    out.push(p[p.length - 1]);
    return out;
}

const pos = vec2();
const box = vec2();

/** One size and weight of the hand. White on a sheet, tinted as it's drawn. */
export class Hand {
    readonly line: number;
    private sheet: HTMLCanvasElement;
    private at = new Map<string, { sx: number; sy: number; w: number; next: number }>();
    private u: number;
    private cellH: number;

    /** size is the height of a capital letter in pixels. */
    constructor(size: number, weight: number) {
        const u = (this.u = size / 15);
        this.line = 27 * u;
        this.cellH = Math.ceil(28 * u + weight);
        const pad = Math.ceil(4 * u + weight);
        const cells: [string, Pt[][], number, number, number][] = [];
        let x = 0, y = 0;
        const wide = Math.max(420, size * 14);
        // Two versions of every letter, so doubles don't look stamped.
        for (let v = 0; v < 2; v++)
            for (const [ch, src] of Object.entries(STROKES)) {
                const lines = src.split(";").map((s) => s.split(" ").map((q) => q.split(",").map(Number) as Pt));
                const span = Math.max(...lines.flat().map((q) => q[0]));
                const w = Math.ceil((span + 5) * u + pad * 2);
                if (x + w > wide) { x = 0; y += this.cellH + 1; }
                cells.push([ch + v, lines, x, y, w]);
                this.at.set(ch + v, { sx: x, sy: y, w, next: (span + 2.7) * u });
                x += w + 1;
            }
        this.sheet = canvas(wide, y + this.cellH + 1, (g) => {
            cells.forEach(([, lines, cx, cy], i) => {
                steady(i);
                const map = ([px, py]: Pt): Pt => [cx + pad + (px + py * SLANT) * u, cy + (18.5 - py) * u + weight / 2];
                for (const l of lines) {
                    const s = smooth(l).map(map);
                    g.strokeStyle = "#fff";
                    for (let k = 1; k < s.length; k++) {
                        g.lineWidth = weight * (0.8 + 0.35 * Math.sin((k / s.length) * Math.PI));
                        g.beginPath();
                        g.moveTo(...s[k - 1]);
                        g.lineTo(...s[k]);
                        g.stroke();
                    }
                    if (weight > 3) pen(g, s, weight * 0.8, "#fff");
                }
            });
        });
        this.pad = pad;
    }
    private pad: number;

    private glyph(ch: string, i: number) {
        return this.at.get(ch + (i & 1)) ?? this.at.get("?0")!;
    }

    width(text: string): number {
        let w = 0;
        for (let i = 0; i < text.length; i++) w += text[i] === " " ? SPACE * this.u : this.glyph(text[i], i).next;
        return w;
    }

    /** Break text into lines no wider than max. */
    wrap(text: string, max: number): string[] {
        const lines: string[] = [];
        let line = "";
        for (const word of text.split(" ")) {
            const next = line ? line + " " + word : word;
            if (line && this.width(next) > max) { lines.push(line); line = word; }
            else line = next;
        }
        if (line) lines.push(line);
        return lines;
    }

    /** Draw one line; y is the top of its capitals. */
    draw(text: string, x: number, y: number, color: string | Color, align: "left" | "center" | "right" = "left", count = text.length) {
        if (align !== "left") x -= this.width(text) * (align === "center" ? 0.5 : 1);
        for (let i = 0; i < Math.min(count, text.length); i++) {
            if (text[i] === " ") { x += SPACE * this.u; continue; }
            const g = this.glyph(text[i], i);
            pos.set(x - this.pad, y - 3.5 * this.u);
            box.set(g.w, this.cellH);
            drawSprite(this.sheet, pos, box, { sourceX: g.sx * RES, sourceY: g.sy * RES, sourceWidth: g.w * RES, sourceHeight: this.cellH * RES, color });
            x += g.next;
        }
    }
}
