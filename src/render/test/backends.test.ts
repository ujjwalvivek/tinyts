// @ts-nocheck
import test from "node:test";
import assert from "node:assert/strict";
import { Canvas2DRenderer } from "../rendererCanvas2d.ts";

function fake2D(canvas) {
    return new Proxy(
        { canvas },
        {
            get: (t, k) => (k in t ? t[k] : () => {}),
            set: (t, k, v) => ((t[k] = v), true),
        },
    );
}

function setupDom() {
    const body = { appendChild(el) { el.parentElement = body; } };
    let raf = null;
    globalThis.window = {
        innerWidth: 320,
        innerHeight: 180,
        devicePixelRatio: 1,
        addEventListener() {},
        removeEventListener() {},
    };
    globalThis.document = {
        body,
        activeElement: null,
        createElement: () => ({
            width: 0,
            height: 0,
            style: {},
            parentElement: null,
            ctx: null,
            getContext(type) {
                if (type !== "2d") return null;
                return (this.ctx ??= fake2D(this));
            },
            getBoundingClientRect: () => ({ left: 0, top: 0, width: 320, height: 180 }),
            addEventListener() {},
            removeEventListener() {},
            remove() { this.removed = true; },
        }),
    };
    Object.defineProperty(globalThis, "navigator", {
        configurable: true,
        value: { getGamepads: () => [] },
    });
    globalThis.requestAnimationFrame = (cb) => ((raf = cb), 1);
    globalThis.cancelAnimationFrame = () => {};
    Object.defineProperty(globalThis, "performance", { configurable: true, value: { now: () => 0 } });
    return { frame: (t) => raf?.(t) };
}

/** A stand-in GPU renderer: a Canvas2D renderer that reports another type. */
function fakeBackend(mod, name, { available = true, fails = false, log }) {
    return {
        name,
        isAvailable: () => (log.push(`check ${name}`), available),
        create(canvas, next) {
            log.push(`create ${name}`);
            if (fails) throw new Error(`${name} broke`);
            const r = new Canvas2DRenderer(canvas);
            Object.defineProperty(r, "type", { value: name });
            r.next = next;
            return r;
        },
    };
}

async function load() {
    const mod = await import(`../../index.ts?b=${Math.random()}`);
    mod.engineStop();
    return mod;
}

function quietly(fn) {
    const warn = console.warn;
    const warnings = [];
    console.warn = (...a) => warnings.push(a.join(" "));
    try {
        return [fn(), warnings];
    } finally {
        console.warn = warn;
    }
}

test("renderers are tried in order and Canvas2D comes last", async () => {
    setupDom();
    const mod = await load();
    const log = [];
    const [engine, warnings] = quietly(() =>
        mod.engineStart({
            size: { width: 320, height: 180 },
            renderers: [
                fakeBackend(mod, "missing", { available: false, log }),
                fakeBackend(mod, "broken", { fails: true, log }),
                fakeBackend(mod, "works", { log }),
                fakeBackend(mod, "never", { log }),
            ],
        }),
    );

    assert.equal(engine.renderer.type, "works");
    assert.deepEqual(log, ["check missing", "check broken", "create broken", "check works", "create works"]);
    assert.equal(warnings.length, 2);
    assert.equal(engine.overlayCanvas, null, "no separate text canvas any more");
    mod.engineStop();
});

test("a backend's next() builds the rest of the chain", async () => {
    setupDom();
    const mod = await load();
    const log = [];
    const engine = mod.engineStart({
        size: { width: 320, height: 180 },
        renderers: [fakeBackend(mod, "first", { log }), fakeBackend(mod, "second", { log })],
    });
    const later = engine.renderer.next();
    assert.equal(later.type, "second");
    assert.deepEqual(log, ["check first", "create first", "check second", "create second"]);
    mod.engineStop();
});

test("WebGPU falls back to the next renderer when it can't start", async () => {
    setupDom();
    navigator.gpu = { requestAdapter: async () => null };
    const mod = await load();
    const log = [];
    const [engine, warnings] = quietly(() =>
        mod.engineStart({
            size: { width: 320, height: 180 },
            renderers: [mod.webgpuRenderer, fakeBackend(mod, "after", { log })],
        }),
    );
    await new Promise((r) => setTimeout(r, 10));
    assert.ok(warnings.some((w) => w.includes("WebGPU renderer unavailable")), warnings.join("; "));
    assert.deepEqual(log, ["check after", "create after"]);
    // The WebGPU renderer now forwards to the next one in the list.
    assert.equal(engine.renderer.type, "after");
    assert.equal(engine.renderer.getContext().canvas, engine.canvasManager.canvas);
    mod.engineStop();
});

test("an empty list, or no GPU at all, gives Canvas2D with no overlay", async () => {
    setupDom();
    const mod = await load();
    const engine = mod.engineStart({ size: { width: 320, height: 180 }, renderers: [] });
    assert.equal(engine.renderer.type, "canvas2d");
    assert.equal(engine.overlayCanvas, null);
    mod.engineStop();

    // Default import: WebGPU missing, WebGL2 missing (no webgl2 context) -> Canvas2D.
    const [def, warnings] = quietly(() => mod.engineStart({ size: { width: 320, height: 180 } }));
    assert.equal(def.renderer.type, "canvas2d");
    assert.deepEqual(def.config.renderers.map((r) => r.name), ["webgpu", "webgl2"]);
    assert.equal(warnings.length, 2);
    mod.engineStop();
});

test("default import maps the webgl and webgpu flags", async () => {
    setupDom();
    const mod = await load();
    const names = (config) => {
        const [engine] = quietly(() => mod.engineStart({ size: { width: 320, height: 180 }, ...config }));
        const list = engine.config.renderers.map((r) => r.name);
        mod.engineStop();
        return list;
    };
    assert.deepEqual(names({}), ["webgpu", "webgl2"]);
    assert.deepEqual(names({ webgpu: true }), ["webgpu", "webgl2"]);
    assert.deepEqual(names({ webgl: true }), ["webgl2"]);
    assert.deepEqual(names({ webgl: false }), []);
    assert.deepEqual(names({ webgl: true, renderers: [mod.webgpuRenderer] }), ["webgpu"]);
});

test("the core entry has no GPU renderers and warns about the flags", async () => {
    setupDom();
    const core = await import(`../../core.ts?c=${Math.random()}`);
    core.engineStop();
    assert.equal(core.webgl2Renderer, undefined);
    assert.equal(core.webgpuRenderer, undefined);

    const [engine, warnings] = quietly(() => core.engineStart({ size: { width: 320, height: 180 }, webgl: true }));
    assert.equal(engine.renderer.type, "canvas2d");
    assert.match(warnings[0], /renderers/);
    core.engineStop();
});
