// @ts-nocheck
import test from "node:test";
import assert from "node:assert/strict";

import { Pattern, Sequencer, getAudioManager } from "../../index.ts";

// A running AudioContext whose clock the test moves by hand, recording
// when each oscillator is told to start.
const starts = [];
const stopped = [];
class ClockAudioContext {
    currentTime = 0;
    state = "running";
    destination = {};
    resume() {}
    createGain() {
        return {
            connect() {},
            disconnect() {},
            gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {} },
        };
    }
    createStereoPanner() {
        return { connect() {}, disconnect() {}, pan: { value: 0 } };
    }
    createOscillator() {
        const osc = {
            connect() {},
            disconnect() {},
            type: "square",
            frequency: { value: 440, setValueAtTime() {}, linearRampToValueAtTime() {} },
            start(t) {
                osc.at = t;
                starts.push(t);
            },
            stop(t) {
                if (t === undefined) stopped.push(osc.at);
            },
        };
        return osc;
    }
}
globalThis.AudioContext = ClockAudioContext;

const ctx = getAudioManager().init();

function eighths(seq) {
    // Eight notes, one per beat, so at 120 BPM one every 0.5 s.
    const notes = [];
    for (let b = 0; b < 8; b++) notes.push({ beat: b, note: 60, duration: 0.25 });
    seq.addPattern(new Pattern("p", notes, 2, 4));
    seq.addTrack({ pattern: "p" });
}

function reset() {
    starts.length = 0;
    stopped.length = 0;
    ctx.currentTime = 0;
}

const close = (a, b) => Math.abs(a - b) < 1e-6;

test("notes start at their own time on the audio clock, not at frame time", () => {
    reset();
    const seq = new Sequencer(120);
    eighths(seq);
    ctx.currentTime = 1;
    seq.play();
    seq.update(1 / 60); // first step anchors to the clock
    // Frames arrive uneven (up to 100 ms apart); the clock is the truth.
    for (const t of [1.04, 1.12, 1.2, 1.3, 1.38, 1.47, 1.52, 1.6, 1.7, 1.78, 1.86, 1.95, 2.05, 2.13, 2.2, 2.3, 2.38, 2.45, 2.55, 2.61]) {
        ctx.currentTime = t;
        seq.update(1 / 60);
    }
    // Beats 0..3 are 0.5 s apart from the first step at t = 1.
    assert.ok(starts.length >= 4, `scheduled ${starts.length}`);
    assert.ok(close(starts[0], 1), `first at ${starts[0]}`);
    for (let i = 1; i < 4; i++) {
        assert.ok(close(starts[i] - starts[i - 1], 0.5), `gap ${i}: ${starts[i] - starts[i - 1]}`);
    }
    seq.stop();
});

test("a long frame does not bunch notes together", () => {
    reset();
    const seq = new Sequencer(240); // a beat every 0.25 s
    eighths(seq);
    seq.play();
    seq.update(1 / 60);
    ctx.currentTime = 0.2; // 200 ms hitch: still under the pause limit
    seq.update(1 / 60);
    ctx.currentTime = 0.6;
    seq.update(1 / 60);
    const sorted = [...starts].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) {
        assert.ok(sorted[i] - sorted[i - 1] > 0.2, `notes ${i - 1} and ${i} bunched`);
    }
    seq.stop();
});

test("a pause (hidden tab) resumes the song instead of replaying missed notes", () => {
    reset();
    const seq = new Sequencer(120);
    eighths(seq);
    seq.play();
    seq.update(1 / 60);
    ctx.currentTime = 0.6;
    seq.update(1 / 60);
    const before = starts.length;
    const beatBefore = seq.currentBeat;
    ctx.currentTime = 10; // tab hidden for nine seconds
    seq.update(1 / 60);
    // At most the next note or two, never the eighteen that the clock passed.
    assert.ok(starts.length - before <= 2, `fired ${starts.length - before} at once`);
    assert.ok(seq.currentBeat - beatBefore < 0.1, "song carried on from where it was");
    for (const t of starts.slice(before)) assert.ok(t >= 10, "nothing scheduled in the past");
    seq.stop();
});

test("stop() cancels notes scheduled ahead", () => {
    reset();
    const seq = new Sequencer(1200); // twenty beats a second, so some are ahead
    eighths(seq);
    seq.play();
    seq.update(1 / 60);
    const ahead = starts.filter((t) => t > ctx.currentTime).length;
    assert.ok(ahead > 0, "something was scheduled ahead");
    seq.stop();
    assert.ok(stopped.length >= ahead, "scheduled notes were stopped");
});

test("loops keep even spacing across the loop point", () => {
    reset();
    const seq = new Sequencer(120);
    eighths(seq);
    seq.play();
    for (let t = 0; t <= 9; t += 1 / 60) {
        ctx.currentTime = t;
        seq.update(1 / 60);
    }
    // Two loops of eight beats = 16 notes, 0.5 s apart.
    assert.ok(starts.length >= 17, `scheduled ${starts.length}`);
    for (let i = 1; i < 17; i++) {
        assert.ok(Math.abs(starts[i] - starts[i - 1] - 0.5) < 0.02, `gap ${i}: ${starts[i] - starts[i - 1]}`);
    }
    seq.stop();
});

test("without a running audio clock, frame time still drives the song", () => {
    reset();
    ctx.state = "suspended";
    const seq = new Sequencer(60);
    eighths(seq);
    seq.play();
    seq.update(2.5);
    assert.ok(close(seq.currentBeat, 2.5));
    assert.equal(starts.length, 3); // beats 0, 1 and 2, all right away
    ctx.state = "running";
    seq.stop();
});
