import { type Color, drawSprite, vec2 } from "@ujjwalvivek/tinyts/core";
import { canvas, hatch, INK, pen, RED, shape, steady } from "./art/ink";
import { Hand } from "./art/letters";
import { compass, paper, type Props } from "./art/props";
import { put, type Sheet } from "./art/sheet";
import type { Chart } from "./world/explore";
import { miniature } from "./world/ground";
import type { Cellar } from "./art/cellar";
import type { Deep } from "./save";
import { DH, DW, type Dungeon } from "./world/dungeon";
import { H, TILE, W, type Land } from "./world/land";

export const VIEW = { w: 960, h: 540 };

export function makeUi(s: Sheet) {
    return {
        text: new Hand(14, 1.9),
        bold: new Hand(14, 2.7),
        title: new Hand(46, 5.2),
        small: new Hand(10.5, 1.6),
        speech: paper(s, 640, 112),
        hearts: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => paper(s, 22 + n * 30, 44)),
        oil: paper(s, 96, 44),
        tools: paper(s, 146, 44),
        tide: paper(s, 146, 40),
        scroll: paper(s, 720, 118),
        note: paper(s, 250, 40),
        key: paper(s, 36, 34),
        compass: compass(s),
    };
}
export type Ui = ReturnType<typeof makeUi>;

/** A page of talk that writes itself out. */
export class Speech {
    private page = 0;
    private count = 0;
    private lines: string[] = [];
    /** Which answer is marked, when there's a question at the end. */
    pick = 0;
    constructor(private ui: Ui, private name: string, private pages: string[], private done?: () => void, private answers: string[] = []) { this.open(); }

    private open() {
        this.lines = this.ui.text.wrap(this.pages[this.page], 580);
        this.count = 0;
    }
    private get total() { return this.lines.reduce((n, l) => n + l.length, 0); }

    /** Returns true each time a letter should click. */
    update(dt: number): boolean {
        const was = Math.floor(this.count / 3);
        if (this.count < this.total) this.count += dt * 48;
        return this.count < this.total && Math.floor(this.count / 3) > was;
    }
    /** Waiting for you to choose. */
    get asking() { return this.answers.length > 0 && this.page === this.pages.length - 1 && this.count >= this.total; }
    /** Move the mark. Returns false when there's nothing to choose. */
    move(by: number): boolean {
        if (!this.asking) return false;
        this.pick = (this.pick + by + this.answers.length) % this.answers.length;
        return true;
    }
    /** Finish the page, or turn it. Returns false when the talk is over. */
    next(): boolean {
        if (this.count < this.total) { this.count = this.total; return true; }
        if (++this.page < this.pages.length) { this.open(); return true; }
        this.done?.();
        return false;
    }
    draw(props: Props, clock: number) {
        const x = 160, y = 412;
        put(this.ui.speech, x, y);
        if (this.name) this.ui.bold.draw(this.name, x + 26, y + 18, RED);
        let left = Math.floor(this.count);
        const top = this.name ? y + 45 : y + (this.answers.length ? 19 : 30);
        this.lines.forEach((l, i) => {
            if (left > 0) this.ui.text.draw(l, x + 26, top + i * 26, INK, "left", left);
            left -= l.length;
        });
        if (this.asking) {
            const w = 640 / this.answers.length;
            this.answers.forEach((a, i) => { const cx = x + w * (i + 0.5); this.ui.bold.draw(a, cx, y + 79, i === this.pick ? RED : INK, "center"); if (i === this.pick) put(props.more, cx - a.length * 5 - 14 + Math.sin(clock * 5) * 2, y + 86, { angle: -Math.PI / 2 }); });
        } else if (this.count >= this.total) put(props.more, x + 604, y + 88 + Math.sin(clock * 5) * 2);
    }
}

const STEP = 6; // pixels of world per pixel of the map screen

