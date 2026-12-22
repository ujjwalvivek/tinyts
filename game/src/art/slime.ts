import { dot, pen, shape, steady, type Ctx, type Pt } from "./ink";

/** Feet of the slime inside its 72x64 drawing. */
export const SLIME_FEET = { x: 36, y: 54 };

/** squash: 1 is flat on the ground, -1 is stretched in the air. */
export function slime(g: Ctx, squash: number, mood: "calm" | "angry" | "hurt", seed: number, color = "#8cc0a0") {
    steady(seed);
    const { x, y } = SLIME_FEET;
    const w = 17 * (1 + squash * 0.28);
    const h = 25 * (1 - squash * 0.34);
    const body: Pt[] = [];
    for (let i = 0; i <= 16; i++) {
        const a = Math.PI + (i / 16) * Math.PI;
        const k = 1 + Math.sin(i * 2.1) * 0.035;
        body.push([x + Math.cos(a) * w * k, y - 3 + Math.sin(a) * h * k]);
    }
    body.push([x + w * 1.08, y], [x + w * 0.5, y + 1.6], [x, y + 0.4], [x - w * 0.55, y + 1.8], [x - w * 1.08, y]);
    shape(g, body, color, 2.8, 0.95, 0.8);
    // Lamp oil glows inside, the reason you're after them.
    for (const [dx, dy, r] of [[0.62, 0.2, 2.6], [-0.5, 0.16, 1.9], [0.1, 0.1, 1.6]]) {
        g.globalAlpha = 0.35;
        dot(g, x + w * dx, y - h * dy - 2, r * 2, r * 1.8, "#f3bf4a");
        g.globalAlpha = 1;
        dot(g, x + w * dx, y - h * dy - 2, r, r * 0.9, "#f6c750");
    }
    pen(g, [[x - w * 0.55, y - h * 0.62], [x - w * 0.32, y - h * 0.84]], 2.2, "#f4fff0");
    const ey = y - h * 0.6;
    for (const s of [-1, 1]) {
        const ex = x + s * w * 0.34;
        if (mood === "hurt") { pen(g, [[ex - 2.6, ey - 2], [ex + 2.6, ey + 2]], 1.9); pen(g, [[ex + 2.6, ey - 2], [ex - 2.6, ey + 2]], 1.9); }
        else dot(g, ex, ey, 2, 3 - squash * 0.9);
        if (mood === "angry") pen(g, [[ex - s * 4, ey - 4], [ex + s * 3.6, ey - 7]], 2);
    }
}

export const SLIME_POSES = {
    rest: { squash: 0.12, mood: "calm" }, breathe: { squash: 0.3, mood: "calm" },
    crouch: { squash: 1, mood: "angry" }, leap: { squash: -0.9, mood: "angry" }, fall: { squash: -0.35, mood: "angry" }, land: { squash: 0.85, mood: "angry" },
    hurt: { squash: 0.55, mood: "hurt" },
} as const;
