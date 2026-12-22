import type { EmitterConfig } from "../fx/particles.js";
import { Vec2 } from "../core/math.js";

/**
 * Preset helper functions that return EmitterConfig objects.
 *
 * Each preset is tuned to read well at game scale on every renderer.
 * Call one and spread in your own overrides:
 *
 *   system.addEmitter(fx.explosion({ pos: myPos, startColor: '#8cf' }));
 *
 * All presets respect `pos` from the overrides - you must provide it.
 * Continuous ones (fire, smoke, rain, snow…) keep emitting until you call
 * `emitter.stop()`; bursts (explosion, sparks, pickup…) end on their own.
 */

const UP = -Math.PI / 2;
const DOWN = Math.PI / 2;

// ─── Explosion ──────────────────────────────────────────────────────────────

/** Bright fireball: glowing core that fades to orange and out. */
export function explosion(overrides?: Partial<EmitterConfig>): EmitterConfig {
    return {
        count: [36, 48],
        life: [0.5, 1.0],
        speed: [60, 280],
        size: [16, 30],
        sizeEnd: [4, 8],
        shape: "glow",
        startColor: "#ffe08a",
        endColor: "rgba(200,40,10,0)",
        damping: 0.92,
        additive: true,
        ...overrides,
    };
}

// ─── Smoke ──────────────────────────────────────────────────────────────────

/** Soft grey puffs that rise, spread and fade. */
export function smoke(overrides?: Partial<EmitterConfig>): EmitterConfig {
    return {
        rate: 9,
        life: [1.4, 2.6],
        speed: [8, 26],
        size: [14, 22],
        sizeEnd: [34, 52],
        shape: "glow",
        angle: UP,
        spread: 0.9,
        startColor: "rgba(150,150,168,0.55)",
        endColor: "rgba(80,80,96,0)",
        gravity: new Vec2(6, -26),
        damping: 0.98,
        ...overrides,
    };
}

// ─── Fire ───────────────────────────────────────────────────────────────────

/** Continuous flame: yellow glow at the base, red tips rising. */
export function fire(overrides?: Partial<EmitterConfig>): EmitterConfig {
    return {
        rate: 60,
        life: [0.5, 1.0],
        speed: [30, 90],
        size: [14, 26],
        sizeEnd: [3, 6],
        shape: "glow",
        angle: UP,
        spread: 0.7,
        area: new Vec2(14, 2),
        startColor: "#ffd35c",
        endColor: "rgba(255,50,20,0)",
        gravity: new Vec2(0, -130),
        damping: 0.95,
        additive: true,
        ...overrides,
    };
}

// ─── Spark Burst ────────────────────────────────────────────────────────────

/** Hot metal sparks that fly out and fall. */
export function sparkBurst(overrides?: Partial<EmitterConfig>): EmitterConfig {
    return {
        count: [16, 24],
        life: [0.4, 0.8],
        speed: [180, 420],
        size: [3, 5],
        sizeEnd: [1, 2],
        shape: "streak",
        startColor: "#fff7cc",
        endColor: "rgba(255,150,30,0)",
        gravity: new Vec2(0, 520),
        damping: 0.95,
        additive: true,
        ...overrides,
    };
}

// ─── Rain ───────────────────────────────────────────────────────────────────

/** Rain across `area` (default 480 wide). Place `pos` above the screen. */
export function rain(overrides?: Partial<EmitterConfig>): EmitterConfig {
    return {
        rate: 140,
        life: [0.7, 1.0],
        speed: [520, 640],
        size: [4, 6],
        sizeEnd: [4, 6],
        shape: "streak",
        angle: DOWN + 0.12,
        spread: 0.04,
        area: new Vec2(480, 0),
        startColor: "rgba(170,200,255,0.75)",
        endColor: "rgba(170,200,255,0.35)",
        damping: 1,
        ...overrides,
    };
}

// ─── Confetti ───────────────────────────────────────────────────────────────

/** Party burst of spinning paper, falling with drag. Add one per colour. */
export function confetti(overrides?: Partial<EmitterConfig>): EmitterConfig {
    return {
        count: [24, 32],
        life: [1.4, 2.4],
        speed: [160, 360],
        angle: UP,
        spread: 1.4,
        size: [4, 7],
        sizeEnd: [4, 7],
        rotation: [0, Math.PI * 2],
        angularVel: [-12, 12],
        startColor: "#ff5c8a",
        endColor: "rgba(255,92,138,0)",
        gravity: new Vec2(0, 300),
        damping: 0.96,
        ...overrides,
    };
}

