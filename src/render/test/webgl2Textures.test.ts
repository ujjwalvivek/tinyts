// @ts-nocheck
import test from "node:test";
import assert from "node:assert/strict";

// A stand-in WebGL2 context that remembers which texture each draw used and
// which texture settings were asked for.
function makeCanvas(imageRendering) {
    const draws = [], params = [], stores = [], uniforms = [];
    let bound = null, next = 0;
    const known = {
        createTexture: () => ({ id: next++ }),
        bindTexture: (_t, tex) => (bound = tex),
        texImage2D: (...a) => { if (bound && a.length === 6) bound.image = a[5]; },
        texParameteri: (_t, name, value) => params.push([name, value]),
        pixelStorei: (name, value) => stores.push([name, value]),
        uniform1i: (at, value) => uniforms.push([at, value]),
        getUniformLocation: (_p, name) => name,
        drawElements: () => draws.push(bound.image),
        getShaderParameter: () => true,
        getProgramParameter: () => true,
        getExtension: () => null,
        createShader: () => ({}), createProgram: () => ({}), createBuffer: () => ({}), createVertexArray: () => ({}), createFramebuffer: () => ({}),
    };
    const gl = new Proxy(known, { get: (t, k) => t[k] ?? (/^[A-Z0-9_]+$/.test(String(k)) ? String(k) : () => {}) });
    return { canvas: { width: 320, height: 180, style: { imageRendering }, getContext: () => gl, addEventListener() {}, removeEventListener() {} }, draws, params, stores, uniforms };
}
const { WebGL2Renderer } = await import("../rendererWebGL2.ts");
const at = { x: 0, y: 0 };
const image = (name) => ({ name, width: 16, height: 16 });

test("a new image doesn't replace the texture of sprites already queued", () => {
    const { canvas, draws } = makeCanvas("pixelated");
    const r = new WebGL2Renderer(canvas);
    const [a, b] = [image("a"), image("b")];
    r.begin();
    r.drawSprite(a, at);
    r.drawSprite(b, at);
    r.end();
    assert.deepEqual(draws.map((i) => i?.name), ["a", "b"]);
});
