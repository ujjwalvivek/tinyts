import type { Spot } from "./town";

// Beams of light in a room: from a lamp, off statues and your shield, to a
// sunstone. Plain sums, so the dungeon check can try every way to stand.

export type Way = 0 | 1 | 2 | 3; // right, down, left, up
export const WAYS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export interface Lamp extends Spot { way: Way }
/** lean 0 is /, 1 is \. */
export interface Statue extends Spot { lean: 0 | 1 }
export interface Puzzle { lamps: Lamp[]; suns: Spot[]; statues: Statue[] }
/** Someone in the way. With a shield up, light leaves the way they face. */
export interface Stander extends Spot { way: Way; shield: boolean }

/** Which way light goes off a statue: \ swaps right and down, / swaps right and up. */
const turn = (w: Way, lean: 0 | 1): Way => (lean ? w ^ 1 : 3 - w) as Way;

export interface Beam { points: Spot[]; hit: number }
/** Follow one lamp. hit is the sunstone it ends on, or -1. */
export function trace(p: Puzzle, lamp: Lamp, stops: (x: number, y: number) => boolean, who?: Stander): Beam {
    let { x, y, way } = lamp, met = false;
    const points = [{ x, y }];
    for (let n = 0; n < 400; n++) {
        x += WAYS[way][0] * 0.25;
        y += WAYS[way][1] * 0.25;
        const at = (q: Spot) => Math.abs(q.x - x) < 0.13 && Math.abs(q.y - y) < 0.13;
        const near = (q: Spot) => (way % 2 ? Math.abs(q.x - x) < 0.55 && Math.abs(q.y - y) < 0.13 : Math.abs(q.y - y) < 0.55 && Math.abs(q.x - x) < 0.13);
        if (who && !met && near(who)) {
            met = true;
            points.push(way % 2 ? { x, y: who.y } : { x: who.x, y });
            // The back of the shield is no use, and neither is a coat.
            if (!who.shield || who.way === way) return { points, hit: -1 };
            // Quarter steps from where they stand, so statues are still met dead on when they're close to lined up.
            x = way % 2 ? x : who.x; y = way % 2 ? who.y : y;
            way = who.way;
            const line = [...p.statues, ...p.suns].find((q) => (way % 2 ? Math.abs(q.x - x) < 0.6 : Math.abs(q.y - y) < 0.6) && (q.x - x) * WAYS[way][0] + (q.y - y) * WAYS[way][1] > 0);
            if (way % 2) { x = line ? line.x : x; y = Math.round(y * 4) / 4; } else { y = line ? line.y : y; x = Math.round(x * 4) / 4; }
            points.push({ x, y });
            continue;
        }
        const sun = p.suns.findIndex(near);
        if (sun >= 0) { points.push({ ...p.suns[sun] }); return { points, hit: sun }; }
        const s = p.statues.find(at);
        if (s) { points.push({ x: s.x, y: s.y }); way = turn(way, s.lean); continue; }
        if (stops(x, y) || p.lamps.some((l) => l !== lamp && at(l))) { points.push({ x, y }); return { points, hit: -1 }; }
    }
    return { points, hit: -1 };
}
export const solved = (p: Puzzle, stops: (x: number, y: number) => boolean, who?: Stander) => {
    const hits = new Set(p.lamps.map((l) => trace(p, l, stops, who).hit));
    return p.suns.every((_, i) => hits.has(i));
};
