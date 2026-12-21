/**
 * tinyts: the engine with every renderer. `engineStart` tries WebGPU, then
 * WebGL2, then Canvas2D. For a smaller bundle, import from
 * `@ujjwalvivek/tinyts/core` and add only the renderers a game needs.
 * @module
 */
export * from "./core";
export { engineStart } from "./defaultEngine";
export { webgl2Renderer } from "./render/rendererWebGL2";
export { webgpuRenderer } from "./render/rendererWebGPU";
