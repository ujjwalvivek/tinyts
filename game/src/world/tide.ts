import { clamp, drawSprite, noise2D, refreshTexture, vec2, type Camera } from "@ujjwalvivek/tinyts/core";
import { canvas } from "../art/ink";
import { HIGH, LOW, TILE, type Land } from "./land";

// The sea going in and out. The land's height decides what it covers.

/** Seconds: out, coming in, in, going out. */
const PARTS = [13, 5, 7, 5];
const ROUND = PARTS.reduce((a, b) => a + b);
const STEP = 3; // screen pixels per pixel of the sheet
const CW = 960 / STEP + 4, CH = 540 / STEP + 4;

export class Tide {
    private t = 0;
    /** Goes out one last time and stays there. */
    still = false;
    private c = canvas(CW, CH, undefined, 1);
    private g = this.c.getContext("2d")!;
    private im = this.g.createImageData(CW, CH);
    private above = new Float32Array(CW);

    /** 0 out, 1 coming in, 2 in, 3 going out. */
    get part() { let t = this.t; for (let i = 0; i < 3; i++) { if (t < PARTS[i]) return i; t -= PARTS[i]; } return 3; }
    /** 0 all the way out to 1 all the way in. */
    get full() {
        const [a, b, c] = PARTS, u = clamp((this.t - a) / b, 0, 1) - clamp((this.t - a - b - c) / PARTS[3], 0, 1);
        return u * u * (3 - 2 * u);
    }
    get level() { return LOW - 0.012 + this.full * (HIGH - LOW + 0.009); }
    /** Start again with the water out. */
    hold() { this.t = 0; }
    /** Returns true when it turns to come in. */
    update(dt: number) {
        const was = this.part;
        if (!(this.still && was === 0)) this.t = (this.t + dt) % ROUND;
        return was === 0 && this.part === 1;
    }

    draw(cam: Camera, land: Land, clock: number, soft: (x: number, y: number) => number) {
        const { level } = this;
        if (level < LOW - 0.01) return;
        const x0 = Math.floor((cam.pos.x - 480) / STEP - 2) * STEP, y0 = Math.floor((cam.pos.y - 270) / STEP - 2) * STEP, d = this.im.data;
        const above = this.above.fill(9);
        for (let y = 0, i = 0; y < CH; y++) {
            let left = 9;
            for (let x = 0; x < CW; x++, i += 4) {
                const px = x0 + x * STEP, py = y0 + y * STEP, h = land.height(px / TILE, py / TILE);
                // How steep it is here says how many pixels away the edge is.
                const steep = Math.max(0.0007, Math.hypot(left > 1 ? 0 : h - left, above[x] > 1 ? 0 : h - above[x]));
                left = above[x] = h;
                d[i + 3] = 0;
                if (h > level || h < LOW - 0.03) continue;
                const deep = level - h, ink = soft(px / TILE, py / TILE);
                if (ink < 0.02) continue;
                // A line of foam at the edge, then deeper and deeper blue.
                const off = deep / steep, lace = 1.6 + noise2D(px / 15 + clock * 0.4, py / 11, 31) * 3.4;
                const fade = clamp((h - LOW + 0.03) / 0.03, 0, 1), k = clamp(deep / 0.06, 0, 1);
                const f = clamp(lace - off, 0, 1), r = 138 - k * 24, g = 186 - k * 14, b = 190 - k * 6;
                d[i] = r + (243 - r) * f; d[i + 1] = g + (247 - g) * f; d[i + 2] = b + (238 - b) * f;
                d[i + 3] = (150 + k * 85 + f * 60) * clamp(off, 0, 1) * ink * fade;
            }
        }
        this.g.putImageData(this.im, 0, 0);
        refreshTexture(this.c);
        drawSprite(this.c, vec2(x0, y0), vec2(CW * STEP, CH * STEP));
    }
}
