// @ts-nocheck
import test from "node:test";
import assert from "node:assert/strict";

function createHandlers() {
    const map = new Map();
    return {
        add(type, handler) {
            const set = map.get(type) ?? new Set();
            set.add(handler);
            map.set(type, set);
        },
        remove(type, handler) {
            map.get(type)?.delete(handler);
        },
        dispatch(type, event) {
            for (const handler of map.get(type) ?? []) handler(event);
        },
    };
}

function createFakeContext(canvas) {
    const noop = () => {};
    return new Proxy(
        { canvas },
        {
            get(target, key) {
                if (key in target) return target[key];
                return noop;
            },
            set(target, key, value) {
                target[key] = value;
                return true;
            },
        },
    );
}

function createFakeCanvas() {
    const handlers = createHandlers();
    return {
        width: 0,
        height: 0,
        style: {},
        parentElement: null,
        context: null,
        handlers,
        getContext() {
            if (!this.context) this.context = createFakeContext(this);
            return this.context;
        },
        getBoundingClientRect() {
            return { left: 0, top: 0, width: 320, height: 180 };
        },
        addEventListener(type, handler) {
            handlers.add(type, handler);
        },
        removeEventListener(type, handler) {
            handlers.remove(type, handler);
        },
        focus() {
            globalThis.document.activeElement = this;
        },
        remove() {},
    };
}

function createFakeDom() {
    const canvases = [];
    const windowHandlers = createHandlers();
    const pads = [];
    let lastRaf = null;
    let rafId = 0;
    let now = 0;

    globalThis.window = {
        innerWidth: 320,
        innerHeight: 180,
        devicePixelRatio: 1,
        addEventListener(type, handler) {
            windowHandlers.add(type, handler);
        },
        removeEventListener(type, handler) {
            windowHandlers.remove(type, handler);
        },
    };
    globalThis.document = {
        activeElement: null,
        body: {
            appendChild(el) {
                el.parentElement = this;
            },
        },
        createElement() {
            const canvas = createFakeCanvas();
            canvases.push(canvas);
            return canvas;
        },
    };
    Object.defineProperty(globalThis, "navigator", {
        configurable: true,
        value: {
            getGamepads() {
                return pads;
            },
        },
    });
    globalThis.requestAnimationFrame = (callback) => {
        lastRaf = callback;
        return ++rafId;
    };
    globalThis.cancelAnimationFrame = () => {};
    Object.defineProperty(globalThis, "performance", {
        configurable: true,
        value: { now: () => now },
    });

    return {
        canvases,
        pads,
        window: windowHandlers,
        key(type, code) {
            windowHandlers.dispatch(type, {
                code,
                repeat: false,
                target: canvases[0],
                preventDefault() {},
            });
        },
        mouse(target, type, button = 0) {
            const event = { button, clientX: 0, clientY: 0, preventDefault() {} };
            if (target === "window") windowHandlers.dispatch(type, event);
            else canvases[0].handlers.dispatch(type, event);
        },
        /** Advance the clock by `ms` and run one animation frame. */
        frame(ms) {
            now += ms;
            lastRaf(now);
        },
    };
}

function pad(index, { mapping = "standard", pressed = [], axes = [0, 0, 0, 0] } = {}) {
    const buttons = Array.from({ length: 16 }, (_, i) => ({
        pressed: pressed.includes(i),
        value: pressed.includes(i) ? 1 : 0,
    }));
    return { index, mapping, connected: true, buttons, axes };
}

async function setup(config = {}) {
    const dom = createFakeDom();
    const mod = await import(`../../index.ts?input=${Math.random()}`);
    // Engine state is shared across imports; stop any engine a failed test left.
    mod.engineStop();
    mod.engineStart({ size: { width: 320, height: 180 }, ...config });
    // Let the font promise resolve so the first frame is scheduled.
    await new Promise((resolve) => setTimeout(resolve, 0));
    return { dom, mod };
}

const STEP_MS = 1000 / 60;