// ─── Trail ──────────────────────────────────────────────────────────────────

/** Glowing trail; attach `pos` to a moving object with a getter. */
export function trail(overrides?: Partial<EmitterConfig>): EmitterConfig {
    return {
        rate: 70,
        life: [0.25, 0.5],
        speed: [0, 8],
        size: [8, 12],
        sizeEnd: [0, 1],
        shape: "glow",
        startColor: "#8fd3ff",
        endColor: "rgba(110,80,255,0)",
        damping: 0.95,
        additive: true,
        ...overrides,
    };
}

// ─── Dust / Footsteps ───────────────────────────────────────────────────────

/** Puff kicked up on landing or walking; spreads along the ground. */
export function dust(overrides?: Partial<EmitterConfig>): EmitterConfig {
    return {
        count: [10, 14],
        life: [0.5, 0.9],
        speed: [30, 80],
        size: [8, 12],
        sizeEnd: [18, 26],
        shape: "glow",
        angle: UP,
        spread: Math.PI * 0.9,
        startColor: "rgba(205,190,165,0.8)",
        endColor: "rgba(205,190,165,0)",
        gravity: new Vec2(0, -10),
        damping: 0.9,
        ...overrides,
    };
}

// ─── Bubble ─────────────────────────────────────────────────────────────────

/** Rising underwater bubbles. */
export function bubble(overrides?: Partial<EmitterConfig>): EmitterConfig {
    return {
        rate: 7,
        life: [1.6, 2.6],
        speed: [14, 30],
        angle: UP,
        spread: 0.5,
        area: new Vec2(30, 0),
        size: [5, 10],
        sizeEnd: [7, 12],
        shape: "glow",
        startColor: "rgba(190,230,255,0.7)",
        endColor: "rgba(190,230,255,0)",
        gravity: new Vec2(0, -24),
        damping: 0.98,
        additive: true,
        ...overrides,
    };
}

// ─── Portal ─────────────────────────────────────────────────────────────────

/** Purple energy rising out of a ring. */
export function portal(overrides?: Partial<EmitterConfig>): EmitterConfig {
    return {
        rate: 60,
        life: [0.6, 1.1],
        speed: [10, 40],
        angle: UP,
        spread: 0.6,
        area: new Vec2(40, 8),
        size: [8, 14],
        sizeEnd: [0, 2],
        shape: "glow",
        startColor: "#c49bff",
        endColor: "rgba(90,40,220,0)",
        gravity: new Vec2(0, -50),
        damping: 0.96,
        additive: true,
        ...overrides,
    };
}

// ─── Magic Sparkle ──────────────────────────────────────────────────────────

/** Twinkles around a spot: pickups, spells, buffs. */
export function magicSparkle(
    overrides?: Partial<EmitterConfig>,
): EmitterConfig {
    return {
        count: [18, 26],
        life: [0.6, 1.2],
        speed: [10, 50],
        area: new Vec2(28, 28),
        size: [6, 12],
        sizeEnd: [0, 1],
        shape: "glow",
        startColor: "#ffffff",
        endColor: "rgba(140,200,255,0)",
        gravity: new Vec2(0, -30),
        damping: 0.94,
        additive: true,
        ...overrides,
    };
}

// ─── Snow ───────────────────────────────────────────────────────────────────

/** Slow snowfall across `area` (default 480 wide). Place `pos` above the screen. */
export function snow(overrides?: Partial<EmitterConfig>): EmitterConfig {
    return {
        rate: 40,
        life: [4, 6],
        speed: [10, 30],
        angle: DOWN,
        spread: 0.8,
        area: new Vec2(480, 0),
        size: [3, 6],
        sizeEnd: [3, 6],
        shape: "glow",
        startColor: "rgba(255,255,255,0.95)",
        endColor: "rgba(255,255,255,0.5)",
        gravity: new Vec2(4, 18),
        damping: 0.99,
        ...overrides,
    };
}

// ─── Pickup ─────────────────────────────────────────────────────────────────

/** Golden ring of light when something is collected. */
export function pickup(overrides?: Partial<EmitterConfig>): EmitterConfig {
    return {
        count: [16, 20],
        life: [0.35, 0.6],
        speed: [120, 180],
        size: [8, 12],
        sizeEnd: [0, 1],
        shape: "glow",
        startColor: "#fff2a8",
        endColor: "rgba(255,190,40,0)",
        damping: 0.9,
        additive: true,
        ...overrides,
    };
}
