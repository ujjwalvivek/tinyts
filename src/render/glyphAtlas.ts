import type { TextOptions } from "./types.js";
import { defaultTextFont } from "./font.js";

/**
 * Text for the GPU renderers. Glyphs of one font are drawn once, white, into a
 * small canvas; the renderer draws each glyph as a tinted sprite from it, so
 * text layers with everything else instead of sitting on a separate canvas.
 */

/** Where one glyph sits in its atlas canvas, in canvas pixels. */
interface Glyph {
    sx: number;
    sy: number;
    sw: number;
    sh: number;
    /** Pen advance in logical pixels. */
    advance: number;
}

/** A canvas that renderers re-upload when `tinytsVersion` changes. */
export type VersionedCanvas = HTMLCanvasElement & { tinytsVersion?: number };

const PAD = 1;
const ATLAS_W = 512;
const MAX_ATLASES = 24;
const atlases = new Map<string, GlyphAtlas>();

class GlyphAtlas {
    readonly canvas: VersionedCanvas;
    private readonly ctx: CanvasRenderingContext2D;
    private readonly glyphs = new Map<string, Glyph>();
    private penX = 0;
    private penY = 0;
    /** Logical pixels above and below the baseline. */
    readonly ascent: number;
    readonly descent: number;
    private readonly cellH: number;

    constructor(
        private readonly font: string,
        private readonly scale: number,
    ) {
        this.canvas = document.createElement("canvas") as VersionedCanvas;
        this.ctx = this.canvas.getContext("2d")!;
        this.ctx.font = font;
        const m = this.ctx.measureText("Mg");
        const size = parseFloat(/(\d*\.?\d+)px/.exec(font)?.[1] ?? "16");
        this.ascent = m.fontBoundingBoxAscent ?? size * 0.8;
        this.descent = m.fontBoundingBoxDescent ?? size * 0.2;
        this.cellH = Math.ceil((this.ascent + this.descent + PAD * 2) * scale);
        // Room for printable ASCII up front; other characters are added as met.
        this.resize(ATLAS_W, this.cellH * 4);
        for (let c = 32; c < 127; c++) this.glyph(String.fromCharCode(c));
    }

    private resize(w: number, h: number): void {
        const old = this.canvas.width > 0 ? this.copyOf() : null;
        this.canvas.width = w;
        this.canvas.height = h;
        if (old) this.ctx.drawImage(old, 0, 0);
        this.canvas.tinytsVersion = (this.canvas.tinytsVersion ?? 0) + 1;
    }

    private copyOf(): HTMLCanvasElement {
        const c = document.createElement("canvas");
        c.width = this.canvas.width;
        c.height = this.canvas.height;
        c.getContext("2d")!.drawImage(this.canvas, 0, 0);
        return c;
    }

    glyph(ch: string): Glyph {
        let g = this.glyphs.get(ch);
        if (g) return g;
        const ctx = this.ctx;
        ctx.font = this.font;
        const advance = ctx.measureText(ch).width;
        const sw = Math.ceil((advance + PAD * 2) * this.scale);
        if (this.penX + sw > this.canvas.width) {
            this.penX = 0;
            this.penY += this.cellH;
        }
        if (this.penY + this.cellH > this.canvas.height) {
            this.resize(this.canvas.width, this.canvas.height * 2);
        }
        g = { sx: this.penX, sy: this.penY, sw, sh: this.cellH, advance };
        ctx.save();
        ctx.setTransform(this.scale, 0, 0, this.scale, g.sx, g.sy);
        ctx.font = this.font;
        ctx.fillStyle = "#fff";
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        ctx.fillText(ch, PAD, PAD + this.ascent);
        ctx.restore();
        this.penX += sw;
        this.glyphs.set(ch, g);
        this.canvas.tinytsVersion = (this.canvas.tinytsVersion ?? 0) + 1;
        return g;
    }
}

function atlasFor(font: string, scale: number): GlyphAtlas {
    const key = `${scale}|${font}`;
    let atlas = atlases.get(key);
    if (atlas) {
        // Keep recently used atlases at the end of the map (simple LRU).
        atlases.delete(key);
    } else {
        atlas = new GlyphAtlas(font, scale);
        if (atlases.size >= MAX_ATLASES) {
            atlases.delete(atlases.keys().next().value!);
        }
    }
    atlases.set(key, atlas);
    return atlas;
}

/** A glyph to draw: source rect in `image`, destination rect in logical pixels. */
export interface GlyphQuad {
    image: VersionedCanvas;
    sx: number;
    sy: number;
    sw: number;
    sh: number;
    x: number;
    y: number;
    w: number;
    h: number;
}

/**
 * Lay out `text` like Canvas2D `fillText` with the same font, align and
 * baseline, calling `draw` once per glyph. `pixelScale` is screen pixels per
 * logical pixel, rounded so glyphs stay sharp.
 */
export function layoutText(
    text: string,
    x: number,
    y: number,
    options: TextOptions | undefined,
    pixelScale: number,
    draw: (q: GlyphQuad) => void,
): void {
    if (!text || typeof document === "undefined") return;
    const font = options?.font ?? defaultTextFont(options?.size ?? 16);
    const scale = Math.min(8, Math.max(1, Math.round(pixelScale)));
    const atlas = atlasFor(font, scale);

    let width = 0;
    const chars = Array.from(text);
    for (const ch of chars) width += atlas.glyph(ch).advance;

    const align = options?.align ?? "left";
    let penX = x;
    if (align === "center") penX -= width / 2;
    else if (align === "right" || align === "end") penX -= width;

    const { ascent, descent } = atlas;
    let baseY = y;
    switch (options?.baseline ?? "top") {
        case "top":
            baseY += ascent;
            break;
        case "hanging":
            baseY += ascent * 0.8;
            break;
        case "middle":
            baseY += (ascent - descent) / 2;
            break;
        case "bottom":
        case "ideographic":
            baseY -= descent;
            break;
    }

    const q: GlyphQuad = { image: atlas.canvas, sx: 0, sy: 0, sw: 0, sh: 0, x: 0, y: 0, w: 0, h: 0 };
    const top = baseY - ascent - PAD;
    for (const ch of chars) {
        const g = atlas.glyph(ch);
        if (ch !== " ") {
            q.sx = g.sx;
            q.sy = g.sy;
            q.sw = g.sw;
            q.sh = g.sh;
            q.x = penX - PAD;
            q.y = top;
            q.w = g.sw / scale;
            q.h = g.sh / scale;
            draw(q);
        }
        penX += g.advance;
    }
}
