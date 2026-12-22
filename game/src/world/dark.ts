import { clamp, drawSprite, noise2D, refreshTexture, vec2, type Camera } from "@ujjwalvivek/tinyts/core";
import { canvas } from "../art/ink";
import { TILE } from "./land";
import type { Spot } from "./town";

// Darkness: a small sheet of ink laid over the view, with a hole for each light.

const STEP = 6; // screen pixels per pixel of the sheet
const CW = 960 / STEP + 4, CH = 540 / STEP + 4;
export interface Light extends Spot { /** In tiles. */ r: number }

export class Dark {
    private c = canvas(CW, CH, undefined, 1);
    private g = this.c.getContext("2d")!;
    private im = this.g.createImageData(CW, CH);
    /** 0 is daylight, 1 is as dark as it gets. */
    private level = 0;

    draw(cam: Camera, want: number, lights: Light[], dt: number, clock: number) {
        this.level += clamp(want - this.level, -dt * 1.6, dt * 1.6);
        if (this.level < 0.01) return;
        const x0 = Math.floor((cam.pos.x - 480) / STEP - 2) * STEP, y0 = Math.floor((cam.pos.y - 270) / STEP - 2) * STEP, d = this.im.data;
        const near = lights.filter((l) => Math.abs(l.x * TILE - cam.pos.x) < 500 + l.r * TILE && Math.abs(l.y * TILE - cam.pos.y) < 290 + l.r * TILE);
        for (let y = 0, i = 3; y < CH; y++) for (let x = 0; x < CW; x++, i += 4) {
            const px = x0 + x * STEP, py = y0 + y * STEP;
            let left = 1;
            const wave = (noise2D((px + py * 0.6) / 27, (py - px * 0.6) / 27 + clock * 0.7, 5) * 0.6 + noise2D((px - py * 1.7) / 25, (py + px * 1.7) / 25 - clock * 0.5, 8) * 0.4 - 0.5) * 0.36;
            for (const l of near) {
                const u = px / TILE - l.x, v = (py / TILE - l.y) * 1.12, e = l.r * 1.25, s = u * u + v * v;
                if (s > e * e) continue;
                // A flickering, blotchy edge, like ink creeping back in.
                const k = clamp((Math.sqrt(s) / l.r - 0.55 - wave) / 0.6, 0, 1);
                left *= k * k * (3 - 2 * k);
                if (left < 0.01) break;
            }
            // Warm where the light falls, ink where it doesn't.
            const w = 1 - left;
            d[i - 3] = 27 + w * 216; d[i - 2] = 24 + w * 140; d[i - 1] = 46 + w * 20;
            d[i] = (left * 236 + w * 40) * this.level;
        }
        this.g.putImageData(this.im, 0, 0);
        refreshTexture(this.c);
        drawSprite(this.c, vec2(x0, y0), vec2(CW * STEP, CH * STEP));
    }
}
