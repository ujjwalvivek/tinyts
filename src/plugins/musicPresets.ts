import { Sequencer, Pattern, type TimedNote, type WaveType } from "../audio/audio.js";

/**
 * Ready-made music, written in code like everything else in tinyts.
 *
 * Every song returns a {@link Sequencer} that isn't playing yet:
 *
 * ```ts
 * const bgm = music.adventure();
 * bgm.play();          // loops until bgm.stop()
 * music.victory().play(); // a jingle plays once and stops
 * ```
 *
 * Write your own with {@link melody} and {@link song}.
 */

// ─── Writing notes ──────────────────────────────────────────────────────────

const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** MIDI number of a note name: `"C4"` is 60, `"F#3"`, `"Bb2"`. */
export function note(name: string): number {
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
    if (!m) throw new Error(`[tinyts] not a note name: "${name}"`);
    const accidental = m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0;
    return 12 * (Number(m[3]) + 1) + LETTERS[m[1]] + accidental;
}

/** Options for {@link melody}. */
export interface MelodyOptions {
    /** Beats per step (default 0.5, an eighth note). */
    step?: number;
    /** Note volume, 0-1 (default 0.3). */
    velocity?: number;
    /** Fixed note length in beats, for drums (default: as long as the step it holds). */
    length?: number;
    /** Frequency slide in Hz for every note, for kick drums (default none). */
    slide?: number;
}

/**
 * Turn a line of note names into timed notes, one step per word.
 * `.` is a rest, and `C5-3` holds C5 for three steps.
 *
 * ```ts
 * melody("E4 G4 C5-2 . G4 C5-2")        // eighth notes
 * melody("C2-4 G1-4", { step: 1 })      // whole bars of bass
 * ```
 */
export function melody(text: string, options: MelodyOptions = {}): TimedNote[] {
    const step = options.step ?? 0.5;
    const notes: TimedNote[] = [];
    let at = 0;
    for (const word of text.trim().split(/\s+/)) {
        const [name, hold] = word.split("-") as [string, string | undefined];
        const steps = hold ? Number(hold) : 1;
        if (name !== ".") {
            notes.push({
                beat: at * step,
                note: note(name),
                duration: options.length ?? steps * step,
                velocity: options.velocity ?? 0.3,
                slide: options.slide,
            });
        }
        at += steps;
    }
    return notes;
}

/** One part of a {@link song}. */
export interface SongTrack {
    /** Timed notes, usually from {@link melody}. */
    notes: TimedNote[];
    /** Waveform (default "square"). */
    wave?: WaveType;
    /** Track volume, 0-1 (default 1). */
    volume?: number;
    /** Stereo pan, -1 left to 1 right. */
    pan?: number;
}

/** Options for {@link song}. */
export interface SongOptions {
    /** Tempo in beats per minute. */
    bpm: number;
    /** Length in beats; the longest track rounded up to a bar if not given. */
    beats?: number;
    /** Loop forever (default true). Jingles set this to false. */
    loop?: boolean;
    /** Overall volume, 0-1 (default 1). */
    volume?: number;
    /** The parts that play together. */
    tracks: SongTrack[];
}

/** Build a {@link Sequencer} from tracks of notes. */
export function song(options: SongOptions): Sequencer {
    const seq = new Sequencer(options.bpm);
    seq.loop = options.loop ?? true;
    const last = Math.max(0, ...options.tracks.flatMap((t) => t.notes.map((n) => n.beat + n.duration)));
    const beats = options.beats ?? Math.max(4, Math.ceil(last / 4) * 4);
    options.tracks.forEach((t, i) => {
        const name = `track${i}`;
        seq.addPattern(new Pattern(name, t.notes, 1, beats));
        seq.addTrack({
            pattern: name,
            wave: t.wave ?? "square",
            volume: (t.volume ?? 1) * (options.volume ?? 1),
            pan: t.pan,
        });
    });
    return seq;
}

/** Repeat a melody line `times` times. */
function rep(line: string, times: number): string {
    return Array(times).fill(line).join(" ");
}

/** Options every ready-made song takes. */
export interface PresetOptions {
    /** Overall volume, 0-1 (default 1). */
    volume?: number;
    /** Change the tempo. */
    bpm?: number;
}

// ─── Drums ──────────────────────────────────────────────────────────────────

/** A kick on the given steps of a 16-step bar (eighth notes over 8 beats), repeated `bars / 2` times. */
function kick(pattern: string, bars: number): SongTrack {
    return { wave: "sine", volume: 0.9, notes: melody(rep(pattern, bars), { length: 0.2, slide: -60, velocity: 0.45 }) };
}
function hat(pattern: string, bars: number): SongTrack {
    return { wave: "noise", volume: 0.5, notes: melody(rep(pattern, bars), { length: 0.05, velocity: 0.12 }) };
}
function snare(pattern: string, bars: number): SongTrack {
    return { wave: "noise", volume: 0.8, notes: melody(rep(pattern, bars), { length: 0.15, velocity: 0.25 }) };
}

// ─── Loops ──────────────────────────────────────────────────────────────────