test("a press is seen by one fixed step when a frame runs two", async () => {
    const seen = [];
    let renderSaw = null;
    const { dom, mod } = await setup({
        update() {
            seen.push([
                mod.keyPressed("Space"),
                mod.actionPressed("jump"),
                mod.mousePressed(0),
            ]);
        },
        render() {
            renderSaw = mod.keyPressed("Space");
        },
    });
    mod.bindAction("jump", ["Space"]);

    dom.key("keydown", "Space");
    dom.mouse("canvas", "mousedown", 0);
    dom.frame(STEP_MS * 2 + 1);

    assert.equal(mod.stats.fixedSteps, 2);
    assert.deepEqual(seen, [
        [true, true, true],
        [false, false, false],
    ]);
    assert.equal(renderSaw, true, "render still sees the press");
    assert.equal(mod.keyDown("Space"), true);

    seen.length = 0;
    dom.frame(STEP_MS);
    assert.deepEqual(seen, [[false, false, false]]);

    mod.engineStop();
});

test("a press made during a zero-step frame reaches the next step", async () => {
    const seen = [];
    const { dom, mod } = await setup({
        update() {
            seen.push(mod.keyPressed("KeyX"));
        },
    });

    dom.frame(1);
    dom.key("keydown", "KeyX");
    dom.frame(2);
    assert.deepEqual(seen, []);
    dom.frame(STEP_MS);
    assert.deepEqual(seen, [true]);

    mod.engineStop();
});

test("a second idle gamepad does not make buttons flicker", async () => {
    const { dom, mod } = await setup();
    mod.bindAction("fire", ["Gamepad0"]);
    dom.pads.push(pad(0, { pressed: [0] }), pad(1, { mapping: "" }));

    const states = [];
    for (let i = 0; i < 4; i++) {
        dom.frame(STEP_MS);
        states.push([
            mod.gamepadIsDown(0),
            mod.keyReleased("Gamepad0"),
            mod.actionDown("fire"),
        ]);
    }

    assert.deepEqual(states, Array(4).fill([true, false, true]));
    assert.equal(mod.getActiveEngine().inputManager.gamepadIndex, 0);

    mod.engineStop();
});

test("the active gamepad follows the pad that has input", async () => {
    const { dom, mod } = await setup();
    const input = () => mod.getActiveEngine().inputManager;
    dom.pads.push(pad(0), pad(1));

    dom.frame(STEP_MS);
    assert.equal(input().gamepadIndex, 0, "starts on the first standard pad");

    dom.pads[1] = pad(1, { pressed: [3] });
    dom.frame(STEP_MS);
    assert.equal(input().gamepadIndex, 1);
    assert.equal(mod.gamepadIsDown(3), true);

    dom.pads[1] = pad(1);
    dom.pads[0] = pad(0, { pressed: [1] });
    dom.frame(STEP_MS);
    assert.equal(input().gamepadIndex, 0);
    assert.equal(mod.gamepadIsDown(3), false);
    assert.equal(mod.gamepadIsDown(1), true);

    dom.pads.length = 0;
    dom.frame(STEP_MS);
    assert.equal(input().gamepadIndex, -1);
    assert.equal(mod.gamepadIsDown(1), false, "unplugging releases buttons");

    mod.engineStop();
});

test("a mouse button released outside the canvas is let go", async () => {
    const { dom, mod } = await setup();

    dom.mouse("canvas", "mousedown", 0);
    dom.frame(STEP_MS);
    assert.equal(mod.mouseDown(0), true);

    dom.mouse("window", "mouseup", 0);
    assert.equal(mod.mouseDown(0), false);
    assert.equal(mod.mouseReleased(0), true);
    dom.frame(STEP_MS);

    dom.mouse("window", "mouseup", 2);
    assert.equal(mod.mouseReleased(2), false, "a release with no press is ignored");

    mod.engineStop();
});

test("gamepad sticks use a radial dead zone", async () => {
    const { dom, mod } = await setup();
    dom.pads.push(pad(0, { axes: [0.1, 0.1, 0.12, 0.12] }));
    dom.frame(STEP_MS);

    assert.deepEqual(mod.gamepadStick(0), { x: 0, y: 0 });
    assert.deepEqual(mod.gamepadStick(1), { x: 0.12, y: 0.12 });

    mod.engineStop();
});
