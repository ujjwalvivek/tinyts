import { Color, drawSprite, vec2 } from "@ujjwalvivek/tinyts/core";
import { canvas, RES, type Ctx } from "./ink";

const PAGE = 1024; // in screen units, so 2048 pixels
const GAP = 2;

/** One drawing on a shared page. Few pages means few texture switches. */
export interface Sprite {
    page: HTMLCanvasElement;
    sx: number;
    sy: number;
    w: number;
    h: number;
    /** The point that stands on the ground. */
    ox: number;
    oy: number;
}

/** Packs drawings onto pages, left to right in rows. */
export class Sheet {
    pages: HTMLCanvasElement[] = [];
    private g!: Ctx;
    private x = 0;
    private y = 0;
    private row = 0;

    add(w: number, h: number, ox: number, oy: number, draw: (g: Ctx) => void): Sprite {
        if (this.x + w + GAP > PAGE) {
            this.x = 0;
            this.y += this.row + GAP;
            this.row = 0;
        }
        if (!this.pages.length || this.y + h + GAP > PAGE) {
            this.pages.push(canvas(PAGE, PAGE, (g) => (this.g = g)));
            this.x = this.y = this.row = 0;
        }
        const g = this.g;
        g.save();
        g.translate(this.x, this.y);
        g.beginPath();
        g.rect(0, 0, w, h);
        g.clip();
        draw(g);
        g.restore();
        const s = { page: this.pages[this.pages.length - 1], sx: this.x * RES, sy: this.y * RES, w, h, ox, oy };
        this.x += Math.ceil(w) + GAP;
        this.row = Math.max(this.row, Math.ceil(h));
        return s;
    }
}

const pos = vec2();
const size = vec2();
const tint = new Color();
const opts = { sourceX: 0, sourceY: 0, sourceWidth: 0, sourceHeight: 0, flipX: false, angle: 0, color: undefined as Color | undefined };

export interface Put {
    alpha?: number;
    flip?: boolean;
    angle?: number;
    scale?: number;
    /** Red, green and blue multipliers. */
    rgb?: [number, number, number];
}

/** Draw a sprite with its standing point at x, y. */
export function put(s: Sprite, x: number, y: number, { alpha = 1, flip = false, angle = 0, scale = 1, rgb }: Put = {}) {
    if (alpha <= 0.01) return;
    pos.set(x - (flip ? s.w - s.ox : s.ox) * scale, y - s.oy * scale);
    size.set(s.w * scale, s.h * scale);
    opts.sourceX = s.sx;
    opts.sourceY = s.sy;
    opts.sourceWidth = s.w * RES;
    opts.sourceHeight = s.h * RES;
    opts.flipX = flip;
    opts.angle = angle;
    if (alpha < 1 || rgb) {
        [tint.r, tint.g, tint.b] = rgb ?? [1, 1, 1];
        tint.a = alpha;
        opts.color = tint;
    } else opts.color = undefined;
    drawSprite(s.page, pos, size, opts);
}
