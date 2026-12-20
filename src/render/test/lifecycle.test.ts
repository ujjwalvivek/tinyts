// @ts-nocheck
import test from "node:test";
import assert from "node:assert/strict";

/** Fake WebGL2 context that counts live GL objects and lost contexts. */
function createFakeGL(stats) {
    stats.contexts++;
    const live = stats.live;
    return new Proxy(
        {},
        {
            get(_target, key) {
                if (typeof key !== "string") return undefined;
                if (/^[A-Z0-9_]+$/.test(key)) return 1;
                if (key.startsWith("create")) {
                    return () => {
                        const obj = { kind: key.slice(6) };
                        live.add(obj);
                        return obj;
                    };
                }
                if (key.startsWith("delete")) return (obj) => live.delete(obj);
                if (key === "getShaderParameter" || key === "getProgramParameter") {
                    return () => true;
                }
                if (key === "getExtension") {
                    return (name) =>
                        name === "WEBGL_lose_context"
                            ? { loseContext: () => stats.lost++ }
                            : null;
                }
                if (key === "getUniformLocation") return () => ({});
                if (key === "isEnabled") return () => false;
                return () => {};
            },
        },
    );
}

function createFake2D(canvas) {
    return new Proxy(
        { canvas },
        {
            get: (target, key) => (key in target ? target[key] : () => {}),
            set: (target, key, value) => ((target[key] = value), true),
        },
    );
}

function createFakeDom() {
    const listeners = new Map();
    const stats = { contexts: 0, lost: 0, live: new Set(), canvases: new Set() };
    let lastRaf = null;

    const body = {
        appendChild(el) {
            el.parentElement = body;
            stats.canvases.add(el);
        },
    };

    function createCanvas() {
        const canvas = {
            width: 0,
            height: 0,
            style: {},
            parentElement: null,
            ctx: null,
            getContext(type) {
                if (!this.ctx) {
                    this.ctx = type === "webgl2" ? createFakeGL(stats) : createFake2D(this);
                }
                return this.ctx;
            },
            getBoundingClientRect: () => ({ left: 0, top: 0, width: 320, height: 180 }),
            addEventListener() {},
            removeEventListener() {},
            focus() {},
            remove() {
                stats.canvases.delete(this);
            },
        };
        return canvas;
    }

    globalThis.window = {
        innerWidth: 320,
        innerHeight: 180,
        devicePixelRatio: 1,
        addEventListener(type, fn) {
            listeners.set(fn, type);
        },
        removeEventListener(_type, fn) {
            listeners.delete(fn);
        },
    };
    globalThis.document = { body, activeElement: null, createElement: createCanvas };
    Object.defineProperty(globalThis, "navigator", {
        configurable: true,
        value: { getGamepads: () => [] },
    });
    globalThis.requestAnimationFrame = (cb) => {
        lastRaf = cb;
        return 1;
    };
    globalThis.cancelAnimationFrame = () => {};
    Object.defineProperty(globalThis, "performance", {
        configurable: true,
        value: { now: () => 0 },
    });

    return { listeners, stats, frame: (now) => lastRaf?.(now) };
}

test("start/stop cycles leave no window listeners or canvases behind", async () => {
    const dom = createFakeDom();
    const mod = await import(`../../index.ts?life=${Math.random()}`);
    mod.engineStop();

    for (let i = 0; i < 20; i++) {
        mod.engineStart({ size: { width: 320, height: 180 } });
        mod.engineStop();
    }

    assert.equal(dom.listeners.size, 0, [...dom.listeners.values()].join(","));
    assert.equal(dom.stats.canvases.size, 0);
});

