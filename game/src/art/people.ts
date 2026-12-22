import { blot, dot, hatch, INK, limb, pen, RED, ring, shape, steady, type Ctx, type Pt } from "./ink";

// One jointed figure draws everybody. A pose is a few numbers, so a new
// animation is a new list of poses and never a new drawing.

export type Facing = "down" | "up" | "side";

export interface Look {
    coat: string;
    hair: string;
    skin?: string;
    scarf?: string;
    style?: "messy" | "bun" | "straw" | "neat" | "tall" | "hood" | "muffs";
    apron?: boolean;
    stick?: boolean;
}

export interface Pose {
    /** Walk cycle, 0 to 1. Leave out to stand. */
    step?: number;
    /** Breathing, 0 or 1. */
    breath?: number;
    /** Sword angle in radians from the facing direction. Leave out to keep it away. */
    sword?: number;
    /** An arm held straight out, for the hook. */
    throw?: boolean;
    /** Lean towards the facing direction, in pixels. */
    lean?: number;
    hurt?: boolean;
}

/** Size of one drawing. The feet stand at FEET. */
export const CELL = { w: 112, h: 112 };
export const FEET = { x: 56, y: 82 };

export function person(g: Ctx, look: Look, facing: Facing, pose: Pose, seed: number) {
    steady(seed);
    const { coat, hair, skin = "#f0c9a0", scarf, style = "messy" } = look;
    const side = facing === "side";
    const up = facing === "up";
    const ph = (pose.step ?? 0) * Math.PI * 2;
    const moving = pose.step !== undefined;
    const swing = moving ? Math.sin(ph) : 0;
    const bob = moving ? Math.abs(Math.cos(ph)) * 2.4 : (pose.breath ?? 0) * 0.9;
    const lean = pose.lean ?? 0;
    const held = pose.sword ?? (pose.throw ? 0 : undefined);
    const cx = FEET.x + (side ? lean : 0);
    const ground = FEET.y;
    const hipY = ground - 12 - bob;
    const neckY = ground - 27 - bob + (up ? -lean * 0.4 : side ? 0 : lean * 0.4);

    // Legs and boots
    const leg = (x0: number, x1: number, lift: number) => {
        pen(g, [[x0, hipY], [(x0 + x1) / 2 + (side ? 1.5 : 0), ground - 6 - lift * 0.6], [x1, ground - 1.5 - lift]], 3.6);
        dot(g, x1 + (side ? 1.8 : 0), ground - 1 - lift, side ? 4.4 : 3.6, 2.4);
    };
    if (side) {
        leg(cx - 1, cx - swing * 8 - 1, moving ? Math.max(0, -Math.cos(ph)) * 4 : 0);
        leg(cx + 1, cx + swing * 8 + 1, moving ? Math.max(0, Math.cos(ph)) * 4 : 0);
    } else {
        leg(cx - 5, cx - 5.5, Math.max(0, swing) * 5);
        leg(cx + 5, cx + 5.5, Math.max(0, -swing) * 5);
    }

    // Sword: the angle runs from the facing direction, clockwise on screen.
    const face = side ? 0 : up ? -Math.PI / 2 : Math.PI / 2;
    const shoulder: Pt = [cx + (side ? 0 : up ? 8 : -8), neckY + 5];
    const drawSword = () => {
        if (held === undefined) return;
        const a = face + held;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const hand: Pt = [shoulder[0] + c * 13, shoulder[1] + 3 + s * 11];
        const at = (along: number, across: number): Pt => [hand[0] + c * along - s * across, hand[1] + s * along + c * across];
        if (!pose.throw) {
            shape(g, [at(3, -3), at(24, -2.6), at(31, 0), at(24, 2.6), at(3, 3)], "#dfe6e4", 2.2, 1, 0);
            pen(g, [at(3, -6.5), at(3, 6.5)], 3.6);
        }
        limb(g, [shoulder, hand], 5, coat);
        dot(g, hand[0], hand[1], 3.4, 3.4, INK);
        dot(g, hand[0], hand[1], 2.2, 2.2, skin);
    };
    const arm = (x: number, sway: number) => {
        const hand: Pt = side ? [x + sway * 8, hipY + 1 - Math.abs(sway) * 1.5] : [x + Math.sign(x - cx) * 4, hipY + 1 + sway * 3];
        limb(g, [[x, neckY + 5], hand], 4.6, coat);
        dot(g, hand[0], hand[1] + 1, 2.7, 2.7, INK);
        dot(g, hand[0], hand[1] + 1, 1.7, 1.7, skin);
    };

    // The scarf's tail trails behind and lags half a beat.
    const tail = () => {
        if (!scarf) return;
        const lag = moving ? Math.sin(ph * 2 - 1) * 3 : (pose.breath ?? 0) * 2;
        const back = side ? -1 : up ? 0.35 : 0.8;
        const reach = moving || held !== undefined ? 19 : 13;
        const drop = moving ? 2 : 9;
        const x = cx + back * 7;
        const y = neckY + 2;
        shape(g, [[x, y - 2], [x + back * reach * 0.55, y + drop * 0.4 - 3 + lag * 0.5], [x + back * reach, y + drop - 3 + lag], [x + back * (reach - 1), y + drop + 4 + lag], [x + back * reach * 0.5, y + drop * 0.5 + 4 + lag * 0.5], [x, y + 4]], scarf, 2, 1, 0);
    };

    if (up) drawSword();
    if (side) { tail(); if (held === undefined) arm(cx + 1, -swing); }
    if (!side && !up) tail();
    if (look.stick) pen(g, [[cx + 15, neckY + 6], [cx + 16, ground]], 3);

    // Coat, flaring at the hem and swinging with the step
    const w = side ? 7.5 : 10;
    const hem = side ? swing * 1.6 : swing * 1.2;
    shape(g, [[cx - w + 1.5, neckY + 1], [cx + w - 1.5, neckY + 1], [cx + w + 2.5 + hem, hipY + 4], [cx + hem * 0.4, hipY + 5.4], [cx - w - 2.5 + hem, hipY + 4]], coat, 2.6, 1, 0.6);
    if (look.apron && !up) shape(g, [[cx - 5, neckY + 7], [cx + 6, neckY + 7], [cx + 7, hipY + 4], [cx - 6, hipY + 4]], "#fbf3dc", 1.6, 1, 0);
    else if (!up) pen(g, [[cx + (side ? 4 : 0), neckY + 6], [cx + (side ? 5 : 0) + hem, hipY + 4]], 1.4);
    if (!side) {
        if (!(held !== undefined && !up)) arm(cx - w, -swing);
        if (!(held !== undefined && up)) arm(cx + w, swing);
    }

    // Head
    const hy = neckY - 11 + (moving ? 0 : (pose.breath ?? 0) * 0.5);
    const hx = cx + (side ? 1.5 + lean * 0.35 : 0);
    if (style === "bun") { shape(g, ring(hx + (side ? -11 : 0), hy - (side ? 6 : 14), 5.5, 5, 10), hair, 2, 1, 0); }
    shape(g, ring(hx, hy, 13, 12, 20), up ? hair : skin, 2.6, 1, 0.5);
    const cap: Pt[] = up
        ? [[hx - 13.5, hy + 5], [hx - 14, hy - 5], [hx - 7, hy - 13], [hx + 2, hy - 14], [hx + 10, hy - 11], [hx + 14, hy - 3], [hx + 13, hy + 6], [hx + 6, hy + 9], [hx, hy + 7], [hx - 7, hy + 9]]
        : side
          ? [[hx - 13, hy + 7], [hx - 14.5, hy - 4], [hx - 8, hy - 13], [hx + 2, hy - 14.5], [hx + 12, hy - 9], [hx + 13, hy - 4], [hx + 6, hy - 6], [hx - 1, hy - 3], [hx - 4, hy + 3], [hx - 8, hy + 8]]
          : [[hx - 14, hy + 3], [hx - 14, hy - 5], [hx - 8, hy - 13], [hx + 1, hy - 14.5], [hx + 10, hy - 11], [hx + 14, hy - 4], [hx + 13.5, hy + 3], [hx + 9.5, hy - 4], [hx + 2, hy - 3], [hx - 3, hy - 6], [hx - 9, hy - 2]];
    if (style === "messy") cap.splice(up ? 3 : 3, 0, [hx - 2, hy - 18], [hx + 1, hy - 14]);
    shape(g, cap, hair, 2, 1, 0);
    if (style === "straw") {
        shape(g, ring(hx, hy - 8, 19, 5, 18), "#e8c676", 2.2, 1, 0);
        shape(g, [[hx - 9, hy - 9], [hx - 7, hy - 17], [hx + 7, hy - 17], [hx + 9, hy - 9]], "#e8c676", 2.2, 1, 0);
        hatch(g, hx - 7, hy - 15, 14, 5, 4, 1);
    }
    // The mayor's hat.
    if (style === "tall") { shape(g, [[hx - 9, hy - 9], [hx - 10, hy - 31], [hx + 10, hy - 31], [hx + 9, hy - 9]], INK, 2, 1, 0); pen(g, [[hx - 9, hy - 13], [hx + 9, hy - 13]], 4, "#f3bf4a"); shape(g, ring(hx, hy - 9, 17, 4, 16), INK, 2, 1, 0); }
    // Winter things: a woolly hat with a bobble, or a very serious pair of ear muffs.
    if (style === "hood") { shape(g, [[hx - 14, hy - 3], [hx - 12, hy - 13], [hx, hy - 18], [hx + 12, hy - 13], [hx + 14, hy - 3]], scarf ?? RED, 2.2, 1, 0); pen(g, [[hx - 14, hy - 4], [hx + 14, hy - 4]], 5.6); pen(g, [[hx - 13, hy - 4], [hx + 13, hy - 4]], 3, "#fbf3dc"); shape(g, ring(hx, hy - 20, 4.6, 4.6, 9), "#fbf3dc", 1.8, 1, 0); }
    if (style === "muffs") { pen(g, [[hx - 13, hy - 2], [hx - 10, hy - 14], [hx, hy - 18], [hx + 10, hy - 14], [hx + 13, hy - 2]], 3.4); for (const x of side ? [hx - 2] : [hx - 14, hx + 14]) shape(g, ring(x, hy + 1, 5.5, 7, 11), "#d9667a", 2.2, 1, 0); }
    if (!up) {
        const ex = side ? [hx + 5.5] : [hx - 4.8, hx + 4.8];
        for (const x of ex) {
            if (pose.hurt) { pen(g, [[x - 2.4, hy - 0.5], [x + 1.8, hy + 3.5]], 1.8); pen(g, [[x + 2, hy - 0.5], [x - 2, hy + 3.5]], 1.8); }
            else dot(g, x, hy + 1.6, 1.8, 2.7);
        }
        if (style === "bun") for (const x of ex) pen(g, [[x - 3, hy - 3], [x + 2, hy - 3.4]], 1.2);
    }
    if (scarf) {
        shape(g, [[cx - w, neckY - 2], [cx + w, neckY - 2], [cx + w + 1, neckY + 4], [cx - w - 1, neckY + 4]], scarf, 2, 1, 0);
        if (up) tail();
    }
    if (!up) drawSword();
    if (side && held === undefined) arm(cx - 1, swing);
}

