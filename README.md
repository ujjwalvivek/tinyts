# TinyTS

[![API Quick Reference](https://echopoint.ujjwalvivek.com/svg/badges/custom?bg=111111&badgeColor=7316e4&textColor=e8e8e8&border=7316e4&borderWidth=2&rx=0&px=2&py=2&logo=docs&leftText=Reference&rightText=CHEATSHEET)](https://tinyts.ujjwalvivek.com/documents/REFERENCE)
[![Examples Browser](https://echopoint.ujjwalvivek.com/svg/badges/custom?bg=111111&badgeColor=7316e4&textColor=e8e8e8&border=7316e4&borderWidth=2&rx=0&px=2&py=2&logo=game&leftText=Examples&rightText=DEMO)](https://tinyts.ujjwalvivek.com/examples)
[![API docs](https://echopoint.ujjwalvivek.com/svg/badges/custom?bg=111111&badgeColor=7316e4&textColor=e8e8e8&border=7316e4&borderWidth=2&rx=0&px=2&py=2&logo=typescript&leftText=ENGINE&rightText=API)](https://tinyts.ujjwalvivek.com)
[![NPM](https://echopoint.ujjwalvivek.com/svg/badges/npm?bg=111111&badgeColor=7316e4&textColor=e8e8e8&border=7316e4&borderWidth=2&rx=0&px=2&py=2&logo=npm&package=tinyts)](https://www.npmjs.com/package/@ujjwalvivek/tinyts)

A small 2D game engine for the browser, written in TypeScript. It draws with WebGPU, WebGL2 or Canvas2D, whichever the browser has, and it has no runtime dependencies.

<a href="https://tinyts.ujjwalvivek.com/game/"><img src="media/game/play.webp" alt="Who Put the Lights Out?, an island adventure made with TinyTS" width="100%"></a>

[![Play Who Put the Lights Out?](https://echopoint.ujjwalvivek.com/svg/badges/custom?bg=111111&badgeColor=7316e4&textColor=e8e8e8&border=7316e4&borderWidth=2&rx=0&px=2&py=2&logo=game&leftText=Play&rightText=WHO%20PUT%20THE%20LIGHTS%20OUT%3F)](https://tinyts.ujjwalvivek.com/game/)
[![Try the 38 examples](https://echopoint.ujjwalvivek.com/svg/badges/custom?bg=111111&badgeColor=7316e4&textColor=e8e8e8&border=7316e4&borderWidth=2&rx=0&px=2&py=2&logo=typescript&leftText=Try&rightText=38%20EXAMPLES)](https://tinyts.ujjwalvivek.com/examples/)

## Quick start

### One HTML file

Save this as `index.html` and open it. Nothing to install or build:

```html
<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="UTF-8" />
        <title>My TinyTS Game</title>
    </head>
    <body style="margin: 0; background: #11111b">
        <script src="https://unpkg.com/@ujjwalvivek/tinyts@0.3"></script>
        <script>
            const pos = vec2(232, 127);

            engineStart({
                size: { width: 480, height: 270 },
                pixelated: true,

                update(dt) {
                    if (keyDown("KeyD")) pos.x += 120 * dt;
                    if (keyDown("KeyA")) pos.x -= 120 * dt;
                    if (keyPressed("Space")) playSound(sfx.jump());
                },

                render() {
                    clear("#11111b");
                    drawRect(pos, vec2(16, 16), "#e94560");
                    drawText("A/D: MOVE  SPACE: SOUND", vec2(240, 30), {
                        color: "#fff",
                        align: "center",
                        size: 16,
                    });
                },
            });
        </script>
    </body>
</html>
```

The script build puts every function on the page as a global. The npm package doesn't.

### With npm

```bash
npm create vite@latest my-game -- --template vanilla-ts
cd my-game
npm install @ujjwalvivek/tinyts
```

Replace `src/main.ts` with this, then run `npm run dev`:

```ts
import { engineStart, vec2, clear, drawRect, keyDown } from "@ujjwalvivek/tinyts";

const pos = vec2(232, 127);

engineStart({
    size: { width: 480, height: 270 },
    pixelated: true,
    update(dt) {
        if (keyDown("ArrowRight")) pos.x += 120 * dt;
        if (keyDown("ArrowLeft")) pos.x -= 120 * dt;
    },
    render() {
        clear("#11111b");
        drawRect(pos, vec2(16, 16), "#89b4fa");
    },
});
```

The canvas fills the window. To put it inside an element instead, pass `parent: document.getElementById("app")!` and give that element a size.

## Learn it

- [Breakout tutorial](TUTORIAL.md): build a whole game, step by step.
- [Quick reference](REFERENCE.md): every subsystem on one page.
- [How TinyTS works](ENGINE.md): the loop, renderers, text, input, audio and ECS from the inside.
- [API docs](https://tinyts.ujjwalvivek.com): generated from the source.

## What's in it

| Part | What it does |
| ---- | ------------ |
| Game loop | Fixed timestep with interpolation. `engineStop()` cleans up, so you can start again on the same page |
| Drawing | Shapes, sprites, text with a built-in font, cameras, framebuffers, post-processing |
| Input | Keyboard, mouse, touch, gamepad, on-screen controls, named actions |
| Audio | Synth sound effects, audio files, a sequencer, volume groups, positional sound |
| Particles | Emitters, bursts and ready-made `fx` effects, the same on every renderer |
| Physics | Swept box collision, tilemap collision, a spatial grid, ropes |
| Tilemaps and levels | Maps from text or grids, image tiles, seeded cave, dungeon and platformer generators |
| Structure | Scenes, an entity component system (ECS), tweens, timers, plugins, a debug overlay |

### Made in code, ready to use

None of these need an asset file. Each one makes something you can copy into a game:

| Tool | What you get |
| ---- | ------------ |
| [Texture Maker](https://tinyts.ujjwalvivek.com/examples/texture-maker/) | Your own 16px tile or sprite, built from shapes, as a PNG or the `createTexture` code |
| [Tileset Maker](https://tinyts.ujjwalvivek.com/examples/procedural-tiles/) | An 11-tile 16px tileset in four styles, as a PNG or the code that draws it |
| [Character Maker](https://tinyts.ujjwalvivek.com/examples/sprites/) | A 4-direction walking sprite sheet from a seed, with the `SpriteAnimation` setup |
| [Effect Maker](https://tinyts.ujjwalvivek.com/examples/particle-lab/) | 12 effects (explosion, fire, hit, pickup, heal, rain, snow…) as a `playEffect(x, y)` function |
| [Level Generator](https://tinyts.ujjwalvivek.com/examples/tilemap-patterns/) | A playable dungeon, cave or platformer level from one call |
| [Sound Lab](https://tinyts.ujjwalvivek.com/examples/sound-lab/) and [Sequencer Lab](https://tinyts.ujjwalvivek.com/examples/sequencer-lab/) | A `playSound({...})` line, or one of 7 ready-made songs (`music.adventure().play()`) as code |

## A game made with it

**Who Put the Lights Out?** is an island adventure. The lighthouse has gone out, every map has gone blank, and nobody is owning up. You ink your map back in by walking.

The towns, the rooms and the bosses are made by hand. The islands, and the way the dungeons join up, come from a seed, so every new game is a different place. It loads no image, font or sound files: everything you see here is drawn in code.

### The meadow

You start in a town with no light. Find the oil that the slimes drank, and get its lamps lit again. Down by the harbour is an old gate, and behind it the Keeper's cellar. Somewhere in there is an anchor on a rope, which swings you across water and pulls crates and keys to you. You'll want it for Old Bramble. After that, the first lighthouse is yours to light.

| ![The town with its lamps lit](media/game/town.webp) | ![The harbour and the old gate](media/game/harbour.webp) |
| --- | --- |
| The town with its lamps lit | The harbour and the old gate |
| ![Swinging over the water in the dungeon](media/game/swing.webp) | ![Old Bramble, the first boss](media/game/bramble.webp) |
| Swinging over the water in the cellar | Old Bramble, the first boss |
| ![The lighthouse at the end of the trail](media/game/lighthouse.webp) | ![The island on the map screen](media/game/map.webp) |
| The lighthouse at the end of the trail | The island on the map screen |

### The desert

With the lighthouse lit, you can go to sea. There's a reef in the way, and the hook gets the boat over it. On the other side is Parch, a town whose light is passed from mirror to mirror across the dunes. Somebody has turned the mirrors.

| ![Hooking the boat over the reef](media/game/reef.webp) | ![A desert town, the second island](media/game/parch.webp) |
| --- | --- |
| Hooking the boat over the reef | Parch, the desert town |

### The snow

In Hush everyone whispers, because of the avalanches. You carry a burning stick from fire to fire before it goes out. Underneath it's dark. You find a lantern that breathes fire, and use it on a very large bell.

| ![Hush, the town on the snow island](media/game/hush.webp) | ![The Frozen Bell, melting by firelight](media/game/bell.webp) |
| --- | --- |
| Hush, the town on the snow island | The Frozen Bell, melting by firelight |

### The Drowned Isle

The tide comes in and goes out while you play, and the sand it leaves behind is the way across. At the bottom is whoever put the lights out. What you do about that is up to you, and there are three ways it can end.

| ![The tide coming in on the last island](media/game/tide.webp) | ![Old Low, down in the dark](media/game/low.webp) |
| --- | --- |
| The tide coming in over the sand | Old Low, down in the dark |

[Play it in your browser](https://tinyts.ujjwalvivek.com/game/), or read [its code and controls](https://github.com/ujjwalvivek/tinyts/tree/main/game).

## Pick a renderer

By default TinyTS tries WebGPU, then WebGL2, then Canvas2D. Import `core` and add only the renderers you want to ship less:

| Import                                                   | Tried in order                 | Size (gzip) |
| -------------------------------------------------------- | ------------------------------ | ----------- |
| `@ujjwalvivek/tinyts` or `dist/tinyts.js` (default)       | WebGPU → WebGL2 → Canvas2D     | ~49 KB      |
| `@ujjwalvivek/tinyts` with `webgl: true`                 | WebGL2 → Canvas2D              | ~49 KB      |
| `@ujjwalvivek/tinyts` with `webgl: false`                | Canvas2D                       | ~49 KB      |
| `@ujjwalvivek/tinyts/core`                               | Canvas2D                       | ~34 KB      |
| `core` + `renderers: [webgl2Renderer]`                   | WebGL2 → Canvas2D              | ~42 KB      |
| `core` + `renderers: [webgpuRenderer]`                   | WebGPU → Canvas2D              | ~44 KB      |
| `core` + `renderers: [webgpuRenderer, webgl2Renderer]`   | WebGPU → WebGL2 → Canvas2D     | ~49 KB      |

```ts
import { engineStart } from "@ujjwalvivek/tinyts/core";
import { webgl2Renderer } from "@ujjwalvivek/tinyts/webgl2";

engineStart({ size: { width: 480, height: 270 }, renderers: [webgl2Renderer] });
```

`getActiveEngine()?.renderer.type` tells you which one is running. The [Benchmark](https://tinyts.ujjwalvivek.com/examples/benchmark/) example compares them on your machine.

## Good to know

- Browsers without WebGPU or WebGL2 fall back to Canvas2D. Post-processing needs WebGPU or WebGL2.
- Browsers keep sound off until the player clicks or presses a key.
- One engine runs at a time, and functions like `drawRect` and `keyDown` act on it.
- TypeScript works with `moduleResolution` set to `bundler`, `nodenext` or `node16`.
- Maths, ECS, physics and level generation also run in Node, for tests. Drawing needs a browser.

## Development

```bash
git clone https://github.com/ujjwalvivek/tinyts.git
cd tinyts
npm install
npm run check      # type check, build everything, run the tests
npm run serve      # serve the docs and examples at localhost:8000 (build first)
```

`npm run preview` rebuilds the docs and the demo game and serves the whole site. Run `npm install` in `game/` first.

## License

MIT
