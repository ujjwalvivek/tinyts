import {
    engineStart as startWithRenderers,
    type Engine,
    type EngineConfig,
} from "./core/engine.js";
import type { RendererBackend } from "./render/types.js";
import { webgl2Renderer } from "./render/rendererWebGL2.js";
import { webgpuRenderer } from "./render/rendererWebGPU.js";

/**
 * Create and start the engine, with every renderer included: WebGPU first,
 * then WebGL2, then Canvas2D. Returns the existing instance if already running.
 *
 * `webgl: true` tries WebGL2 only, `webgl: false` uses Canvas2D, and an explicit
 * `renderers` list wins over both. For a smaller bundle, import `engineStart`
 * from `@ujjwalvivek/tinyts/core` and pass only the renderers the game needs.
 *
 * @example
 * ```ts
 * const engine = engineStart({
 *   size: { width: 320, height: 240 },
 *   update(dt) {},
 *   render(alpha) {},
 * });
 * ```
 */
export function engineStart(config: EngineConfig): Engine {
    return startWithRenderers(
        config.renderers ? config : { ...config, renderers: defaultRenderers(config) },
    );
}

function defaultRenderers(config: EngineConfig): RendererBackend[] {
    if (config.webgpu) return [webgpuRenderer, webgl2Renderer];
    if (config.webgl === true) return [webgl2Renderer];
    if (config.webgl === false) return [];
    return [webgpuRenderer, webgl2Renderer];
}
