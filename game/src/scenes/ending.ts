import { actionPressed, clamp, clear, Color, drawRect, drawSprite, playSound, Scene, sfx, vec2, type Sequencer } from "@ujjwalvivek/tinyts/core";
import { INK, RED } from "../art/ink";
import { put } from "../art/sheet";
import type { Art } from "../main";
import { store, type End, type Save } from "../save";
import { homeward } from "../songs";
import { CREDITS, ENDINGS } from "../story/drowned";
import { VIEW } from "../ui";
import { twoBeams } from "./island";
import { H, W } from "../world/land";
import { CORNERS, makeSea, Ocean, SMALL } from "../world/sea";
import type { Spot } from "../world/town";

const h = 432, w = (h * W) / H, k = h / H; // the chart on screen
const x0 = (VIEW.w - w) / 2, y0 = 24;

/** The whole sea on one page, with your four lights on it or off it, and what became of everyone. */
export class Ending extends Scene {
    private t = 0;
    private page = 0;
    private count = 0;
    private since = 0;
    private song: Sequencer | null = null;
    private c = document.createElement("canvas");
    private beam = twoBeams();
    private lights: Spot[];
    private lines: string[] = [];
    readonly end: End;

    constructor(private art: Art, run: Save, private done: () => void) {
        super("ending");
        this.end = run.end ?? "lit";
        const sea = makeSea(run.seed), im = new Ocean(sea).small(6);
        // Let the chart run out into the paper.
        for (let y = 0, i = 3; y < im.height; y++) for (let x = 0; x < im.width; x++, i += 4) { const e = clamp((Math.min(x, y, im.width - x, im.height - y) + Math.sin(x / 11) * 5 + Math.sin(y / 9) * 5 - 6) / 60, 0, 1); im.data[i] = 255 * e * e * (3 - 2 * e); }
        this.c.width = im.width; this.c.height = im.height;
        this.c.getContext("2d")!.putImageData(im, 0, 0);
        this.lights = sea.lands.map((l, i) => ({ x: CORNERS[i].x + l.lighthouse.x / SMALL, y: CORNERS[i].y + l.lighthouse.y / SMALL }));
        // Come back to the game and you're standing at the lamp.
        run.place = "island";
        store(run);
        this.open();
    }
    onEnter() { this.song = homeward(); this.song.play(); }
    onExit() { this.song?.stop(); }

    private get story() { return ENDINGS[this.end]; }
    private get credit() { return CREDITS[this.page - this.story.length]; }
    private open() { this.lines = this.credit ? [] : this.art.ui.text.wrap(this.story[this.page], 660); this.count = 0; this.since = 0; }

    update(dt: number) {
        this.t += dt;
        this.since += dt;
        this.count += dt * 42;
        if (this.t < 2.2 || !(actionPressed("act") || actionPressed("slash"))) return;
        const total = this.lines.reduce((n, l) => n + l.length, 0);
        if (this.count < total) { this.count = total; return; }
        playSound(sfx.blip({ volume: 0.1 }));
        if (++this.page >= this.story.length + CREDITS.length) return this.done();
        this.open();
    }

    /** How bright each lighthouse is just now. */
    private glow(i: number) {
        const { t } = this;
        if (this.end === "lit") return clamp((t - 0.8 - i * 0.7) * 2, 0, 1);
        if (this.end === "dark") return i === 3 ? 0 : clamp(1 - (t - 1.4 - i * 0.9) * 2, 0, 1);
        // Hello, in four accents.
        const u = (t + i * 0.55) % 5;
        return t > 1 && (u < 1.8 ? u % 0.6 < 0.3 : u > 2.2 && u < 3.3) ? 1 : 0;
    }

    render() {
        const { props, ui, grain, sea, folk } = this.art, { t } = this, dusk = this.end === "dark" ? 0.64 : 0.5;
        clear("#f1e4c6");
        drawSprite(this.c, vec2(x0, y0), vec2(w, h));
        for (const x of [0, 512]) for (const y of [0, 512]) drawSprite(grain, vec2(x, y), vec2(512, 512));
        for (let i = 0; i < 26; i++) put(props.waves[i % 3], 60 + ((i * 131 + t * 5) % 850), 30 + ((i * 89) % 380), { alpha: 0.35 + 0.35 * Math.sin(t * 1.4 + i) });
        const at = (p: Spot) => vec2(x0 + p.x * k, y0 + p.y * k);
        const a = at({ x: 46 + Math.sin(t * 0.12) * 7, y: 46 + Math.cos(t * 0.17) * 3 });
        drawRect(vec2(0, 0), vec2(VIEW.w, VIEW.h), `rgba(22,28,66,${clamp(t / 2, 0, 1) * dusk})`);
        this.lights.forEach((l, i) => {
            const p = at(l), g = this.glow(i), turn = t * 0.6 + i * 1.7;
            const c = Math.cos(turn), s = Math.sin(turn) * 0.6, l2 = 620 * Math.hypot(c, s) + 60;
            if (g > 0.02) for (const wide of [90, 46]) drawSprite(this.beam, vec2(p.x - l2 / 2, p.y - 43 - wide / 2), vec2(l2, wide), { angle: Math.atan2(s, c), color: new Color(1, 0.95, 0.8, g) });
            put(props.lighthouses[g > 0.5 ? 1 : 0], p.x, p.y, { scale: 0.24 });
        });
        // Somebody's boat, going home, and something underneath keeping it company.
        const low = this.end === "lit" ? 0.35 : this.end === "wink" ? (Math.sin(t * 2.4) > 0 ? 0.95 : 0.1) : 0.5 + Math.sin(t * 1.3) * 0.2;
        put(this.art.drowned.lure.on, a.x - 46 + Math.sin(t * 0.5) * 12, a.y + 28, { alpha: low * clamp(t - 1, 0, 1), scale: 0.62 });
        put(sea.ripple, a.x - 46 + Math.sin(t * 0.5) * 12, a.y + 28, { alpha: low * 0.6, scale: 0.8 });
        put(props.boat, a.x, a.y + Math.sin(t * 1.7) * 2, { scale: 0.42, angle: Math.sin(t * 1.3) * 0.04 });

        if (t < 2) return;
        if (this.credit) {
            const [big, small] = this.credit, on = clamp(this.since * 2, 0, 1);
            put(ui.scroll, 120, 404, { alpha: on });
            if (on < 1) return;
            ui.bold.draw(big, 480, 430, RED, "center");
            ui.text.draw(small, 480, 464, INK, "center");
            put(folk[["maren", "nell", "gerald"][this.page - this.story.length]].down[Math.floor(t * 1.7) % 2], 184, 492, { scale: 0.9 });
            put(folk[["ossie", "pim", "kay"][this.page - this.story.length]].down[Math.floor(t * 1.7 + 1) % 2], 776, 492, { scale: 0.9 });
        } else {
            put(ui.scroll, 120, 404);
            let left = Math.floor(this.count);
            this.lines.forEach((l, i) => { if (left > 0) ui.text.draw(l, 146, 424 + i * 25, INK, "left", left); left -= l.length; });
        }
        if (this.since > 0.8) put(props.more, 812, 498 + Math.sin(t * 5) * 2);
    }
}
