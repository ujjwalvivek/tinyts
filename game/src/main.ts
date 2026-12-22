import { addTouchControls, bindAction, engineStart, getRendererStats, SceneManager, unlockAudio } from "@ujjwalvivek/tinyts/core";
import { webgl2Renderer } from "@ujjwalvivek/tinyts/webgl2";
import { makeHeroArt } from "./actors/hero";
import { makeSlimeArt } from "./actors/slimes";
import { CELL, FEET, FOLK, person, type Facing } from "./art/people";
import { makeProps } from "./art/props";
import { Sheet, type Sprite } from "./art/sheet";
import { makeCellar } from "./art/cellar";
import { load, type Save } from "./save";
import { Cellar } from "./scenes/cellar";
import { Play } from "./scenes/play";
import { Stage } from "./scenes/stage";
import { Title } from "./scenes/title";
import type { Who } from "./story";
import { makeGrain } from "./world/ground";
import { makeUi, VIEW } from "./ui";

/** Draw everything the game uses, once. */
function makeArt() {
    const people = new Sheet(), things = new Sheet();
    const hero = makeHeroArt(people);
    const slime = makeSlimeArt(people);
    const folk = {} as Record<Who, Record<Facing, Sprite[]>>;
    for (const who of ["maren", "finn", "odile"] as const) {
        const all = (folk[who] = {} as Record<Facing, Sprite[]>);
        for (const f of ["down", "up", "side"] as const) all[f] = [0, 1].map((b) => people.add(CELL.w, CELL.h, FEET.x, FEET.y, (g) => person(g, FOLK[who], f, { breath: b }, b + 60)));
    }
    return { hero, slime, folk, props: makeProps(things), ui: makeUi(new Sheet()), cellar: makeCellar(new Sheet()), grain: makeGrain() };
}
export type Art = ReturnType<typeof makeArt>;

const art = makeArt();
const scenes = new SceneManager();

engineStart({
    size: { width: VIEW.w, height: VIEW.h },
    pixelated: false,
    scaleMode: "fit",
    renderers: [webgl2Renderer],
    parent: document.querySelector<HTMLElement>("#app") ?? undefined,
    update: (dt) => scenes.update(dt),
    render: () => scenes.render(),
});

bindAction("left", ["ArrowLeft", "KeyA", "Gamepad14"]);
bindAction("right", ["ArrowRight", "KeyD", "Gamepad15"]);
bindAction("up", ["ArrowUp", "KeyW", "Gamepad12"]);
bindAction("down", ["ArrowDown", "KeyS", "Gamepad13"]);
bindAction("slash", ["Space", "KeyJ", "Gamepad2"]);
bindAction("hook", ["KeyK", "KeyX", "Gamepad1"]);
bindAction("act", ["KeyE", "Enter", "Gamepad0"]);
bindAction("map", ["KeyM", "Tab", "Gamepad3"]);
addTouchControls({ left: "KeyA", right: "KeyD", up: "KeyW", down: "KeyS", buttons: [{ label: "Cut", keys: "Space" }, { label: "Hook", keys: "KeyK" }, { label: "Talk", keys: "KeyE" }, { label: "Map", keys: "KeyM" }] });

// The seed can come from the address, so a sea can be shared as a link.
const asked = Number(new URLSearchParams(location.search).get("sea")) || null;
const saved = load();
const blank = (seed: number): Save => ({ v: 1, seed, x: 0, y: 0, hp: 4, maxHp: 4, oil: 0, stage: 0, chests: [], chart: "" });
const go = (run: Save) => {
    const scene = run.place === "cellar" ? new Cellar(art, run, go) : new Play(art, run, go);
    scenes.replace(scene);
    // For checks and screenshots: open the page with ?debug.
    if (location.search.includes("debug")) Object.assign(globalThis, { play: scene, drawn: getRendererStats });
};
const start = (fresh: boolean) => go(!fresh && saved ? saved : blank(asked ?? 1 + Math.floor(Math.random() * 99999)));
addEventListener("pagehide", () => { const s = scenes.current; if (s instanceof Stage) s.save(); });
scenes.push(new Title(art, saved && (!asked || asked === saved.seed) ? saved.seed : null, start));

for (const e of ["pointerdown", "keydown"]) addEventListener(e, () => unlockAudio(), { once: true });
