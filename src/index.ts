/**
 * tinyts: the engine with every renderer. `engineStart` tries WebGPU, then
 * WebGL2, then Canvas2D. For a smaller bundle, import from
 * `@ujjwalvivek/tinyts/core` and add only the renderers a game needs.
 * @module
 */
export * from "./core.js";
export { engineStart } from "./defaultEngine.js";
export { webgl2Renderer } from "./render/rendererWebGL2.js";
export { webgpuRenderer } from "./render/rendererWebGPU.js";
