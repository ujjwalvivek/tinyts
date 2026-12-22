import { music } from "@ujjwalvivek/tinyts/core";

// The songs tinyts doesn't come with. A few lines of notes each.

const { melody, song } = music;

/** Out in the dunes: a snaky tune over a lazy drum. */
export const dunes = () => song({
    bpm: 84, volume: 0.24, beats: 16,
    tracks: [
        { wave: "triangle", volume: 0.9, notes: melody("D4-2 Eb4 F#4 G4-2 F#4 Eb4 D4-3 C4 D4-4 A4-2 Bb4 A4 G4 F#4 G4 A4 F#4-2 Eb4-2 D4-4") },
        { wave: "square", volume: 0.25, notes: melody(". . D3 A3 . . D3 A3 . . Eb3 Bb3 . . D3 A3 . . G3 D4 . . D3 A3 . . Eb3 Bb3 . . D3 A3") },
        { wave: "sine", volume: 0.9, notes: melody("D2-3 D2 D2-3 A2 Eb2-3 Eb2 D2-4 G2-3 G2 D2-3 A2 Eb2-3 Eb2 D2-4", { velocity: 0.4 }) },
    ],
});
/** Under the temple: the same tune, afraid of the dark. */
export const temple = () => song({
    bpm: 76, volume: 0.24, beats: 16,
    tracks: [
        { wave: "sine", volume: 0.8, notes: melody("D5-2 . . Eb5 . D5 . A4-4 . . . . G4-2 . . F#4 . G4 . D4-4 . . . .") },
        { wave: "triangle", volume: 1, notes: melody("D3 A3 D4 A3 D3 A3 D4 A3 Eb3 Bb3 Eb4 Bb3 D3 A3 D4 A3 G2 D3 G3 D3 G2 D3 G3 D3 Eb3 Bb3 Eb4 Bb3 D3 A3 D4 A3", { velocity: 0.22 }) },
    ],
});
/** On the water. */
export const sailing = () => song({
    bpm: 132, volume: 0.22, beats: 24,
    tracks: [
        { wave: "square", volume: 0.5, notes: melody("G4-2 B4 D5-2 B4 C5-2 A4 G4-3 E4-2 G4 A4-2 B4 A4-6 G4-2 B4 D5-2 E5 D5-2 B4 A4-3 C5-2 B4 A4-2 F#4 G4-6") },
        { wave: "triangle", volume: 1, notes: melody("G2-2 D3 D3-2 D3 C3-2 E3 G2-2 D3 C3-2 E3 A2-2 E3 D3-2 A3 D3-2 A3 G2-2 D3 G2-2 D3 G2-2 D3 D3-2 A3 A2-2 E3 D3-2 A3 G2-2 D3 G2-3", { velocity: 0.4 }) },
    ],
});
/** Hush: a music box somebody left open in the snow. */
export const hush = () => song({
    bpm: 92, volume: 0.24, beats: 24,
    tracks: [
        { wave: "sine", volume: 0.9, notes: melody("E5-2 G5 F#5-2 D5 E5-3 B4-3 C5-2 E5 D5-2 B4 A4-3 B4-3") },
        { wave: "triangle", volume: 0.7, notes: melody("E3 B3 G4 D3 A3 F#4 C3 G3 E4 G3 B3 D4 A2 E3 C4 G2 D3 B3 A2 E3 C4 B2 F#3 D#4", { velocity: 0.3 }) },
    ],
});
/** Ebb: a waltz that keeps getting its feet wet. */
export const ebb = () => song({
    bpm: 96, volume: 0.24, beats: 24,
    tracks: [
        { wave: "triangle", volume: 0.9, notes: melody("A4-2 C5 E5-2 D5 C5-2 B4 A4-3 F4-2 A4 C5-2 B4 A4-2 G#4 A4-3") },
        { wave: "sine", volume: 0.8, notes: melody("A2 E3 C4 A2 E3 C4 E2 B2 G#3 A2 E3 C4 F2 C3 A3 D3 A3 F4 E2 B2 G#3 A2 E3 C4", { velocity: 0.32 }) },
        { wave: "sine", volume: 0.4, notes: melody(". . . . . E6 . . . . . C6 . . . . . F6 . . . . E6 .", { velocity: 0.3 }) },
    ],
});
/** The Works: pumps, and something breathing. */
export const works = () => song({
    bpm: 104, volume: 0.24, beats: 16,
    tracks: [
        { wave: "square", volume: 0.3, notes: melody("A2 . A2 A3 . A2 . G2 F2 . F2 F3 . F2 . E2 D2 . D2 D3 . D2 . E2 E2 . E2 E3 . G#2 . B2") },
        { wave: "sine", volume: 0.9, notes: melody("E5-3 . C5-4 D5-2 . . A4-4 F5-3 . D5-4 E5-2 . . B4-4", { velocity: 0.45 }) },
    ],
});
/** Everyone's still here. */
export const homeward = () => song({
    bpm: 80, volume: 0.26, beats: 24,
    tracks: [
        { wave: "triangle", volume: 0.9, notes: melody("G4-2 C5 E5-2 D5 C5-2 A4 G4-3 A4-2 C5 D5-2 E5 D5-6 G4-2 C5 E5-2 G5 F5-2 D5 E5-3 D5-2 C5 B4-2 D5 C5-6") },
        { wave: "sine", volume: 0.8, notes: melody("C3 G3 E4 G2 D3 B3 A2 E3 C4 E3 B3 G4 F2 C3 A3 D3 A3 F4 G2 D3 B3 G2 D3 F3 C3 G3 E4 C3 G3 C4 F2 C3 A3 C3 G3 E4 D3 A3 F4 G2 D3 B3 C3 G3 E4 C3 E3 C4", { velocity: 0.3 }) },
    ],
});
/** The bell house: mostly echoes. */
export const halls = () => song({
    bpm: 66, volume: 0.24, beats: 16,
    tracks: [
        { wave: "sine", volume: 0.9, notes: melody("B5 . . E5 . . . . G5 . . F#5 . . . . A5 . . D5 . . . . F#5 . E5 . . . . .", { velocity: 0.5 }) },
        { wave: "triangle", volume: 1, notes: melody("E2-4 E2-4 C2-4 C2-4 D2-4 D2-4 E2-4 B1-4", { velocity: 0.35 }) },
        { wave: "sine", volume: 0.5, notes: melody("B3-8 C4-8 A3-8 G3-8", { velocity: 0.2 }) },
    ],
});
