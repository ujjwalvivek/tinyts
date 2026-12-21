// @ts-nocheck
import test from "node:test";
import assert from "node:assert/strict";

import { music, Sequencer, updateSequencers } from "../../index.ts";

// Stub AudioContext so playSound calls don't crash in Node.js
if (typeof globalThis.AudioContext === "undefined") {
    class MockAudioContext {
        currentTime = 0;
        destination = { channelCount: 2, channelCountMode: "explicit" };
        createGain() {
            return {
                connect: () => {},
                gain: {
                    value: 0,
                    setValueAtTime() {},
                    linearRampToValueAtTime() {},
                },
            };
        }
        createStereoPanner() {
            return {
                connect: () => {},
                pan: { value: 0 },
            };
        }
        createOscillator() {
            return {
                connect: () => {},
                type: "square",
                frequency: {
                    value: 440,
                    setValueAtTime() {},
                    linearRampToValueAtTime() {},
                },
                start() {},
                stop() {},
            };
        }
        createBufferSource() {
            return {
                connect: () => {},
                buffer: null,
                loop: false,
                playbackRate: { value: 1 },
                start() {},
                stop() {},
            };
        }
        createBuffer() {
            return {
                getChannelData() {
                    return [];
                },
            };
        }
    }
    globalThis.AudioContext = MockAudioContext;
    globalThis.webkitAudioContext = MockAudioContext;
}

test("music.note reads note names", () => {
    assert.equal(music.note("C4"), 60);
    assert.equal(music.note("A4"), 69);
    assert.equal(music.note("F#3"), 54);
    assert.equal(music.note("Bb2"), 46);
    assert.throws(() => music.note("H2"));
});

test("music.melody steps, rests and holds", () => {
    const n = music.melody("C4 . E4-3 G4", { step: 0.5 });
    assert.deepEqual(n.map((x) => [x.beat, x.note, x.duration]), [[0, 60, 0.5], [1, 64, 1.5], [2.5, 67, 0.5]]);
    const drums = music.melody("C2 C2", { length: 0.1, slide: -50 });
    assert.equal(drums[1].duration, 0.1);
    assert.equal(drums[1].slide, -50);
});

test("every ready-made song builds, and its notes fit its length", () => {
    const loops = ["adventure", "dungeon", "battle", "menu"];
    const jingles = ["victory", "gameOver", "levelUp"];
    for (const name of [...loops, ...jingles]) {
        const seq = music[name]();
        assert.ok(seq instanceof Sequencer, name);
        assert.equal(seq.loop, loops.includes(name), `${name} loop`);
        assert.ok(seq.tracks.length >= 1, name);
        for (const track of seq.tracks) {
            const pat = seq.patterns.get(track.pattern);
            for (const n of pat.notes) assert.ok(n.beat + n.duration <= pat.totalBeats + 1e-9, `${name} note past the end`);
        }
        if (loops.includes(name)) assert.equal(seq.totalBeats, 16, name);
    }
    // Every 16-beat loop fills each of its four bars in every melodic track.
    for (const name of loops) {
        const seq = music[name]();
        for (const track of seq.tracks) {
            const pat = seq.patterns.get(track.pattern);
            for (let bar = 0; bar < 4; bar++) assert.ok(pat.notes.some((n) => n.beat >= bar * 4 && n.beat < bar * 4 + 4) || track.wave === "noise" || track.wave === "sine", `${name} ${track.pattern} bar ${bar}`);
        }
    }
});

test("a playing sequencer advances on its own, and a jingle stops itself", () => {
    const jingle = music.victory();
    let finished = false;
    jingle.onFinish = () => { finished = true; };
    jingle.play();
    for (let i = 0; i < 60 * 3; i++) updateSequencers(1 / 60);
    assert.equal(finished, true);
    assert.equal(jingle.playing, false);

    const loop = music.adventure();
    loop.play();
    updateSequencers(0.5);
    assert.ok(loop.currentBeat > 0.9 && loop.currentBeat < 1.1, `beat ${loop.currentBeat}`);
    // A game that updates it itself isn't advanced twice in the same step.
    loop.update(0.5);
    updateSequencers(0.5);
    assert.ok(loop.currentBeat > 1.9 && loop.currentBeat < 2.1, `beat ${loop.currentBeat}`);
    loop.stop();
    updateSequencers(0.5);
    assert.equal(loop.currentBeat, 0);
});
