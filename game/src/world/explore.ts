import { clamp, drawSprite, noise2D, refreshTexture, vec2, type Camera } from "@ujjwalvivek/tinyts/core";
import { canvas } from "../art/ink";
import { PAPER } from "./ground";
import { H, TILE, W } from "./land";

// The chart starts blank and inks itself in where you've been.

const EW = W * 2;
const EH = H * 2;
const STEP = 4; // screen pixels per pixel of the cover
const CW = 960 / STEP + 4;
const CH = 540 / STEP + 4;

/** Uneven paper. Two turned layers of noise, because one alone shows its square grid on a strong colour. */
const bleed = (x: number, y: number) => noise2D((x + y * 0.6) / 34, (y - x * 0.6) / 34, 8) * 0.6 + noise2D((x - y * 1.7) / 31, (y + x * 1.7) / 31, 4) * 0.4;

export class Chart {
    /** 0 blank to 255 known, softer at the edge of what you've seen. Saved. */
    known = new Uint8Array(EW * EH);
    /** How far the ink has soaked in, 0 to 1. */
    private ink = new Float32Array(EW * EH);
    private cover = canvas(CW, CH, undefined, 1);
    private g = this.cover.getContext("2d")!;
    private im = this.g.createImageData(CW, CH);

    constructor() {
        for (let i = 0; i < this.im.data.length; i += 4) for (let k = 0; k < 3; k++) this.im.data[i + k] = PAPER[k];
    }

    /** Learn everything within r tiles. Returns how many cells were new. */
    reveal(x: number, y: number, r: number): number {
        let fresh = 0;
        for (let j = Math.max(0, Math.floor((y - r) * 2)); j <= Math.min(EH - 1, (y + r) * 2); j++)
            for (let i = Math.max(0, Math.floor((x - r) * 2)); i <= Math.min(EW - 1, (x + r) * 2); i++) {
                const k = j * EW + i;
                if (this.known[k] === 255) continue;
                const d = Math.hypot(i / 2 - x, (j / 2 - y) * 1.25) + (noise2D(i / 3, j / 3, 3) - 0.5) * 2.6;
                const v = clamp((r - d) / 2.4, 0, 1) * 255;
                if (v > this.known[k]) { this.known[k] = v; fresh++; }
            }
        return fresh;
    }

    /** Learn a room, spreading out from where you came in. */
    revealBox(x0: number, y0: number, x1: number, y1: number, from: { x: number; y: number }, r: number) {
        for (let j = Math.max(0, Math.floor(y0 * 2)); j <= Math.min(EH - 1, y1 * 2); j++)
            for (let i = Math.max(0, Math.floor(x0 * 2)); i <= Math.min(EW - 1, x1 * 2); i++) {
                const k = j * EW + i, x = i / 2, y = j / 2;
                const edge = Math.min(x - x0, x1 - x, y - y0, y1 - y) + (noise2D(i / 3, j / 3, 3) - 0.5) * 0.7;
                const v = clamp(Math.min(edge / 1.1, (r - Math.hypot(x - from.x, y - from.y)) / 2.4), 0, 1) * 255;
                if (v > this.known[k]) this.known[k] = v;
            }
    }

    /** Let ink soak into known cells near the camera. */
    soak(cam: Camera, dt: number) {
        const cx = cam.pos.x / TILE, cy = cam.pos.y / TILE;
        for (let j = Math.max(0, Math.floor((cy - 13) * 2)); j < Math.min(EH, (cy + 13) * 2); j++)
            for (let i = Math.max(0, Math.floor((cx - 20) * 2)); i < Math.min(EW, (cx + 20) * 2); i++) {
                const k = j * EW + i;
                const to = this.known[k] / 255;
                if (this.ink[k] < to) this.ink[k] = Math.min(to, this.ink[k] + dt * 1.5);
            }
    }

    /** Skip the soaking, for a loaded game. */
    settle() { for (let i = 0; i < this.ink.length; i++) this.ink[i] = this.known[i] / 255; }

