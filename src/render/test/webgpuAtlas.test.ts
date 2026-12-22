// @ts-nocheck
import test from "node:test";
import assert from "node:assert/strict";

// A stand-in WebGPU device that accepts every call and logs the ones the
// atlas cares about: uploads, copies into the atlas and submits.
const log = [];
function stub(name) {
    const fn = function () {};
    return new Proxy(fn, {
        get(_t, prop) {
            if (prop === "then") return undefined;
            if (prop === "lost") return new Promise(() => {});
            if (prop === "copyExternalImageToTexture")
                return (src, dst, size) => log.push({ op: "upload", image: src.source, x: dst.origin.x, y: dst.origin.y, w: size.width, premultiplied: dst.premultipliedAlpha });
            if (prop === "createShaderModule") return ({ code }) => { log.push({ op: "shader", code }); return stub("shader"); };
            if (prop === "getMappedRange") return () => new ArrayBuffer(1 << 16);
            if (prop === "submit") return () => log.push({ op: "submit" });
            if (prop === "copyTextureToTexture")
                return (_src, dst) => log.push({ op: "copyFb", x: dst.origin.x, y: dst.origin.y });
            return stub(`${name}.${String(prop)}`);
        },
        apply() {
            return stub(`${name}()`);
        },
    });
}
const device = stub("device");
globalThis.GPUBufferUsage = { INDEX: 1, VERTEX: 2, UNIFORM: 4, STORAGE: 8, COPY_DST: 16, COPY_SRC: 32 };
globalThis.GPUTextureUsage = { TEXTURE_BINDING: 1, COPY_DST: 2, RENDER_ATTACHMENT: 4, COPY_SRC: 8 };
globalThis.GPUShaderStage = { VERTEX: 1, FRAGMENT: 2 };
Object.defineProperty(globalThis.navigator, "gpu", {
    configurable: true,
    value: {
        requestAdapter: async () => ({ requestDevice: async () => device }),
        getPreferredCanvasFormat: () => "rgba8unorm",
    },
});

const { WebGPURenderer } = await import("../rendererWebGPU.ts");

async function makeRenderer(smooth = false) {
    const canvas = { width: 400, height: 300, style: { imageRendering: smooth ? "auto" : "pixelated" }, getContext: () => stub("context") };
    const r = new WebGPURenderer(canvas, () => assert.fail("fell back"));
    for (let i = 0; i < 20 && !r.ready; i++) await new Promise((res) => setTimeout(res, 0));
    assert.equal(r.ready, true);
    return r;
}
const img = (n) => ({ width: 300, height: 300, n });
const pos = { x: 0, y: 0 };

test("a full WebGPU atlas starts over instead of drawing white", async () => {
    log.length = 0;
    const warn = console.warn;
    const warnings = [];
    console.warn = (m) => warnings.push(String(m));
    try {
        const r = await makeRenderer();
        // 2048x2048 holds 36 images of 300x300; draw 80, a new one each frame.
        for (let i = 0; i < 80; i++) {
            r.begin();
            r.drawSprite(img(i), pos);
            r.end();
        }
        const uploads = log.filter((e) => e.op === "upload");
        assert.equal(uploads.length, 80, "every image got space");
        assert.deepEqual(warnings.filter((w) => /atlas full/.test(w)), []);
        // Whatever was queued before a clear is submitted before the atlas is overwritten.
        const firstReuse = log.findIndex((e, i) => e.op === "upload" && i > 0 && e.x === 2 && e.y === 0 && log.slice(0, i).some((p) => p.op === "upload" && p.x === 2 && p.y === 0));
        assert.ok(firstReuse > 0, "the atlas was reused");
        assert.equal(log[firstReuse - 1].op, "submit");
    } finally {
        console.warn = warn;
    }
});