/** The chart held at arm's length. */
export class MapScreen {
    private c = canvas(Math.floor((W * TILE) / STEP), Math.floor((H * TILE) / STEP), undefined, 1);
    private seen: number;
    constructor(private land: Land, private chart: Chart) {
        const im = miniature(land, STEP);
        const g = this.c.getContext("2d")!;
        chart.mask(im, STEP);
        g.putImageData(im, 0, 0);
        // Trees as dots, so woods read at this size.
        const k = TILE / STEP;
        for (const t of land.things) if (t.kind === "tree" && chart.knows(t)) {
            g.fillStyle = INK;
            g.beginPath(); g.arc(t.x * k, t.y * k - 2, 3, 0, 7); g.fill();
            g.fillStyle = land.isle === 2 ? "#dfe9ea" : land.isle === 3 ? "#5c8068" : t.v === 7 ? "#d3893f" : "#7da35a";
            g.beginPath(); g.arc(t.x * k, t.y * k - 2, 2.1, 0, 7); g.fill();
        }
        this.seen = chart.seen((x, y) => land.height(x, y) > 0);
    }
    draw(ui: Ui, props: Props, hero: { x: number; y: number }, chests: boolean[], clock: number, stage: number, marks: (at: (p: { x: number; y: number }) => readonly [number, number]) => void) {
        const h = 486, w = (h * W) / H, x0 = 480 - w / 2 + 60, y0 = 30, k = h / H;
        drawSprite(this.c, vec2(x0, y0), vec2(w, h));
        const at = (p: { x: number; y: number }) => [x0 + p.x * k, y0 + p.y * k] as const;
        const { land } = this;
        const label = (s: string, p: { x: number; y: number }, dy: number, color: string | Color = INK) => { const [x, y] = at(p); ui.small.draw(s, x, y + dy, color, "center"); };
        label(land.plan.name, { x: land.town.x + 13, y: land.town.y + 13 }, 12);
        marks(at);
        if (this.chart.knows(land.lighthouse)) { const [x, y] = at(land.lighthouse); put(props.lighthouses[stage === 4 ? 1 : 0], x, y + 2, { scale: 0.24 }); label("Lighthouse", land.lighthouse, 8); }
        land.chests.forEach((c, i) => { if (this.chart.knows(c)) { const [x, y] = at(c); put(props.chests[chests[i] ? 1 : 0], x, y + 4, { scale: 0.42 }); } });
        const [hx, hy] = at(hero);
        put(props.mark, hx, hy - 3 - Math.abs(Math.sin(clock * 4)) * 5);
        put(ui.compass, 96, 400);
        ui.bold.draw(["Meadow", "Desert", "Snow", "Drowned"][land.isle], 34, 40, RED);
        ui.text.draw("island", 34, 66, INK);
        ui.text.draw(`${Math.round(this.seen * 100)}% charted`, 34, 106, INK);
        ui.small.draw(`Sea no. ${land.seed}`, 34, 134, INK);
        ui.small.draw("M to fold", 34, 500, INK);
    }
}

const CELL = 6.6; // screen pixels per tile on the cellar's map

/** The cellar on one sheet: rooms you've been in, and doors you still have to come back to. */
export class CellarMap {
    private c: HTMLCanvasElement;
    constructor(private plan: Dungeon, private deep: Deep, private name: [string, string]) {
        const k = CELL;
        this.c = canvas(DW * k, DH * k, (g) => {
            steady(3);
            const seen = (id: number) => deep.seen.includes(id);
            for (const d of plan.doors) {
                if (!seen(d.a) && !seen(d.b)) continue;
                const up = d.side === "n" || d.side === "s", [w, h] = up ? [1, 2.4] : [2, 1];
                const shut = (d.gate === "lock" || d.gate === "boss" || d.gate === "ice") && !deep.opened.includes(d.id) || (d.gate === "bars" && !deep.plate) || (d.gate === "sun" && !deep.lit?.includes(d.a));
                shape(g, [[(d.x - w) * k, (d.y - h) * k], [(d.x + w) * k, (d.y - h) * k], [(d.x + w) * k, (d.y + h) * k], [(d.x - w) * k, (d.y + h) * k]], shut ? (d.gate === "boss" ? "#6d8f5a" : d.gate === "ice" ? "#b9dbe6" : "#f3bf4a") : "#d8cbb2", 1.8, 1, 0);
            }
            for (const r of plan.rooms) {
                if (!seen(r.id)) continue;
                const [x0, y0, x1, y1] = [r.x * k, r.y * k, (r.x + r.w) * k, (r.y + r.h) * k];
                shape(g, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], "#d8cbb2", 2.6, 1, 0);
                hatch(g, x0 + 4, y1 + 3, x1 - x0, 6, 12, 1.1);
                for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (plan.tile(r.x + x, r.y + y) > 1) { g.fillStyle = [2, 5].includes(plan.tile(r.x + x, r.y + y)) ? "#7ab2ba" : plan.tile(r.x + x, r.y + y) === 4 ? "#b9a994" : "#c3dfe8"; g.fillRect((r.x + x) * k, (r.y + y) * k, k + 0.5, k + 0.5); }
                pen(g, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 2.4, INK, true);
            }
        });
    }
    draw(ui: Ui, props: Props, cellar: Cellar, hero: { x: number; y: number }, clock: number) {
        const k = CELL, x0 = 480 - (DW * k) / 2 + 90, y0 = 20;
        drawSprite(this.c, vec2(x0, y0), vec2(DW * k, DH * k));
        for (const r of this.plan.rooms) if (r.prize && this.deep.seen.includes(r.id) && !this.deep.got.includes(r.id)) {
            const x = x0 + r.prize.x * k, y = y0 + r.prize.y * k;
            if (r.prize.loose) put(cellar.key, x, y + 6, { scale: 0.62 });
            else put(props.chests[0], x, y + 6, { scale: 0.5 });
        }
        put(props.mark, x0 + hero.x * k, y0 + hero.y * k - 3 - Math.abs(Math.sin(clock * 4)) * 5);
        put(ui.compass, 96, 400);
        ui.bold.draw(this.name[0], 34, 40, RED);
        ui.text.draw(this.name[1], 34, 66, INK);
        ui.small.draw(`${this.deep.seen.length} of ${this.plan.rooms.length} rooms`, 34, 106, INK);
        ui.small.draw("M to fold", 34, 500, INK);
    }
}
