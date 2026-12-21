# TinyTS Release Notes

## Unreleased

- Renderers: the default import now tries WebGPU, then WebGL2, then Canvas2D. `@ujjwalvivek/tinyts/core` ships Canvas2D only, and `@ujjwalvivek/tinyts/webgl2` and `@ujjwalvivek/tinyts/webgpu` add GPU renderers through the new `renderers` option.
- Text and lines draw inside the WebGL2 and WebGPU batches, so they layer with sprites. Semi-transparent colours, upside-down WebGL2 sprites and WebGPU framebuffers are fixed.
- Canvas: new `parent` and `canvas` options; the canvas fits its container instead of the window.
- Input: presses count once per frame, a second gamepad no longer flickers, and releasing the mouse outside the canvas no longer sticks.
- `engineStop()` frees GPU resources; colours accept `rgb()`, `hsl()` and CSS names; the voice limit counts stopped voices correctly; the font no longer requests missing files.
- `build` now builds the CommonJS file too, and `deploy` is renamed `preview`, since it serves the site locally.
- Ready-made music: `music.adventure()`, `dungeon()`, `battle()` and `menu()` loops and `victory()`, `gameOver()` and `levelUp()` jingles, plus `music.melody()` and `music.song()` to write your own. Sequencers play on their own once started, and the Sequencer Lab has a song picker.
- Music keeps time on the audio clock: notes are scheduled slightly ahead at their exact time, so long frames no longer make songs drift or bunch up, and a hidden tab resumes the song where it was. `playSound()` takes a `delay`.
- CI runs on pull requests and builds the game.
- Particles look the same on WebGL2 and WebGPU as on Canvas2D: additive glow, streaks, rotation and sprite tints were missing on the GPU renderers. New `glow` particle shape, `area` spawning, `setBlendMode()`, a new `fx.pickup` preset, and every `fx` preset retuned to read well at game scale.
- Particles move and draw on their own: `updateParticles()` and `renderParticles()` are now optional. Calling `renderParticles()` still places them where you want, such as inside the camera.
- Tilemaps draw an `image` per tile (with variants), and new `tilemapFromGrid`, `createRng(seed)` and level generators `generateCaves`, `generateDungeon` and `generatePlatformer`. Noise takes an optional seed.

## v0.2.1

- Exported `Voice` class, `Renderer`, `SpriteOptions`, `TextOptions`, `InputManager`, `CanvasManager`, `CanvasOptions`, `CanvasResizeListener`, `TweenManager`, `ParticleShape`, `ColorStop`, `Point2D`, and `QueryConfig` for generated docs.
- Added `deploy` script to build game, stage docs, and serve locally.
- Added a tech demo game that showcases the engine's capabilities.

Game Link: [https://tinyts.ujjwalvivek.com/game](https://tinyts.ujjwalvivek.com/game)
