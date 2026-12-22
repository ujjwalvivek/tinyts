# TinyTS Release Notes

## v0.3.3

- The README and docs homepage walk through the game island by island, with each picture next to its text, instead of a grid of pictures. The engine itself is unchanged.

## v0.3.2

- Untitled Game is now "Who Put the Lights Out?", an island adventure drawn like a sea chart. It replaces the grapple runner.
  - Four islands, each with a handmade town on land that comes from a seed: a meadow, a desert, a snowfield, and one where the tide comes and goes.
  - Four dungeons with keys, locks and a boss. You find an anchor hook, a mirror shield and a lantern along the way.
  - A boat to sail between the islands, and three endings.
  - It plays on a keyboard, a gamepad or a touch screen.
- WebGL2: the first time an image is drawn, the sprite drawn just before it no longer flashes that image for one frame.
- `pixelated: false` now smooths images that are drawn larger or smaller than they are, on every renderer. Before, it only smoothed the canvas and sprites kept hard pixels.

## v0.3.1

- Types work in projects that use `nodenext` or `node16` module resolution.
- `Color.fromHex()` returns a new colour each time. Before, `darken()`, `lighten()` or `lerp()` on the result changed that colour everywhere, so colours drifted while a game ran. Breakout, Snake and the camera demo showed it.
- New README. The quick reference now matches the code, and covers scenes, plugins, the debug overlay and particle bursts. The tutorial and engine guide are corrected too.

## v0.3.0

- Renderers: the default import now tries WebGPU, then WebGL2, then Canvas2D. `@ujjwalvivek/tinyts/core` ships Canvas2D only, and `@ujjwalvivek/tinyts/webgl2` and `@ujjwalvivek/tinyts/webgpu` add GPU renderers through the new `renderers` option.
- Text and lines draw inside the WebGL2 and WebGPU batches, so they layer with sprites. Semi-transparent colours, upside-down WebGL2 sprites and WebGPU framebuffers are fixed.
- Canvas: new `parent` and `canvas` options; the canvas fits its container instead of the window.
- Input: presses count once per frame, a second gamepad no longer flickers, and releasing the mouse outside the canvas no longer sticks.
- `engineStop()` frees GPU resources; colours accept `rgb()`, `hsl()` and CSS names; the voice limit counts stopped voices correctly; the font no longer requests missing files.
- `build` now builds the CommonJS file too, and `deploy` is renamed `preview`, since it serves the site locally.
- Ready-made music: `music.adventure()`, `dungeon()`, `battle()` and `menu()` loops and `victory()`, `gameOver()` and `levelUp()` jingles, plus `music.melody()` and `music.song()` to write your own. Sequencers play on their own once started, and the Sequencer Lab has a song picker.
- Music keeps time on the audio clock: notes are scheduled slightly ahead at their exact time, so long frames no longer make songs drift or bunch up, and a hidden tab resumes the song where it was. `playSound()` takes a `delay`.
- CI runs on pull requests and builds the game.
- A lost GPU no longer leaves a blank game: WebGL2 rebuilds itself when the browser restores the context, and WebGPU asks for a new device (or hands over to the next renderer if it can't get one). `onGpuRestored(callback)` tells a game when to redraw framebuffers it drew only once.
- WebGPU draws sprites, tiles, text and framebuffers the right way up; before, every image was upside down.
- WebGPU: a full texture atlas starts over instead of drawing new sprites white, so a game that loads images over time keeps working.
- `refreshTexture(canvas)` makes WebGL2 and WebGPU upload a canvas again after you draw into it; before, they kept drawing its first version.
- Particles look the same on WebGL2 and WebGPU as on Canvas2D: additive glow, streaks, rotation and sprite tints were missing on the GPU renderers. New `glow` particle shape, `area` spawning, `setBlendMode()`, a new `fx.pickup` preset, and every `fx` preset retuned to read well at game scale.
- Particles move and draw on their own: `updateParticles()` and `renderParticles()` are now optional. Calling `renderParticles()` still places them where you want, such as inside the camera.
- Tilemaps draw an `image` per tile (with variants), and new `tilemapFromGrid`, `createRng(seed)` and level generators `generateCaves`, `generateDungeon` and `generatePlatformer`. Noise takes an optional seed.
- New Texture Maker in the examples: build a 16px tile or sprite from shapes, see it repeat and move, walk through a world made with it, and take the PNG or the code. It replaces the old Procedural Tiles designer.
- New Benchmark page in the examples: six set scenes on each renderer, with frames per second, frame time, engine time and draw calls, and a Markdown table to copy.

## v0.2.1

- Exported `Voice` class, `Renderer`, `SpriteOptions`, `TextOptions`, `InputManager`, `CanvasManager`, `CanvasOptions`, `CanvasResizeListener`, `TweenManager`, `ParticleShape`, `ColorStop`, `Point2D`, and `QueryConfig` for generated docs.
- Added `deploy` script to build game, stage docs, and serve locally.
- Added a tech demo game that showcases the engine's capabilities.

Game Link: [https://tinyts.ujjwalvivek.com/game](https://tinyts.ujjwalvivek.com/game)