export const HERO: Look = { coat: "#4d8088", hair: "#6b4530", scarf: RED };
export const FOLK: Record<string, Look> = {
    maren: { coat: "#8d6a96", hair: "#ece5d8", style: "bun", stick: true },
    finn: { coat: "#dd9348", hair: "#e6b54e", skin: "#b57a52", style: "straw", scarf: "#44638e" },
    ossie: { coat: "#a8483c", hair: "#3b3340", skin: "#c98f62", style: "tall", scarf: "#f3bf4a" },
    tamsin: { coat: "#4f8a80", hair: "#b0532f", skin: "#e8b98c", style: "bun", apron: true },
    nell: { coat: "#a5586a", hair: "#8c4b35", skin: "#eec39c", style: "bun", scarf: "#e8e0c8", apron: true },
    pike: { coat: "#51607e", hair: "#d8d4cc", skin: "#c99a74", style: "muffs", scarf: "#8d6a96" },
    bo: { coat: "#e0a13c", hair: "#3a3044", skin: "#a8714c", style: "hood", scarf: "#c8402f" },
    kay: { coat: "#e0b84a", hair: "#b9b4ac", skin: "#d9a87c", style: "messy", scarf: "#4d8088", stick: true },
    odile: { coat: "#5f7fa8", hair: "#3a3044", skin: "#8d5f48", style: "neat", apron: true },
};

