import { bindAction, engineStart, getRendererStats, SceneManager, unlockAudio } from "@ujjwalvivek/tinyts/core";
import { webgl2Renderer } from "@ujjwalvivek/tinyts/webgl2";
import { makeHeroArt } from "./actors/hero";
import { makeSlimeArt } from "./actors/slimes";
import { CELL, FEET, FOLK, person, type Facing } from "./art/people";
import { steady } from "./art/ink";
import { makeProps } from "./art/props";
import { Sheet, type Sprite } from "./art/sheet";
import { makeCellar } from "./art/cellar";
import { camel, desertLook, makeDesert } from "./art/desert";
import { drownedLook, heron, makeDrowned } from "./art/ebb";
import { makeSea } from "./art/sea";
import { makeSnow, penguin, snowLook } from "./art/snow";
import { load, newSave, type Save } from "./save";
import { Cellar } from "./scenes/cellar";
import { Temple } from "./scenes/temple";
import { Desert } from "./scenes/desert";
import { Meadow } from "./scenes/meadow";
import { Sea } from "./scenes/sea";
import { Snow } from "./scenes/snow";
import { Halls } from "./scenes/halls";
import { Drowned } from "./scenes/drowned";
import { Works } from "./scenes/works";
import { Ending } from "./scenes/ending";
import { Stage } from "./scenes/stage";
import { Title } from "./scenes/title";
import { touchPad } from "./touch";
import { TOWNS } from "./world/town";
import { makeGrain } from "./world/ground";
import { makeUi, VIEW } from "./ui";

/** Draw everything the game uses, once. */
function makeArt() {
    const people = new Sheet(), things = new Sheet();
    const hero = makeHeroArt(people);
    const slime = makeSlimeArt(people);
    const folk: Record<string, Record<Facing, Sprite[]>> = {};
    for (const who of [...Object.keys(FOLK), "gerald", "pim", "heron"]) {
        const all = (folk[who] = {} as Record<Facing, Sprite[]>);
        for (const f of ["down", "up", "side"] as const) all[f] = [0, 1].map((b) => people.add(CELL.w, CELL.h, FEET.x, FEET.y, (g) => (who === "gerald" ? (steady(b), camel(g, f, b)) : who === "pim" ? (steady(b), penguin(g, f, b)) : who === "heron" ? (steady(b), heron(g, f, b)) : person(g, FOLK[who], f, { breath: b }, b + 60))));
    }
    const props = makeProps(things);
    const looks = [props, desertLook(new Sheet(), TOWNS[1].houses), snowLook(new Sheet(), TOWNS[2].houses), drownedLook(new Sheet(), TOWNS[3].houses)];
    return { hero, slime, folk, props, looks, desert: makeDesert(new Sheet()), snow: makeSnow(new Sheet()), drowned: makeDrowned(new Sheet()), sea: makeSea(new Sheet()), ui: makeUi(new Sheet()), cellar: makeCellar(new Sheet()), grain: makeGrain() };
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
bindAction("guard", ["KeyL", "KeyC", "ShiftLeft", "Gamepad4", "Gamepad5"]);
bindAction("flame", ["KeyI", "KeyV", "Gamepad6", "Gamepad7"]);
bindAction("act", ["KeyE", "Enter", "Gamepad0"]);
bindAction("map", ["KeyM", "Tab", "Gamepad3"]);
touchPad(() => {
    const s = scenes.current, run = s instanceof Stage ? s.run : null;
    return { hook: !!run?.hook || s instanceof Sea, guard: !!run?.mirror, fire: !!run?.lantern, talking: !(s instanceof Stage) || !!s.speech, asking: s instanceof Title || (s instanceof Stage && !!s.speech?.asking) };
});

// The seed can come from the address, so a sea can be shared as a link.
const asked = Number(new URLSearchParams(location.search).get("sea")) || null;
const go = (run: Save) => {
    const scene = run.place === "end" ? new Ending(art, run, title) : run.place === "sea" ? new Sea(art, run, go) : run.place === "cellar" ? new [Cellar, Temple, Halls, Works][run.isle](art, run, go) : new [Meadow, Desert, Snow, Drowned][run.isle](art, run, go);
    scenes.replace(scene);
    // For checks and screenshots: open the page with ?debug.
    if (location.search.includes("debug")) Object.assign(globalThis, { play: scene, drawn: getRendererStats });
};
function title() {
    const saved = load(), mine = saved && (!asked || asked === saved.seed) ? saved : null;
    scenes.replace(new Title(art, mine, (fresh) => go(!fresh && mine ? mine : newSave(asked ?? 1 + Math.floor(Math.random() * 99999)))));
}
addEventListener("pagehide", () => { const s = scenes.current; if (s instanceof Stage) s.save(); });
title();

for (const e of ["pointerdown", "keydown"]) addEventListener(e, () => unlockAudio(), { once: true });
