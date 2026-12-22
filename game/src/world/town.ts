import type { Pt } from "../art/ink";

// The handmade town. Tiles, relative to the town's own corner. land.ts finds
// a shore on the seeded island where it fits and moves it there.

export interface Spot { x: number; y: number }
export interface House extends Spot { w: number; roof: number; shop?: boolean }

export const TOWN = {
    w: 30,
    h: 17,
    square: { x: 13, y: 10.6 },
    houses: [
        { x: 6.2, y: 8.0, w: 4.6, roof: 0 },
        { x: 12.9, y: 6.7, w: 3.8, roof: 1, shop: true },
        { x: 5.6, y: 14.9, w: 3.8, roof: 2 },
    ] as House[],
    well: { x: 12.4, y: 10.9 },
    gate: { x: 21.2, y: 4.9 },
    lamps: [{ x: 9.4, y: 10.2 }, { x: 16.4, y: 9.4 }, { x: 19.2, y: 13.4 }] as Spot[],
    sign: { x: 17.6, y: 7.2 },
    pier: { x0: 19.8, x1: 25.2, y0: 11.95, y1: 13.35 },
    boat: { x: 26.6, y: 15 },
    garden: { x0: 8.6, x1: 12.2, y0: 13.6, y1: 15.6 },
    hero: { x: 14.6, y: 11.9 },
    maren: { x: 10.7, y: 11.5 },
    finn: { x: 24.3, y: 12.6 },
    odile: { x: 14.1, y: 7.8 },
    paths: [
        [[21.2, 4.6], [20.6, 6.6], [17.4, 8.4], [15.4, 10.2], [13.2, 10.9]],
        [[13.2, 10.9], [9.6, 10.0], [6.2, 8.2]],
        [[13.0, 10.9], [12.9, 6.9]],
        [[13.2, 10.9], [16.6, 12.1], [20.4, 12.5]],
        [[10.4, 10.6], [7.2, 12.2], [5.8, 13.4], [5.6, 15.0]],
    ] as Pt[][],
};

/** Where the site needs land, with how far it reaches, and where it needs sea. */
export const LAND_AT = [[4, 6, 5], [12, 6, 5], [12, 11, 5], [5, 14, 4], [17, 9, 4], [21, 5, 4], [25.5, 7.4, 3], [10, 15, 2.6], [18.3, 12.2, 2]];
export const SEA_AT = [[25.5, 13.5, 3.4], [22.5, 15.5, 2.6], [29, 14, 3]];