/** Every hero animation: a list of poses and how fast it plays. */
export const HERO_MOVES: Record<string, { poses: Pose[]; fps: number; loop?: boolean }> = {
    idle: { poses: [{ breath: 0 }, { breath: 0 }, { breath: 1 }, { breath: 1 }], fps: 3.2 },
    walk: { poses: [0, 1, 2, 3, 4, 5].map((i) => ({ step: i / 6, lean: 1.5 })), fps: 11 },
    slash: { poses: [{ sword: -2.1, lean: -2 }, { sword: -0.7, lean: 4 }, { sword: 0.6, lean: 5 }, { sword: 1.4, lean: 3 }], fps: 17, loop: false },
    skate: { poses: [{ step: 0.12, lean: -4 }, { step: 0.12, lean: -3, breath: 1 }], fps: 5 },
    throw: { poses: [{ throw: true, lean: 4 }], fps: 1 },
    hurt: { poses: [{ hurt: true, lean: -4 }], fps: 1 },
};

/** The brush sweep a sword leaves, drawn facing right. */
export function sweep(g: Ctx, stage: number, seed: number) {
    steady(seed);
    const [from, to] = [[-1.7, -0.2], [-1.5, 0.9], [-0.4, 1.4]][stage];
    const outer: Pt[] = [], inner: Pt[] = [];
    for (let i = 0; i <= 14; i++) {
        const t = i / 14, a = from + (to - from) * t, fat = Math.sin(Math.min(1, t * 1.15) * Math.PI) * 11 + 0.5;
        outer.push([48 + Math.cos(a) * 43, 48 + Math.sin(a) * 40]);
        inner.unshift([48 + Math.cos(a) * (43 - fat), 48 + Math.sin(a) * (40 - fat)]);
    }
    g.globalAlpha = stage === 2 ? 0.5 : 0.92;
    blot(g, [...outer, ...inner], INK);
    g.globalAlpha = stage === 2 ? 0.35 : 0.9;
    for (let k = 0; k < 3; k++) pen(g, outer.slice(3 + k, 12 + k).map(([x, y]) => [48 + (x - 48) * (0.93 - k * 0.055), 48 + (y - 48) * (0.93 - k * 0.055)]), 0.9, "#f8ecd0");
    g.globalAlpha = 1;
}