    /** How inked a spot is, in tiles. */
    at(x: number, y: number): number {
        const u = clamp(x * 2, 0, EW - 1.01), v = clamp(y * 2, 0, EH - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * EW + i, n = this.ink;
        return (n[k] * (1 - a) + n[k + 1] * a) * (1 - b) + (n[k + EW] * (1 - a) + n[k + EW + 1] * a) * b;
    }

    /** Lay bare paper over what isn't known yet. Pale colours go first, so lines show before washes. */
    draw(cam: Camera) {
        const x0 = Math.floor((cam.pos.x - 480) / STEP - 2) * STEP, y0 = Math.floor((cam.pos.y - 270) / STEP - 2) * STEP;
        const d = this.im.data;
        let any = false;
        for (let y = 0, i = 0; y < CH; y++) for (let x = 0; x < CW; x++, i += 4) {
            const px = x0 + x * STEP, py = y0 + y * STEP;
            const v = this.at(px / TILE, py / TILE);
            let a = 0;
            if (v < 1) {
                any = true;
                const t = v && clamp((v + v * (1 - v) * (bleed(px, py) - 0.5) * 1.9 - 0.1) / 0.8, 0, 1);
                a = 1 - t * t * (3 - 2 * t);
                // Ink pools at the wet edge.
                const wet = v * (1 - v) * 26;
                d[i] = PAPER[0] - wet; d[i + 1] = PAPER[1] - wet * 1.1; d[i + 2] = PAPER[2] - wet * 1.3;
            }
            d[i + 3] = a * 255;
        }
        if (!any) return;
        this.g.putImageData(this.im, 0, 0);
        refreshTexture(this.cover);
        drawSprite(this.cover, vec2(x0, y0), vec2(CW * STEP, CH * STEP));
    }

    /** Fade out the unknown part of a small map. */
    mask(im: ImageData, step: number) {
        for (let y = 0, i = 3; y < im.height; y++) for (let x = 0; x < im.width; x++, i += 4) {
            const u = clamp((x * step * 2) / TILE + noise2D(x / 5, y / 5, 9) * 2 - 1, 0, EW - 1.01), v = clamp((y * step * 2) / TILE + noise2D(x / 5, y / 5, 2) * 2 - 1, 0, EH - 1.01);
            const p = u | 0, q = v | 0, a = u - p, b = v - q, k = q * EW + p, n = this.known;
            // The sheet is torn at the edges too, however much of it you've seen.
            const torn = clamp((Math.min(x, y, im.width - 1 - x, im.height - 1 - y) - 2 - noise2D(x / 38, y / 38, 6) * 30 - noise2D(x / 9, y / 9, 6) * 9) / 8, 0, 1);
            im.data[i] = torn * clamp(((n[k] * (1 - a) + n[k + 1] * a) * (1 - b) + (n[k + EW] * (1 - a) + n[k + EW + 1] * a) * b - 60) * 2, 0, 255);
        }
    }

    knows(p: { x: number; y: number }) { return this.known[Math.round(p.y * 2) * EW + Math.round(p.x * 2)] > 127; }

    /** The share of the land you've seen. */
    seen(isLand: (x: number, y: number) => boolean): number {
        let all = 0, got = 0;
        for (let j = 0; j < EH; j += 2) for (let i = 0; i < EW; i += 2) if (isLand(i / 2, j / 2)) { all++; if (this.known[j * EW + i] > 127) got++; }
        return got / Math.max(1, all);
    }

    pack(): string {
        let s = "";
        for (let i = 0; i < this.known.length; i += 8) {
            let b = 0;
            for (let k = 0; k < 8; k++) b |= (this.known[i + k] >> 7) << k;
            s += String.fromCharCode(b);
        }
        return btoa(s);
    }
    unpack(text: string) {
        const s = atob(text);
        for (let i = 0; i < this.known.length; i++) this.known[i] = ((s.charCodeAt(i >> 3) >> (i & 7)) & 1) * 255;
        // Only yes or no is saved, so soften the edge again.
        const bits = this.known.slice();
        for (let pass = 0; pass < 2; pass++) {
            const was = this.known.slice();
            for (let k = EW; k < was.length - EW; k++) this.known[k] = (was[k] * 2 + was[k - 1] + was[k + 1] + was[k - EW] + was[k + EW]) / 6;
        }
        for (let k = 0; k < bits.length; k++) this.known[k] = bits[k] ? (this.known[k] > 235 ? 255 : Math.max(128, this.known[k])) : Math.min(127, this.known[k]);
        this.settle();
    }
}