test("an image drawn again after a clear is uploaded again", async () => {
    log.length = 0;
    const r = await makeRenderer();
    const keep = img("keep");
    for (let i = 0; i < 50; i++) {
        r.begin();
        r.drawSprite(keep, pos);
        r.drawSprite(img(i), pos);
        r.end();
    }
    const keepUploads = log.filter((e) => e.op === "upload" && e.image === keep).length;
    assert.ok(keepUploads >= 2, `kept image uploaded ${keepUploads} times`);
});

test("framebuffers get their space and pixels back after a clear", async () => {
    log.length = 0;
    const r = await makeRenderer();
    const fb = r.createFrameBuffer(64, 64);
    r.begin();
    r.bindFrameBuffer(fb);
    r.drawRect({ x: 0, y: 0 }, { x: 64, y: 64 }, "#ff0000");
    r.bindFrameBuffer(null);
    r.end();
    const before = log.filter((e) => e.op === "copyFb").length;
    for (let i = 0; i < 40; i++) {
        r.begin();
        r.drawSprite(img(i), pos);
        r.drawFrameBuffer(fb, 0, 0, 64, 64);
        r.end();
    }
    assert.ok(log.filter((e) => e.op === "copyFb").length > before, "framebuffer copied into the new atlas");
});

test("a frame that needs more than the atlas holds clears once and warns once", async () => {
    log.length = 0;
    const warn = console.warn;
    const warnings = [];
    console.warn = (m) => warnings.push(String(m));
    try {
        const r = await makeRenderer();
        r.begin();
        for (let i = 0; i < 100; i++) r.drawSprite(img(i), pos);
        r.end();
        assert.equal(warnings.filter((w) => /atlas full/.test(w)).length, 1);
        // 36 fit, one clear, 36 more, the rest draw white.
        assert.equal(log.filter((e) => e.op === "upload").length, 72);
    } finally {
        console.warn = warn;
    }
});

test("refreshTexture() uploads a changed canvas again, after earlier draws are submitted", async () => {
    const { refreshTexture } = await import("../../index.ts");
    log.length = 0;
    const r = await makeRenderer();
    const canvas = { width: 32, height: 32 };
    r.begin();
    r.drawSprite(canvas, pos);
    r.end();
    r.begin();
    r.drawSprite(canvas, pos); // unchanged: no upload
    refreshTexture(canvas);
    r.drawSprite(canvas, pos);
    r.end();
    const uploads = log.map((e, i) => ({ e, i })).filter(({ e }) => e.op === "upload" && e.image === canvas);
    assert.equal(uploads.length, 2);
    assert.equal(uploads[1].e.x, uploads[0].e.x, "same spot in the atlas");
    assert.equal(log[uploads[1].i - 1].op, "submit");
});

test("smoothing never reads the gap around an image in the atlas", async () => {
    log.length = 0;
    await makeRenderer(true);
    const { code } = log.find((e) => e.op === "shader" && e.code.includes("texture_2d<f32>") && e.code.includes("SMOOTH"));
    assert.match(code, /const SMOOTH = true;/);
    // The one sample from the atlas is held between the middles of the image's edge texels.
    const samples = code.match(/textureSample\(atlas, samp, ([\w.]+)\)/g);
    assert.deepEqual(samples, ["textureSample(atlas, samp, uv)"]);
    assert.match(code, /clamp\(input\.uv, input\.edge\.xy, input\.edge\.zw\), SMOOTH\)/);
    assert.match(code, /vec2f\(0\.5\) \/ vec2f\(textureDimensions\(atlas\)\)/);
});

test("a refreshed canvas is premultiplied like its first upload", async () => {
    const { refreshTexture } = await import("../../index.ts");
    for (const smooth of [true, false]) {
        const r = await makeRenderer(smooth);
        log.length = 0;
        const canvas = { width: 32, height: 32 };
        r.begin();
        r.drawSprite(canvas, pos);
        refreshTexture(canvas);
        r.drawSprite(canvas, pos);
        r.end();
        const flags = log.filter((e) => e.op === "upload" && e.image === canvas).map((e) => !!e.premultiplied);
        assert.deepEqual(flags, [smooth, smooth]);
    }
});