/** Bright, bouncy overworld loop in C major (C, G, Am, F). 16 beats. */
export function adventure(o: PresetOptions = {}): Sequencer {
    return song({
        bpm: o.bpm ?? 120,
        volume: o.volume,
        beats: 16,
        tracks: [
            {
                wave: "square",
                volume: 0.7,
                notes: melody(
                    "E4 G4 C5 G4 E4 G4 C5 D5 " +
                    "D5 B4 G4 B4 D5 . B4 . " +
                    "C5 A4 E4 A4 C5 E5 D5 C5 " +
                    "A4-4 G4 F4 G4-2",
                ),
            },
            { wave: "triangle", volume: 1, notes: melody("C3 C3 C3 C3 G2 G2 G2 G2 A2 A2 A2 A2 F2 F2 F2 F2", { step: 1, velocity: 0.4 }) },
            kick("C2 . . . C2 . . .", 4),
            hat(". C7 . C7 . C7 . C7", 4),
        ],
    });
}

/** Slow, uneasy dungeon loop in A minor (Am, F, Dm, E). 16 beats. */
export function dungeon(o: PresetOptions = {}): Sequencer {
    return song({
        bpm: o.bpm ?? 90,
        volume: o.volume,
        beats: 16,
        tracks: [
            {
                wave: "triangle",
                volume: 0.8,
                notes: melody(
                    "A3 C4 E4 C4 A3 C4 E4 C4 " +
                    "F3 A3 C4 A3 F3 A3 C4 A3 " +
                    "D3 F3 A3 F3 D3 F3 A3 F3 " +
                    "E3 G#3 B3 G#3 E3 G#3 B3 E4",
                    { velocity: 0.22 },
                ),
            },
            { wave: "sine", volume: 0.9, notes: melody("E5-6 . . C5-4 D5-2 E5-2 F5-6 E5-2 G#4-8", { velocity: 0.25 }) },
            { wave: "triangle", volume: 1, notes: melody("A2-4 F2-4 D2-4 E2-4", { step: 1, velocity: 0.4 }) },
            kick("C2 . . . . . . .", 4),
        ],
    });
}

/** Fast, driving battle loop in E minor (Em, C, D, B). 16 beats. */
export function battle(o: PresetOptions = {}): Sequencer {
    return song({
        bpm: o.bpm ?? 150,
        volume: o.volume,
        beats: 16,
        tracks: [
            {
                wave: "square",
                volume: 0.65,
                notes: melody(
                    "B4 . E5 . G5 F#5 E5 D5 " +
                    "E5 . C5 . G4 . C5 E5 " +
                    "F#5 . D5 . A4 . D5 F#5 " +
                    "D#5-2 F#5-2 B5-4",
                ),
            },
            {
                wave: "sawtooth",
                volume: 0.5,
                notes: melody(
                    "E2 E2 E3 E2 E2 E3 E2 E3 " +
                    "C2 C2 C3 C2 C2 C3 C2 C3 " +
                    "D2 D2 D3 D2 D2 D3 D2 D3 " +
                    "B1 B1 B2 B1 B1 B2 B1 B2",
                    { velocity: 0.3 },
                ),
            },
            kick("C2 . C2 . C2 . C2 .", 4),
            snare(". . C5 . . . C5 .", 4),
            hat(". C7 . C7 . C7 . C7", 4),
        ],
    });
}

/** Calm title-screen or menu loop in F major (F, Am, Bb, C). 16 beats. */
export function menu(o: PresetOptions = {}): Sequencer {
    return song({
        bpm: o.bpm ?? 100,
        volume: o.volume,
        beats: 16,
        tracks: [
            {
                wave: "triangle",
                volume: 0.7,
                notes: melody(
                    "F3 A3 C4 A3 F3 A3 C4 A3 " +
                    "A3 C4 E4 C4 A3 C4 E4 C4 " +
                    "Bb3 D4 F4 D4 Bb3 D4 F4 D4 " +
                    "C4 E4 G4 E4 C4 E4 G4 E4",
                    { velocity: 0.2 },
                ),
            },
            { wave: "sine", volume: 1, notes: melody("A4 . C5 . E5 . D5 C5 D5 . F5 . E5-4", { step: 1, velocity: 0.28 }) },
            { wave: "sine", volume: 1, notes: melody("F2-4 A2-4 Bb2-4 C3-4", { step: 1, velocity: 0.35 }) },
        ],
    });
}

// ─── Jingles (play once) ────────────────────────────────────────────────────

/** Short fanfare for winning a level. Plays once. */
export function victory(o: PresetOptions = {}): Sequencer {
    return song({
        bpm: o.bpm ?? 140,
        volume: o.volume,
        loop: false,
        tracks: [
            { wave: "square", volume: 0.7, notes: melody("C5 E5 G5 C6-2 G5 C6-4") },
            { wave: "triangle", volume: 1, notes: melody("C3-2 E3-2 G3-2 C3-4", { velocity: 0.4 }) },
        ],
        beats: 5,
    });
}

/** Sad falling phrase for losing. Plays once. */
export function gameOver(o: PresetOptions = {}): Sequencer {
    return song({
        bpm: o.bpm ?? 90,
        volume: o.volume,
        loop: false,
        tracks: [
            { wave: "square", volume: 0.6, notes: melody("G4-2 F#4-2 F4-2 E4-6") },
            { wave: "triangle", volume: 1, notes: melody("C3-6 C2-6", { velocity: 0.4 }) },
        ],
        beats: 6,
    });
}

/** Quick rising arpeggio for a level-up or a big pickup. Plays once. */
export function levelUp(o: PresetOptions = {}): Sequencer {
    return song({
        bpm: o.bpm ?? 140,
        volume: o.volume,
        loop: false,
        tracks: [{ wave: "square", volume: 0.6, notes: melody("C5 E5 G5 C6 E6 G6 C7-2", { step: 0.25 }) }],
        beats: 2.25,
    });
}
