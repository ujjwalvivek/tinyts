// @ts-nocheck
import test from "node:test";
import assert from "node:assert/strict";

function element(extra = {}) {
    return {
        style: {},
        children: [],
        parentElement: null,
        clientWidth: 0,
        clientHeight: 0,
        computed: {},
        appendChild(el) {
            el.parentElement = this;
            this.children.push(el);
        },
        ...extra,
    };
}

function setupDom({ innerWidth = 1280, innerHeight = 720 } = {}) {
    const windowListeners = new Set();
    const observers = [];
    const body = element();

    globalThis.window = {
        innerWidth,
        innerHeight,
        devicePixelRatio: 1,
        addEventListener(_type, fn) {
            windowListeners.add(fn);
        },
        removeEventListener(_type, fn) {
            windowListeners.delete(fn);
        },
    };
    globalThis.document = {
        body,
        createElement: () =>
            element({
                width: 0,
                height: 0,
                getContext: () => null,
                remove() {
                    this.parentElement = null;
                },
            }),
    };
    globalThis.getComputedStyle = (el) => ({ position: "static", ...el.computed });
    globalThis.ResizeObserver = class {
        constructor(cb) {
            this.cb = cb;
            this.targets = new Set();
            observers.push(this);
        }
        observe(el) {
            this.targets.add(el);
        }
        disconnect() {
            this.targets.clear();
        }
    };

    return {
        body,
        windowListeners,
        observers,
        /** Simulate the container changing size. */
        resize(el, width, height) {
            el.clientWidth = width;
            el.clientHeight = height;
            for (const o of observers) if (o.targets.has(el)) o.cb([]);
        },
    };
}

async function canvasModule() {
    return import(`../canvas.ts?c=${Math.random()}`);
}

test("without a parent the canvas goes in the body and fits the window", async () => {
    const dom = setupDom();
    const { CanvasManager } = await canvasModule();
    const cm = new CanvasManager({ size: { width: 320, height: 180 } });

    assert.equal(cm.canvas.parentElement, dom.body);
    assert.equal(cm.canvas.style.width, "1280px");
    assert.equal(cm.canvas.style.left, "0px");
    assert.equal(dom.observers.length, 0);
    cm.destroy(true);
});

test("with a parent the canvas fits the parent's content box", async () => {
    const dom = setupDom();
    const { CanvasManager } = await canvasModule();
    const parent = element({
        clientWidth: 700,
        clientHeight: 400,
        computed: { paddingLeft: "10px", paddingRight: "10px", paddingTop: "10px", paddingBottom: "10px" },
    });
    const cm = new CanvasManager({ size: { width: 320, height: 180 }, parent });

    assert.equal(cm.canvas.parentElement, parent);
    assert.equal(parent.style.position, "relative", "parent becomes the positioning box");
    // Content box 680x380 -> integer scale 2 -> 640x360, centred inside the padding.
    assert.equal(cm.canvas.style.width, "640px");
    assert.equal(cm.canvas.style.height, "360px");
    assert.equal(cm.canvas.style.left, "30px");
    assert.equal(cm.canvas.style.top, "20px");

    let notified = 0;
    cm.addResizeListener(() => notified++);
    dom.resize(parent, 1300, 740);
    assert.equal(cm.canvas.style.width, "1280px", "follows the parent, not the window size");
    assert.equal(cm.canvas.width, 1280);
    assert.equal(notified, 2);

    cm.destroy(true);
    assert.equal(dom.observers[0].targets.size, 0);
    assert.equal(dom.windowListeners.size, 0);
});

test("a parent with no height gets one from its width", async () => {
    setupDom();
    const { CanvasManager } = await canvasModule();
    const parent = element({ clientWidth: 640, clientHeight: 0 });
    const cm = new CanvasManager({ size: { width: 320, height: 180 }, parent, scaleMode: "fit" });

    assert.equal(cm.canvas.style.width, "640px");
    assert.equal(cm.canvas.style.height, "360px");
    assert.equal(parent.style.minHeight, "360px");
    cm.destroy(true);
});

test("a hidden parent falls back to the logical size", async () => {
    setupDom();
    const { CanvasManager } = await canvasModule();
    const parent = element({ clientWidth: 0, clientHeight: 0 });
    const cm = new CanvasManager({ size: { width: 320, height: 180 }, parent });

    assert.equal(cm.canvas.width, 320);
    assert.equal(cm.canvas.height, 180);
    assert.equal(parent.style.minHeight, undefined);
    cm.destroy(true);
});

test("a given canvas is moved into the given parent and not removed on destroy", async () => {
    setupDom();
    const { CanvasManager } = await canvasModule();
    const parent = element({ clientWidth: 640, clientHeight: 360 });
    const canvas = document.createElement("canvas");
    const cm = new CanvasManager({ size: { width: 320, height: 180 }, parent, canvas });

    assert.equal(cm.ownsCanvas, false);
    assert.equal(canvas.parentElement, parent);
    assert.equal(canvas.style.width, "640px");
    cm.destroy(true);
    assert.equal(canvas.parentElement, parent);
});
