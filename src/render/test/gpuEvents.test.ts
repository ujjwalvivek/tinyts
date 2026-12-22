// @ts-nocheck
import test from "node:test";
import assert from "node:assert/strict";

import { onGpuRestored } from "../../index.ts";
import { notifyGpuRestored } from "../gpuEvents.ts";

test("onGpuRestored runs callbacks after a recovery, says if the renderer changed, and can be removed", () => {
    const seen = [];
    const off = onGpuRestored((info) => seen.push(info.rendererChanged));
    notifyGpuRestored();
    notifyGpuRestored(true);
    off();
    notifyGpuRestored();
    assert.deepEqual(seen, [false, true]);
});

test("one failing onGpuRestored callback doesn't stop the others", () => {
    let ran = false;
    const errors = console.error;
    console.error = () => {};
    const offA = onGpuRestored(() => { throw new Error("boom"); });
    const offB = onGpuRestored(() => { ran = true; });
    try {
        notifyGpuRestored();
    } finally {
        console.error = errors;
        offA();
        offB();
    }
    assert.equal(ran, true);
});
