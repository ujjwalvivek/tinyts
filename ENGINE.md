# How TinyTS Works

This document explains what happens inside the engine: the frame loop, how a renderer is chosen, how each renderer draws, post-processing, text, input, audio and the ECS. [REFERENCE.md](REFERENCE.md) lists the API; this page is about the machinery behind it.

## 1. The frame

`engineStart(config)` builds one `Engine` and keeps it as the active engine. The global helpers (`drawSprite`, `keyDown`, `playSound` and the rest) read that engine, which is why only one runs at a time. Every frame runs in this order:

```text
requestAnimationFrame(now)
 ├─ frameDt = min(now - last, maxFrameDt)          clamp long gaps (default 0.25 s)
 ├─ poll gamepads                                    once, before anything reads input
 ├─ tweens.update(frameDt), plugin.update(frameDt)   variable step
 ├─ accumulator += frameDt
 │   while accumulator >= fixedDt and steps < maxSteps:
 │       config.update(fixedDt)                      fixed step (default 60 Hz, max 5 per frame)
 │       accumulator -= fixedDt
 │       after step 1: hide this frame's presses     a press is seen by one step only
 ├─ restore presses                                  render still sees them
 ├─ alpha = accumulator / fixedDt                    0..1, how far into the next step
 ├─ renderer.begin()
 │   config.render(alpha), plugin.render(alpha)
 ├─ renderer.end()                                   flush batches, post-processing
 └─ if a step ran: clear pressed/released bits
```

**Why fixed steps:** game logic gets the same `dt` every call, so physics and timers behave the same at 30, 60 or 144 Hz. `render(alpha)` can interpolate between the previous and current state with `alpha` so motion stays smooth when the display rate and the update rate differ.

**Spiral of death:** if a frame is so slow that it would need more than `maxSteps` updates, the extra time stays in the accumulator instead of running ever more updates. `maxFrameDt` caps a single frame's delta, so a tab coming back from the background doesn't fast-forward the game.

## 2. Choosing a renderer

A renderer is a `RendererBackend`: a name, `isAvailable()` and `create(canvas, next)`. `createRenderer` walks the list in order and uses the first one that is available and starts without throwing. Canvas2D is always appended last and never fails.

```text
default import      [webgpuRenderer, webgl2Renderer] → Canvas2D
webgl: true         [webgl2Renderer]                 → Canvas2D
webgl: false        []                               → Canvas2D
tinyts/core         renderers you pass               → Canvas2D
```

WebGPU is special: the adapter and device are requested asynchronously, so `create()` returns at once and the renderer draws nothing until the device is ready. If the request fails or the device is lost, it builds the next renderer in the list through `next()` and hands every later call to it. A game never sees a missing renderer, only a different `renderer.type`.

The `core` entry imports no GPU code, and the package is marked `"sideEffects": false`, so a bundler drops any renderer a game doesn't import.

## 3. WebGL2: one batch, flushed on state changes

WebGL2 draws everything as quads in one big vertex buffer.

- **Batch:** up to 8,192 quads. Each vertex is 8 floats (position, UV, RGBA), so one quad is 32 floats. The index buffer is built once at start-up (6 indices per quad) and never changes.
- **Transforms on the CPU:** a rotated, scaled or flipped sprite is turned into four corner positions before it goes into the batch, so rotation never forces a draw call.
- **Shapes in the fragment shader:** rectangles, circles and their outlines are signed-distance shapes chosen by a `uShape` uniform, antialiased by about one screen pixel.
- **Flushes:** the batch is drawn with one `drawElements` call when it is full, or when something that is a uniform changes: the texture, the shape kind, the camera, the blend mode or the render target. `getRendererStats()` counts these as `textureSwitches` and `shapeSwitches`.
- **Blending:** colours are passed straight (not premultiplied); the fragment shader premultiplies before writing, and the blend is `ONE, ONE_MINUS_SRC_ALPHA`.
- **Textures:** each image or canvas becomes its own GL texture, cached per object. A canvas that carries a `tinytsVersion` number is uploaded again when the number changes.

- **Lost context:** if the browser takes the GPU away (a driver reset, too many tabs), the renderer stops drawing, asks the browser to restore it, and then builds its programs and buffers again. Textures upload again the next time they are drawn, and framebuffers get new GL objects of the same size; anything drawn into a framebuffer only once has to be drawn again, which is what `onGpuRestored(callback)` is for.

The fewest draw calls come from drawing all of one shape kind and one texture together.

## 4. WebGPU: instances and one atlas

WebGPU removes most of the reasons WebGL2 flushes.

- **Instances, not vertices:** each quad is one instance of 20 floats (80 bytes) in a storage buffer: centre and half-size, UV rectangle, colour, shape kind with its parameters and rotation, and the camera. The vertex shader builds the four corners from `vertex_index`.
- **Per-instance shape and camera:** because shape and camera live in the instance, changing them doesn't end a draw call.
- **One 2048 × 2048 atlas:** every image is copied into a shared atlas texture with a shelf packer (1 px padding), so switching images doesn't end a draw call either. A white pixel at a fixed spot serves untextured shapes. When the atlas is full, draws so far are submitted and the atlas starts over empty: images still in use are copied in again as they're drawn, and framebuffers get their space back. Only a single frame that needs more than the whole atlas draws its overflow white, with one warning.
- **Framebuffers:** an off-screen target is its own texture; when it's drawn, its contents are copied into a reserved atlas region, so it batches like any sprite.
- **Buffer growth:** the instance buffer starts at 8,192 instances and doubles when a frame needs more.
- **Lost device:** when `device.lost` resolves for any reason other than shutting down, the renderer asks for a new adapter and device and builds the atlas, pipelines and framebuffer textures again; frames in between draw nothing. If no new device comes, it hands over to the next renderer in the chain. Either way `onGpuRestored` callbacks run, told whether the renderer changed.

