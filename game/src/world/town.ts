import type { Pt } from "../art/ink";

// The handmade towns, one for each island. Tiles, relative to the town's own
// corner. land.ts finds a shore on the seeded island where it fits.

export interface Spot { x: number; y: number }
export interface House extends Spot { w: number; roof: number; shop?: boolean }

export interface Town {
    name: string;
    w: number;
    h: number;
    /** The sea is on the left, not the right. */
    flip?: boolean;
    square: Spot;
    houses: House[];
    well: Spot;
    gate: Spot;
    lamps: Spot[];
    sign: Spot;
    pier: { x0: number; x1: number; y0: number; y1: number };
    boat: Spot;
    garden?: { x0: number; x1: number; y0: number; y1: number };
    hero: Spot;
    folk: Record<string, Spot>;
    paths: Pt[][];
    /** Where the site needs land and sea, with how far each reaches, and open water for the boat. */
    land: number[][];
    sea: number[][];
    open: number[][];
}

export const TOWNS: Town[] = [
    {
        name: "Harbour town",
        w: 30,
        h: 17,
        square: { x: 13, y: 10.6 },
        houses: [
            { x: 6.2, y: 8.0, w: 4.6, roof: 0 },
            { x: 12.9, y: 6.7, w: 3.8, roof: 1, shop: true },
            { x: 5.6, y: 14.9, w: 3.8, roof: 2 },
        ],
        well: { x: 12.4, y: 10.9 },
        gate: { x: 21.2, y: 4.9 },
        lamps: [{ x: 9.4, y: 10.2 }, { x: 16.4, y: 9.4 }, { x: 19.2, y: 13.4 }],
        sign: { x: 17.6, y: 7.2 },
        pier: { x0: 19.8, x1: 25.2, y0: 11.95, y1: 13.35 },
        boat: { x: 26.6, y: 15 },
        garden: { x0: 8.6, x1: 12.2, y0: 13.6, y1: 15.6 },
        hero: { x: 14.6, y: 11.9 },
        folk: { maren: { x: 10.7, y: 11.5 }, finn: { x: 24.3, y: 12.6 }, odile: { x: 14.1, y: 7.8 } },
        paths: [
            [[21.2, 4.6], [20.6, 6.6], [17.4, 8.4], [15.4, 10.2], [13.2, 10.9]],
            [[13.2, 10.9], [9.6, 10.0], [6.2, 8.2]],
            [[13.0, 10.9], [12.9, 6.9]],
            [[13.2, 10.9], [16.6, 12.1], [20.4, 12.5]],
            [[10.4, 10.6], [7.2, 12.2], [5.8, 13.4], [5.6, 15.0]],
        ],
        land: [[4, 6, 5], [12, 6, 5], [12, 11, 5], [5, 14, 4], [17, 9, 4], [21, 5, 4], [25.5, 7.4, 3], [10, 15, 2.6], [18.3, 12.2, 2]],
        sea: [[25.5, 13.5, 3.4], [22.5, 15.5, 2.6], [29, 14, 3]],
        open: [[31, 15], [27, 20]],
    },
    {
        name: "Parch",
        w: 30,
        h: 17,
        flip: true,
        square: { x: 17.2, y: 10.8 },
        houses: [
            { x: 24.2, y: 7.7, w: 4.4, roof: 0 },
            { x: 17.4, y: 6.5, w: 5, roof: 1, shop: true },
            { x: 25.2, y: 12.6, w: 3.6, roof: 2 },
            { x: 20, y: 15.6, w: 3.8, roof: 0 },
        ],
        well: { x: 17.6, y: 11 },
        gate: { x: 8.8, y: 4.9 },
        lamps: [{ x: 13.4, y: 9.6 }, { x: 21.4, y: 9.4 }, { x: 11, y: 13.6 }],
        sign: { x: 12.4, y: 7.2 },
        pier: { x0: 4.8, x1: 10.2, y0: 11.95, y1: 13.35 },
        boat: { x: 3.4, y: 15 },
        hero: { x: 15.4, y: 12.1 },
        folk: { ossie: { x: 15.2, y: 9.9 }, tamsin: { x: 19, y: 7.6 }, gerald: { x: 21.8, y: 12.2 }, finn: { x: 6.2, y: 12.6 } },
        paths: [
            [[8.8, 4.6], [9.4, 6.6], [12.6, 8.4], [14.6, 10.2], [17, 10.8]],
            [[17, 10.8], [21, 9.6], [24.2, 7.9]],
            [[17.2, 10.8], [17.4, 6.7]],
            [[17, 10.8], [13.4, 12.1], [9.6, 12.5]],
            [[19, 10.9], [22.4, 11.9], [25.2, 12.8]],
            [[18, 11.6], [19.4, 13.6], [20, 15.8]],
        ],
        land: [[26, 6, 5], [18, 6, 5], [18, 11, 5], [25, 14, 4], [13, 9, 4], [9, 5, 4], [4.5, 7.4, 3], [20, 15, 2.6], [11.7, 12.2, 2]],
        sea: [[4.5, 13.5, 3.4], [7.5, 15.5, 2.6], [1, 14, 3]],
        open: [[-1, 15], [3, 20]],
    },
    {
        name: "Hush",
        w: 30,
        h: 17,
        square: { x: 12.8, y: 10.8 },
        houses: [
            { x: 5.6, y: 7.6, w: 4.4, roof: 0 },
            { x: 12.2, y: 6.6, w: 5.2, roof: 1, shop: true },
            { x: 4.8, y: 14.2, w: 4, roof: 2 },
            { x: 10.4, y: 15.9, w: 3.6, roof: 0 },
        ],
        well: { x: 12.8, y: 10.9 },
        gate: { x: 21.2, y: 4.9 },
        lamps: [{ x: 8.6, y: 9.8 }, { x: 16.8, y: 9.4 }, { x: 19, y: 13.6 }],
        sign: { x: 17.6, y: 7.2 },
        pier: { x0: 19.8, x1: 25.2, y0: 11.95, y1: 13.35 },
        boat: { x: 26.6, y: 15 },
        hero: { x: 15, y: 12 },
        folk: { nell: { x: 14.4, y: 7.7 }, pike: { x: 8.6, y: 12.4 }, bo: { x: 16.2, y: 14.4 }, pim: { x: 10.4, y: 9.2 }, finn: { x: 24.3, y: 12.6 } },
        paths: [
            [[21.2, 4.6], [20.6, 6.6], [17.4, 8.4], [15.2, 10.2], [13, 10.9]],
            [[13, 10.9], [9.4, 9.6], [5.6, 7.8]],
            [[12.9, 10.9], [12.2, 6.8]],
            [[13, 10.9], [16.6, 12.1], [20.4, 12.5]],
            [[11, 11.3], [7.4, 12.8], [4.8, 14.4]],
            [[12.6, 11.4], [11, 13.6], [10.4, 16]],
        ],
        land: [[4, 6, 5], [12, 6, 5], [12, 11, 5], [5, 14, 4], [17, 9, 4], [21, 5, 4], [25.5, 7.4, 3], [10, 15, 2.6], [18.3, 12.2, 2]],
        sea: [[25.5, 13.5, 3.4], [22.5, 15.5, 2.6], [29, 14, 3]],
        open: [[31, 15], [27, 20]],
    },
    {
        name: "Ebb",
        w: 30,
        h: 17,
        square: { x: 13, y: 11 },
        houses: [
            { x: 6, y: 8, w: 4.2, roof: 0 },
            { x: 13.4, y: 6.8, w: 4.4, roof: 1 },
            { x: 5.4, y: 14.6, w: 3.8, roof: 2 },
        ],
        well: { x: 12.6, y: 11 },
        gate: { x: 21.2, y: 4.9 },
        lamps: [{ x: 9.2, y: 10.2 }, { x: 16.6, y: 9.6 }, { x: 19.2, y: 13.6 }],
        sign: { x: 17.6, y: 7.2 },
        pier: { x0: 19.8, x1: 25.2, y0: 11.95, y1: 13.35 },
        boat: { x: 26.6, y: 15 },
        hero: { x: 14.8, y: 12.1 },
        folk: { kay: { x: 15.2, y: 9.2 }, heron: { x: 9.4, y: 13.4 }, finn: { x: 24.3, y: 12.6 } },
        paths: [
            [[21.2, 4.6], [20.6, 6.6], [17.4, 8.4], [15.2, 10.4], [13, 11]],
            [[13, 11], [9.4, 9.8], [6, 8.2]],
            [[13.2, 11], [13.4, 7]],
            [[13, 11], [16.6, 12.1], [20.4, 12.5]],
            [[11, 11.4], [7.6, 13], [5.4, 14.8]],
        ],
        land: [[4, 6, 5], [12, 6, 5], [12, 11, 5], [5, 14, 4], [17, 9, 4], [21, 5, 4], [25.5, 7.4, 3], [10, 15, 2.6], [18.3, 12.2, 2]],
        sea: [[25.5, 13.5, 3.4], [22.5, 15.5, 2.6], [29, 14, 3]],
        open: [[31, 15], [27, 20]],
    },
];

/** Measured from the side away from the sea, whichever side that is. */
export const across = (t: Town, x: number) => (t.flip ? t.w - x : x);
/** On the streets, where nothing that bites may go. */
export const inTown = (t: Town, x: number, y: number) => across(t, x) > 1 && across(t, x) < (y > 10.5 && y < 14.5 ? 26 : 20.5) && y > 3 && y < 16.5;
