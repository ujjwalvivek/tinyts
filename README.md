# TinyTS

[![API Quick Reference](https://echopoint.ujjwalvivek.com/svg/badges/custom?bg=111111&badgeColor=7316e4&textColor=e8e8e8&border=7316e4&borderWidth=2&rx=0&px=2&py=2&logo=docs&leftText=Reference&rightText=CHEATSHEET)](https://tinyts.ujjwalvivek.com/documents/REFERENCE)
[![Examples Browser](https://echopoint.ujjwalvivek.com/svg/badges/custom?bg=111111&badgeColor=7316e4&textColor=e8e8e8&border=7316e4&borderWidth=2&rx=0&px=2&py=2&logo=game&leftText=Examples&rightText=DEMO)](https://tinyts.ujjwalvivek.com/examples)
[![Engine API](https://echopoint.ujjwalvivek.com/svg/badges/custom?bg=111111&badgeColor=7316e4&textColor=e8e8e8&border=7316e4&borderWidth=2&rx=0&px=2&py=2&logo=typescript&leftText=ENGINE&rightText=API)](https://tinyts.ujjwalvivek.com)
[![NPM](https://echopoint.ujjwalvivek.com/svg/badges/npm?bg=111111&badgeColor=7316e4&textColor=e8e8e8&border=7316e4&borderWidth=2&rx=0&px=2&py=2&logo=npm&package=tinyts)](https://www.npmjs.com/package/@ujjwalvivek/tinyts)

<img src="https://cdn.ujjwalvivek.com/showcase/tinyts-untitled.gif" alt="Engine API" />

A tiny, fast, TypeScript-first 2D web game engine.

**~49 KB gzipped** with all three renderers (~160 KB minified), **~34 KB gzipped** for the Canvas2D-only core - zero runtime dependencies.
Lightweight. Performant. Reliable.

## Quick Start

### Minimal Boilerplate

Load the pre-bundled global build directly via a `<script>` tag.
All engine exports are automatically mapped to the browser's global namespace:

```html
<!DOCTYPE html>
<html lang="en">
    <head>
        ...
    </head>
    <body>
        <script src="dist/tinyts.js"></script>
        <script>
            const pos = vec2(100, 100);

            engineStart({
                size: { width: 480, height: 270 },
                pixelated: true,

                update(dt) {
                    if (keyDown("KeyD")) pos.x += 120 * dt;
                    if (keyDown("KeyA")) pos.x -= 120 * dt;
                },

                render() {
                    clear(Color.fromHSL(235, 0.45, 0.05));
                    drawRect(pos, vec2(16, 16), "#e94560");
                    drawText("USE A/D TO MOVE", vec2(240, 30), {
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

### Modern ES Module Import

Install via npm and import components into your build system:

```ts
import { engineStart, vec2, clear, drawRect, Color } from "@ujjwalvivek/tinyts";

engineStart({
    size: { width: 640, height: 360 },
    render() {
        clear("#08080f");
        drawRect(vec2(320, 180), vec2(32, 32), "#f0c040");
    },
});
```

### 3. Scaffolding a TinyTS Game with Vite & TypeScript

Follow these steps to scaffold a project from scratch:

1. **Initialize your project**:

    ```bash
    npm create vite@latest my-tinyts-game -- --template vanilla-ts
    cd my-tinyts-game
    npm install @ujjwalvivek/tinyts
    ```

2. **Configure your files**:

    Update `src/main.ts` with this setup template:

    ```ts
    import { engineStart, vec2, clear, drawRect, keyDown } from "@ujjwalvivek/tinyts";

    const pos = vec2(100, 100);

    engineStart({
        size: { width: 480, height: 270 },
        pixelated: true,
        // Put the canvas in #app and fit it to that element.
        parent: document.getElementById("app")!,
        update(dt) {
            // Input tracking
            if (keyDown("KeyD") || keyDown("ArrowRight")) pos.x += 120 * dt;
            if (keyDown("KeyA") || keyDown("ArrowLeft")) pos.x -= 120 * dt;
        },
        render() {
            clear("#11111b"); // Clear background
            drawRect(pos, vec2(16, 16), "#89b4fa"); // Draw player
        },
    });
    ```

    Update `index.html`:

    ```html
    <!DOCTYPE html>
    <html lang="en">
        <head>
            <meta charset="UTF-8" />
            <title>My TinyTS Game</title>
            <style>
                body {
                    margin: 0;
                    padding: 0;
                    background: #1e1e2e;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: 100vw;
                    height: 100vh;
                    overflow: hidden;
                }
                #app {
                    width: 100%;
                    height: 100%;
                }
            </style>
        </head>
        <body>
            <div id="app"></div>
            <script type="module" src="/src/main.ts"></script>
        </body>
    </html>
    ```

3. **Run the development server**:

    ```bash
    npm run dev
    ```

## Engine Highlights

For how the loop, renderers, text, input, audio and ECS work inside, read [How TinyTS Works](ENGINE.md), also on the [docs site](https://tinyts.ujjwalvivek.com/documents/ENGINE).

| Category             | Description                                                                 |
| -------------------- | --------------------------------------------------------------------------- |
| Overall Architecture | One active engine at a time, global helpers bound to it, clean modules      |
| Game Loop            | Fixed-timestep with accumulator, alpha interpolation, frame clamping        |
| Rendering            | Unified interface, WebGPU → WebGL2 → Canvas2D, pick your own mix           |
| Input                | Bitmask state tracking, action mapping, gamepad, touch, keyboard and mouse  |
| Audio                | Full ADSR synth, voice stealing, groups, spatial audio, sequencer, ready-made songs |
| Physics              | Swept AABB, tilemap collision, spatial grid, verlet                         |
| Tilemaps & levels    | ASCII or grid maps, image tiles with variants, cave/dungeon/platformer generators, seeded `createRng` |
| ECS                  | View caching, component pooling, hierarchy, serialization, event hooks      |
| Particles            | Pooling, glow/streak/rect/sprite shapes, additive blending on every renderer, spawn areas, `fx` presets |
| API Ergonomics       | Dead-simple global helpers _plus_ full OOP access for power users           |

### Made in code, ready to use

Nothing in these needs an asset file. Each one makes something you can copy straight into a game:

| Tool | What you get |
| ---- | ------------ |
| [Texture Maker](https://tinyts.ujjwalvivek.com/examples/texture-maker/) | Your own 16px tile or sprite, built from shapes, as a PNG or the `createTexture` code |
| [Tileset Maker](https://tinyts.ujjwalvivek.com/examples/procedural-tiles/) | An 11-tile 16px tileset in four styles, as a PNG or the code that draws it |
| [Character Maker](https://tinyts.ujjwalvivek.com/examples/sprites/) | A 4-direction walking sprite sheet from a seed, with the `SpriteAnimation` setup |
| [Effect Maker](https://tinyts.ujjwalvivek.com/examples/particle-lab/) | 12 effects (explosion, fire, hit, pickup, heal, rain, snow…) as a `playEffect(x, y)` function |
| [Level Generator](https://tinyts.ujjwalvivek.com/examples/tilemap-patterns/) | A playable dungeon, cave or platformer level from one call |
| [Sound Lab](https://tinyts.ujjwalvivek.com/examples/sound-lab/) and [Sequencer Lab](https://tinyts.ujjwalvivek.com/examples/sequencer-lab/) | A `playSound({...})` line, or one of 7 ready-made songs (`music.adventure().play()`) as code |

### Which renderer do I get?

| Import                                                   | Tried in order                 | Size (gzip) |
| -------------------------------------------------------- | ------------------------------ | ----------- |
| `@ujjwalvivek/tinyts` or `dist/tinyts.js` (default)       | WebGPU → WebGL2 → Canvas2D     | ~49 KB      |
| `@ujjwalvivek/tinyts` with `webgl: true`                 | WebGL2 → Canvas2D              | ~49 KB      |
| `@ujjwalvivek/tinyts` with `webgl: false`                | Canvas2D                       | ~49 KB      |
| `@ujjwalvivek/tinyts/core`                               | Canvas2D                       | ~34 KB      |
| `core` + `renderers: [webgl2Renderer]`                   | WebGL2 → Canvas2D              | ~42 KB      |
| `core` + `renderers: [webgpuRenderer]`                   | WebGPU → Canvas2D              | ~43 KB      |
| `core` + `renderers: [webgpuRenderer, webgl2Renderer]`   | WebGPU → WebGL2 → Canvas2D     | ~49 KB      |

The flags only pick from what's already in the bundle, so they don't change its size; the `core` import is how you ship less. `getActiveEngine().renderer.type` tells you which one is running.

TinyTS implements a highly disciplined engine design thats fun to work with:

- **Zero memory leaks on restart** - `engineStop()` truly dismantles everything.
- **Embeddable** - the ES module build adds nothing to the host page's globals (the `<script>` build copies every export onto `globalThis`).
- **Quad batching** - 8192-quad batch buffer with pre-built index buffer
- **Renderer chain** - tries WebGPU (instanced rendering and a texture atlas), then WebGL2, then Canvas2D. Import `@ujjwalvivek/tinyts/core` and pick renderers to ship less
- **State-cached uniforms** - texture, shape, and shape params are tracked to avoid redundant GL calls
- **GPU-batched lines** - `drawLine()` renders through the GPU batch as transformed quads
- **GPU text** - text is drawn from a glyph atlas inside the batch, so it layers with sprites
- **Sprite batching** - rotated/flipped sprites are pre-transformed on CPU and batched, avoiding per-sprite draw calls
- **Renderer stats** - `getRendererStats()` and the debug overlay expose draw calls, batch flushes, switches and quads
- **Default font** - the MIT-licensed TinyTS font is embedded in the bundle, so there's no extra file to load
- **View caching** with reactive `updateEntityInCaches` on add/remove
- **Component pooling** via `obtain()` with `init()`/`reset()` hooks
- **Entity free list** for ID recycling
- **Serialization** via `registerComponentType` / `serialize` / `deserialize`
- **Event hooks** via `onAdded` / `onRemoved` with unsubscribe handles
- Voice pool with configurable max voices and voice stealing (oldest non-looping first)
- Audio groups (sfx, music, ambient) with per-group volume
- Spatial audio via `playSoundAt` with distance falloff and stereo panning
- `Sequencer` for pattern-based music with MIDI-to-frequency conversion; playing sequencers move forward on their own
- `music.*`: four loops (adventure, dungeon, battle, menu), three jingles (victory, gameOver, levelUp), and `music.melody("E4 G4 C5-2")` / `music.song({...})` to write your own
- Clip caching and `AudioClip` abstraction

## Development & Build

```bash
# Ensure Node.js is installed

# Clone the repository
git clone https://github.com/ujjwalvivek/tinyts.git
cd tinyts
npm install        # Install package dependencies
npm run check      # Typecheck, run ES module / CJS builds, and execute tests
npm run docs       # Generate the API Documentation site locally
npm run serve      # Start a local HTTP utility server to test examples
```

## Is This Reliable?

### Does It "Just Work"?

| Scenario                                                | Reliable?                                      |
| ------------------------------------------------------- | ---------------------------------------------- |
| Drop a `<script>` tag, call `engineStart()`, draw stuff | ✅ Yes                                         |
| Use as ES module with bundler                           | ✅ Yes                                         |
| Pixel art games with integer scaling                    | ✅ Yes                                         |
| Smooth HD games with fractional scaling                 | ✅ Yes                                         |
| Start/stop/restart engine multiple times                | ✅ Yes, zero leaks                             |
| Mobile browser with touch                               | ✅ Yes, on-screen touch controls work          |
| Gamepad support                                         | ✅ Yes, with deadzone                          |
| WebGPU/WebGL2 not available                             | ✅ Yes, auto-falls back to Canvas2D            |
| Mix Canvas2D calls with engine rendering                | ✅ Yes, `getContext()` exposes the raw context on Canvas2D |

### Runs Everywhere?

| Platform                      | Support                                                    |
| ----------------------------- | ---------------------------------------------------------- |
| Chrome / Edge (desktop)       | ✅ Full WebGL2 + Canvas2D                                  |
| Firefox (desktop)             | ✅ Full WebGL2 + Canvas2D                                  |
| Safari 15+ (desktop)          | ✅ WebGL2 + Canvas2D                                       |
| Chrome / Firefox (Android)    | ✅ WebGL2 + Canvas2D + Touch                               |
| Safari (iOS 15+)              | ✅ WebGL2 + Canvas2D + Touch                               |
| Older browsers without WebGL2 | ✅ Canvas2D fallback                                       |
| Node.js (SSR / testing)       | ✅ Headless (math, ECS, physics work; rendering needs DOM) |

### Max Performance Out of the Box?

| Optimization                                              | Present? |
| --------------------------------------------------------- | -------- |
| WebGL2 quad batching (single draw call per texture + shape) | ✅       |
| High-Performance WebGPU backend (instanced rendering + texture atlas) | ✅       |
| Pre-allocated batch Float32Array (no per-frame alloc)     | ✅       |
| Pre-built static index buffer                             | ✅       |
| GPU-batched lines                                         | ✅       |
| Texture caching                                           | ✅       |
| State-cached uniforms (avoid redundant GL calls)          | ✅       |
| Renderer instrumentation counters                         | ✅       |
| Object pooling (particles, ECS components)                | ✅       |
| SDF shapes (no per-circle geometry)                       | ✅       |
| `imageSmoothingEnabled = false` for pixel art             | ✅       |
| Framerate-independent damping (`Math.pow(damp, dt * 60)`) | ✅       |
| Spatial grid for broad-phase collision                    | ✅       |

## License

MIT License.

`TinyTS` - Designed with zero bloat, maximum performance, and straightforward readability.