In practice a frame is usually one draw call, unless it switches render targets or post-processing passes.

## 5. Canvas2D

Canvas2D calls the 2D context directly for each draw. There is no batching and nothing to flush, so `getRendererStats()` reports zeros. It is the smallest renderer and works everywhere, and it ignores the post-processing settings.

## 6. Text

All three renderers use the TinyTS font, which is embedded in the bundle as a data URI; the first frame waits until it has loaded.

- **Canvas2D** calls `fillText`.
- **WebGL2 and WebGPU** use a glyph atlas: for each font and pixel scale, the printable ASCII characters are drawn once in white into a 512-pixel-wide canvas, and each glyph is then drawn as a tinted sprite. The atlas grows downward when a new character appears, and its version number tells the renderer to upload it again. Up to 24 atlases are kept, least recently used first out.

Because text goes through the same batch as sprites, it layers in draw order like everything else.

## 7. Post-processing

WebGL2 and WebGPU can render the scene into an off-screen texture and finish with a post chain:

```text
scene → bright pass → blur (horizontal + vertical) × passes → composite → screen
                                                              ├─ bloom added on top
                                                              ├─ fog band from the bottom, with noise
                                                              ├─ brightness, contrast, saturation, temperature, tint, gamma
                                                              ├─ vignette
                                                              └─ film grain
```

The bloom targets run at `bloom.resolutionScale` of the scene size (default half) and blur 3 times by default. Every effect is a uniform in one composite shader, so turning one on costs no extra pass. Without a `post` config, the scene draws straight to the screen.

## 8. Input

Each key, mouse button and action keeps its state in a few bits:

| Bit | Meaning                 | Read by                     |
| --- | ----------------------- | --------------------------- |
| 1   | held down               | `keyDown`, `actionDown`     |
| 2   | went down this frame    | `keyPressed`, `actionPressed` |
| 4   | went up this frame      | `keyReleased`, `actionReleased` |

Browser events set the bits as they arrive. Bits 2 and 4 are cleared after a frame that ran at least one fixed step, and they are hidden after the first step of a frame, so a press is counted once even when a frame runs several updates.

Gamepads are polled once per frame. One pad is read at a time: the engine stays on the current pad while it has input and switches when another pad gets input, so a second or phantom device can't fight it. Sticks use a radial dead zone of 0.15. Mouse buttons released outside the canvas still clear, and touch controls feed the same key and action bits as a keyboard.

## 9. Audio

Sounds are either synthesised with the Web Audio API (`playSound`, with oscillators and noise, so nothing is downloaded) or played from loaded clips (`playAudio`). Every playing sound is a `Voice` with its own gain envelope (attack, decay, sustain, release), and voices route through named groups to a master gain.

At most 32 voices play at once. A voice leaves the list as soon as it stops; when a new one would go over the limit, the oldest voice that isn't looping is stopped. `playSoundAt` pans by horizontal offset from the listener and fades linearly to silence at the falloff distance (default 300).

## 10. ECS

Entities are numbers; components are class instances stored per component type.

- **Ids:** a removed entity's id goes on a free list and is reused.
- **Views:** `view(A, B)` or `view({ with, without })` returns the matching entities. The first call builds the result and caches it under a key made from the component types. After that, adding or removing a component updates only the cached views that include it, and a view rebuilds its array only when it was marked dirty.
- **Pooling:** `obtain()` reuses component objects from a pool per type, calling their `init()` (or else `reset()`) with the new arguments.

## 11. Measured figures

### Bundle size

Minified and gzipped with esbuild (level 9), exporting the whole API from each entry. A game that imports less is smaller.

| Build                      | Minified | Gzipped |
| -------------------------- | -------- | ------- |
| Default (all renderers)    | 146 KB   | 44.0 KB |
| `core` (Canvas2D only)     | 91 KB    | 30.1 KB |
| `core` + WebGL2            | 118 KB   | 37.4 KB |
| `core` + WebGPU            | 121 KB   | 38.7 KB |

### Draw calls per frame

Counted with `getRendererStats()` on one frame of each example. These counts depend on what the example draws, not on the machine. Canvas2D isn't listed because it doesn't batch.

| Example           | Quads | WebGL2 draw calls | WebGPU draw calls |
| ----------------- | ----- | ----------------- | ----------------- |
| pong              | 35    | 3                 | 1                 |
| breakout          | 441   | 7                 | 1                 |
| stress            | 2,000 | 8                 | 1                 |
| vampire-survivors | 199   | 24                | 1                 |
| action-rpg        | 635   | 24                | 1                 |
| platformer        | 748   | 34                | 1                 |
| match-3           | 448   | 91                | 1                 |

WebGL2's count is driven by how often a scene alternates between shapes and textures; match-3 draws each gem's fill and outline in turn, so nearly every gem flushes. WebGPU stays at one call because shape, camera and texture are all per instance.

### Frame time

Frame time depends on the GPU, the browser and the display, so it has to be measured on real machines. To measure, open an example, let it run for ten seconds and read `getActiveEngine().stats.frameMs`, or use the browser's performance panel.

| Machine | Browser | Example | Canvas2D | WebGL2 | WebGPU |
| ------- | ------- | ------- | -------- | ------ | ------ |
| _to be measured_ | | stress | | | |
