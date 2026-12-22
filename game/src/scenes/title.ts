import { actionPressed, clear, clamp, drawLine, drawSprite, playSound, Scene, sfx, vec2 } from "@ujjwalvivek/tinyts/core";
import { INK, RED } from "../art/ink";
import { put } from "../art/sheet";
import type { Art } from "../main";
import { step } from "../pick";
import type { Save } from "../save";

/** The first page of the chart: a compass, its bearing lines and a choice. */
export class Title extends Scene {
    private t = 0;
    private pick = 0;
    constructor(private art: Art, private saved: Save | null, private start: (fresh: boolean) => void) { super("title"); }

    update(dt: number) {
        this.t += dt;
        const n = this.saved === null ? 1 : 2;
        if (step()) { this.pick = (this.pick + 1) % n; playSound(sfx.blip({ volume: 0.15 })); }
        if (actionPressed("act") || actionPressed("slash")) { playSound(sfx.menuAccept({ volume: 0.3 })); this.start(this.saved === null || this.pick === 1); }
    }

    render() {
        const { ui, props, hero } = this.art;
        clear("#f1e4c6");
        for (const x of [0, 512]) for (const y of [0, 512]) drawSprite(this.art.grain, vec2(x, y), vec2(512, 512));
        const c = vec2(700, 250);
        for (let i = 0; i < 32; i++) {
            const a = (i / 32) * Math.PI * 2, r = 1100 * clamp(this.t * 1.4 - (i % 8) * 0.08, 0, 1);
            drawLine(c, vec2(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r), i % 4 ? "rgba(43,37,54,0.10)" : "rgba(200,64,47,0.28)", i % 4 ? 1 : 1.4);
        }
        put(ui.compass, c.x, c.y, { scale: 2.5, angle: (1 - clamp(this.t / 1.3, 0, 1)) ** 3 * -2 });
        put(props.boat, 250, 392 + Math.sin(this.t * 1.6) * 3, { angle: Math.sin(this.t * 1.3) * 0.03 });
        for (let i = 0; i < 9; i++) put(props.waves[i % 3], 100 + ((i * 97 + this.t * 6) % 380), 396 + ((i * 37) % 46), { alpha: 0.45 + 0.4 * Math.sin(this.t * 1.5 + i) });
        ui.title.draw("Who Put", 70, 70, INK);
        ui.title.draw("the Lights", 70, 138, INK);
        ui.title.draw("Out?", 70, 206, RED);
        ui.small.draw("It wasn't me.", 238, 236, INK);
        const rows = this.saved === null ? ["Set out"] : [`Carry on, sea no. ${this.saved.seed}`, "Set out on a new sea"];
        rows.forEach((r, i) => {
            const on = i === this.pick;
            if (on) put(hero.moves.walk.side[Math.floor(this.t * 9) % 6], 88, 497 - (rows.length - 1 - i) * 32, { scale: 0.62 });
            ui.text.draw(r, 118, 474 - (rows.length - 1 - i) * 32, on ? RED : INK);
        });
        // How the lights are doing, if you've been out before.
        if (this.saved) for (let i = 0; i < 4; i++) {
            const on = this.saved.isles[i]?.stage === 4 && this.saved.end !== "dark";
            put(props.lighthouses[on ? 1 : 0], 600 + i * 66, 452, { scale: 0.34, alpha: i < this.saved.isles.length ? 1 : 0.35 });
        }
        ui.small.draw("Move: arrows or WASD    Sword: Space    Talk: E    Map: M", 926, 505, INK, "right");
    }
}
