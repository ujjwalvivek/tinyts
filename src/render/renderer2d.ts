import { vec2, type Vec2 } from "../core/math.js";
import { activeEngine } from "../core/engine.js";
import type { Color } from "./color.js";
import type {
    Renderer,
    SpriteOptions,
    TextOptions,
    FrameBuffer,
    RendererStats,
    PostProcessingConfig,
    BlendMode,
} from "./types.js";
import { preloadDefaultFontFace } from "./font.js";
import type { RendererBackend } from "./types.js";
import { Canvas2DRenderer } from "./rendererCanvas2d.js";

/**
 * Create the renderer: try each backend in order, then Canvas2D.
 * @param canvas - Target canvas element.
 * @param options - Backends to try, canvas manager and post-processing.
 */
export function createRenderer(
    canvas: HTMLCanvasElement,
    options: {
        backends: readonly RendererBackend[];
        post?: PostProcessingConfig;
    },
): Renderer {
    preloadDefaultFontFace();
    const { backends } = options;
    const build = (from: number): Renderer => {
        for (let i = from; i < backends.length; i++) {
            const backend = backends[i];
            try {
                if (!backend.isAvailable()) {
                    console.warn(`[tinyts] ${backend.name} unavailable, trying the next renderer`);
                    continue;
                }
                return backend.create(canvas, () => build(i + 1));
            } catch (err) {
                console.warn(`[tinyts] ${backend.name} init failed:`, err);
            }
        }
        return createCanvas2D(canvas);
    };
    const renderer = build(0);
    renderer.setPostProcessing(options.post);
    return renderer;
}

/**
 * Canvas2D, the last fallback. If a failed GPU renderer left a WebGL context
 * on the canvas, `getContext('2d')` returns null, so a fresh canvas replaces it.
 */
function createCanvas2D(canvas: HTMLCanvasElement): Renderer {
    let target = canvas;
    if (!target.getContext("2d")) {
        target = document.createElement("canvas");
        target.width = canvas.width;
        target.height = canvas.height;
        target.style.cssText = canvas.style.cssText;
        canvas.parentElement?.replaceChild(target, canvas);
    }
    return new Canvas2DRenderer(target);
}

function getRenderer(): Renderer {
    if (!activeEngine?.renderer) {
        throw new Error("Renderer not initialized. Call engineStart first.");
    }
    return activeEngine.renderer;
}

/** Get the currently active renderer. */
export function getActiveRenderer(): Renderer | null {
    return activeEngine?.renderer ?? null;
}

/** Get the underlying rendering context. */
export function getContext(): unknown {
    return getRenderer().getContext();
}

/**
 * Set how following draws blend: `"add"` brightens what's underneath (glows,
 * fire, sparks), `"normal"` covers it. Resets to normal each frame.
 */
export function setBlendMode(mode: BlendMode): void {
    getRenderer().setBlendMode(mode);
}

/** Get per-frame renderer instrumentation counters. */
export function getRendererStats(): RendererStats {
    return getRenderer().getStats();
}

/** Begin a new render frame. */
export function beginFrame(): void {
    getRenderer().begin();
}

/** End the current render frame and flush pending draws. */
export function endFrame(): void {
    getRenderer().end();
}

/** Clear the screen with a color. */
export function clear(color: string | Color): void {
    getRenderer().clear(color);
}

/** Draw a filled rectangle. */
export function drawRect(pos: Vec2, size: Vec2, color: string | Color): void {
    getRenderer().drawRect(pos, size, color);
}

/** Draw a line between two points. */
export function drawLine(
    a: Vec2,
    b: Vec2,
    color: string | Color,
    thickness: number = 1,
): void {
    getRenderer().drawLine(a, b, color, thickness);
}

/** Draw a filled circle. */
export function drawCircle(
    pos: Vec2,
    radius: number,
    color: string | Color,
): void {
    getRenderer().drawCircle(pos, radius, color);
}

/** Draw a sprite or image. */
export function drawSprite(
    image: CanvasImageSource,
    pos: Vec2,
    size?: Vec2,
    options?: SpriteOptions,
): void {
    if (!size) size = imageSourceSize(image);
    getRenderer().drawSprite(image, pos, size, options);
}

/**
 * Tell the renderer that a canvas you draw as a sprite has changed, so the
 * GPU renderers upload it again before its next draw. Call it after drawing
 * into the canvas; Canvas2D always draws the canvas as it is now.
 */
export function refreshTexture(image: CanvasImageSource): void {
    const img = image as { tinytsVersion?: number };
    img.tinytsVersion = (img.tinytsVersion ?? 0) + 1;
}

/** Draw text at a position. */
export function drawText(text: string, pos: Vec2, options?: TextOptions): void {
    getRenderer().drawText(text, pos, options);
}

/** Draw a rectangle outline. */
export function drawRectOutline(
    pos: Vec2,
    size: Vec2,
    color: string | Color,
    thickness: number = 1,
): void {
    getRenderer().drawRectOutline(pos, size, color, thickness);
}

/** Draw a circle outline. */
export function drawCircleOutline(
    pos: Vec2,
    radius: number,
    color: string | Color,
    thickness: number = 1,
): void {
    getRenderer().drawCircleOutline(pos, radius, color, thickness);
}

/** Set the camera translation and zoom. */
export function setRenderTransform(pos: Vec2, zoom: number): void {
    getRenderer().setTransform(pos, zoom);
}

/** Reset the camera transform to default. */
export function resetRenderTransform(): void {
    getRenderer().resetTransform();
}

/** Create an offscreen framebuffer. */
export function createFrameBuffer(width: number, height: number): FrameBuffer {
    return getRenderer().createFrameBuffer(width, height);
}

/** Bind a framebuffer as the render target, or null for the main canvas. */
export function bindFrameBuffer(fb: FrameBuffer | null): void {
    getRenderer().bindFrameBuffer(fb);
}

/** Draw a framebuffer to the screen. */
export function drawFrameBuffer(
    fb: FrameBuffer,
    x: number,
    y: number,
    w: number,
    h: number,
): void {
    getRenderer().drawFrameBuffer(fb, x, y, w, h);
}

function imageSourceSize(image: CanvasImageSource): Vec2 {
    if ("displayWidth" in image && "displayHeight" in image) {
        return vec2(image.displayWidth, image.displayHeight);
    }

    if ("videoWidth" in image && "videoHeight" in image) {
        return vec2(image.videoWidth, image.videoHeight);
    }

    const sized = image as {
        width?: number | SVGAnimatedLength;
        height?: number | SVGAnimatedLength;
    };

    const width =
        typeof sized.width === "number"
            ? sized.width
            : (sized.width?.baseVal.value ?? 0);
    const height =
        typeof sized.height === "number"
            ? sized.height
            : (sized.height?.baseVal.value ?? 0);

    return vec2(width, height);
}