test("engineStop frees every WebGL2 object and loses every context", async () => {
    const dom = createFakeDom();
    const mod = await import(`../../index.ts?gl=${Math.random()}`);
    mod.engineStop();

    for (let i = 0; i < 20; i++) {
        mod.engineStart({
            size: { width: 320, height: 180 },
            webgl: true,
            render() {
                const fb = mod.createFrameBuffer(16, 16);
                mod.bindFrameBuffer(fb);
                mod.drawSprite({ width: 8, height: 8 }, mod.vec2(0, 0), mod.vec2(8, 8));
                mod.bindFrameBuffer(null);
            },
        });
        assert.equal(mod.getActiveRenderer().type, "webgl2");
        await new Promise((resolve) => setTimeout(resolve, 0));
        dom.frame(16);
        mod.engineStop();
    }

    assert.equal(dom.stats.live.size, 0, [...dom.stats.live].map((o) => o.kind).join(","));
    // One probe context and one real context per start, all lost.
    assert.equal(dom.stats.contexts, 40);
    assert.equal(dom.stats.lost, 40);
});

test("the default font face uses only the embedded copy", async () => {
    const appended = [];
    globalThis.document = {
        head: { appendChild: (el) => appended.push(el) },
        createElement: () => ({ setAttribute() {}, textContent: "" }),
    };
    const font = await import(`../font.ts?font=${Math.random()}`);
    font.ensureDefaultFontFace();

    const css = appended[0].textContent;
    const urls = css.match(/url\(/g) ?? [];
    assert.equal(urls.length, 1);
    assert.match(css, /url\("data:font\/woff2;base64,/);
});

function fakeVoice(mod, loop = false) {
    const node = { stop() {}, disconnect() {}, onended: null };
    const handle = { _done: false, _voice: null };
    const ctx = { currentTime: 0 };
    return new mod.Voice(ctx, node, { disconnect() {} }, { disconnect() {} }, handle, "sfx", "", loop);
}

test("the voice limit holds during a burst, and stopped voices leave the list", async () => {
    const mod = await import("../../index.ts");
    const mgr = new mod.AudioManager();
    mgr.maxVoices = 4;

    const voices = [];
    for (let i = 0; i < 12; i++) {
        const v = fakeVoice(mod);
        voices.push(v);
        mgr._addVoice(v);
    }
    assert.equal(mgr.activeVoiceCount, 4);
    assert.deepEqual(
        voices.map((v) => v.handle._done),
        [...Array(8).fill(true), ...Array(4).fill(false)],
        "the oldest playing voices were stolen, each once",
    );

    voices[10].stop();
    assert.equal(mgr.activeVoiceCount, 3);

    const tagged = new mod.Voice(
        { currentTime: 0 },
        { stop() {}, disconnect() {} },
        { disconnect() {} },
        { disconnect() {} },
        { _done: false, _voice: null },
        "sfx",
        "boom",
        false,
    );
    mgr._addVoice(tagged);
    mgr._addVoice(fakeVoice(mod));
    assert.equal(mgr.activeVoiceCount, 4, "adding a fifth stole one");
    mgr.stopSoundsWithTag("boom");
    assert.equal(mgr.activeVoiceCount, 3);
    assert.equal(tagged.handle._done, true);
});

test("colour strings: hsl parses, the cache is capped, unknown strings warn once", async () => {
    delete globalThis.document;
    const { Color } = await import("../../index.ts");

    assert.equal(Color.fromHex("hsl(120, 100%, 50%)").toHex(), "#00ff00");
    assert.equal(Color.fromHex("hsla(0, 100%, 50%, 0.5)").a, 0.5);
    assert.equal(Color.fromHex("rgb(255, 128, 0)").toHex(), "#ff8000");
    assert.equal(Color.fromHex("ff0000").toHex(), "#ff0000");

    for (let i = 0; i < 2000; i++) Color.fromHex(`rgba(${i % 256},0,0,0.5)`);
    assert.ok(Color.hexCache.size <= 512, `cache size ${Color.hexCache.size}`);

    const warn = console.warn;
    let warnings = 0;
    console.warn = () => warnings++;
    try {
        Color.fromHex("not-a-colour");
        Color.fromHex("also-not-a-colour");
    } finally {
        console.warn = warn;
    }
    assert.equal(warnings, 1);
});
