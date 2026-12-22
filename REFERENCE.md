# TinyTS Quick Reference

A cheat sheet of the TinyTS API, grouped by subsystem. For how it works inside, read [How TinyTS Works](ENGINE.md).

## Table of Contents

- [Core Module](#core-module)
  - [Engine](#engine)
  - [Input](#input)
  - [Text Input](#text-input)
  - [Math and Vectors](#math-and-vectors)
  - [Assets](#assets)
  - [ECS (Entity Component System)](#ecs-entity-component-system)
  - [Timer](#timer)
  - [Scenes](#scenes)
  - [Plugins and Debug Overlay](#plugins-and-debug-overlay)
  - [Easing and Tweens](#easing-and-tweens)
- [Rendering Module](#rendering-module)
  - [Renderer 2D](#renderer-2d)
  - [Color](#color)
  - [Camera](#camera)
  - [Sprite Animation](#sprite-animation)
  - [Procedural Textures](#procedural-textures)
- [Audio Module](#audio-module)
  - [Audio Manager and Synth](#audio-manager-and-synth)
  - [Music Sequencer](#music-sequencer)
  - [Ready-made Music](#ready-made-music)
  - [Audio Presets](#audio-presets)
- [Physics Module](#physics-module)
  - [AABB Physics](#aabb-physics)
  - [Tilemap](#tilemap)
  - [Tilemap Helpers](#tilemap-helpers)
  - [Noise](#noise)
  - [Level Generators](#level-generators)
  - [Verlet Physics](#verlet-physics)
  - [Spatial Grid](#spatial-grid)
- [FX and Particle Presets](#fx-and-particle-presets)

## Core Module

### Engine

Defined in [engine.ts](src/core/engine.ts)

- **`engineStart(config: EngineConfig): Engine`**
  Starts the game loop with fixed-timestep updates and variable rendering, and returns the engine. Only one engine runs at a time: if one is already running, it's returned unchanged.
- **`EngineConfig`**
  Engine startup configuration:
  `{ size: { width: number, height: number }, scaleMode?: ScaleMode, pixelated?: boolean, parent?: HTMLElement, canvas?: HTMLCanvasElement, renderers?: RendererBackend[], webgl?: boolean, webgpu?: boolean, post?: PostProcessingConfig, fixedHz?: number, maxSteps?: number, maxFrameDt?: number, update?: (dt: number) => void, render?: (alpha: number) => void }`

  Pass `parent` to put the canvas in that element and fit it to the element's size (tracked with a `ResizeObserver`). Without it the canvas goes in `document.body` and fits the window. A parent with no height of its own gets one from its width. Pass `canvas` to use an existing canvas element.

  `pixelated` (default `true`) keeps hard pixels when images are scaled. Set it to `false` for smooth, hand-drawn or high-resolution art.

  Renderers: the default import tries WebGPU, then WebGL2, then Canvas2D. Without `renderers`, `webgl: true` tries WebGL2 then Canvas2D, `webgl: false` uses Canvas2D only, and `webgpu: true` keeps the full chain.
  To ship less, import from `@ujjwalvivek/tinyts/core` (Canvas2D only) and list the GPU renderers you want, in the order to try them:
  ```ts
  import { engineStart } from "@ujjwalvivek/tinyts/core";
  import { webgpuRenderer } from "@ujjwalvivek/tinyts/webgpu";
  import { webgl2Renderer } from "@ujjwalvivek/tinyts/webgl2";
  engineStart({ size, renderers: [webgpuRenderer, webgl2Renderer] }); // Canvas2D is always the last fallback
  ```
  With the `core` import, `webgl` and `webgpu` do nothing (a warning says so); use `renderers`.
- **`engineStop(): void`**
  Stops the running game loop and safely cleans up canvas, input, and audio contexts.
- **`getActiveEngine(): Engine | null`**
  Returns the running engine, or `null` when none is running.
- **`stats`**
  Global object showing current performance metrics:
  `{ fps: number, avgFps: number, frameMs: number, fixedSteps: number, fixedHz: number }`
- **`frameCount: number`**
  Total number of fixed update steps elapsed since engine startup.
- **`time: number`**
  Total simulation time elapsed in seconds.
- **`alpha: number`**
  Interpolation factor (0 to 1) indicating progress between the current and next fixed update frames. Used for smooth rendering.

### Input

Defined in [input.ts](src/core/input.ts)

- **`keyDown(code: string): boolean`**
  Checks if a keyboard key is currently held down.
- **`keyPressed(code: string): boolean`**
  Checks if a keyboard key was pressed during the current frame.
- **`keyReleased(code: string): boolean`**
  Checks if a keyboard key was released during the current frame.
- **`mousePos(): { x: number, y: number }`**
  Returns the current mouse position in logical game coordinates.
- **`mouseDown(button?: number): boolean`**
  Checks if a mouse button is held down (0 for left, 1 for middle, 2 for right).
- **`mousePressed(button?: number): boolean`**
  Checks if a mouse button was clicked during the current frame.
- **`mouseReleased(button?: number): boolean`**
  Checks if a mouse button was released during the current frame.
- **`mouseWheel(): number`**
  Returns the mouse scroll wheel vertical delta.
- **`bindAction(name: string, keys: string | string[]): void`**
  Maps an action name to one or more codes: keyboard codes (`"KeyA"`, `"Space"`), mouse buttons (`"Mouse0"` is left) or gamepad buttons (`"Gamepad0"`).
- **`actionDown(name: string): boolean`**
  Checks if any key bound to the action is currently held down.
- **`actionPressed(name: string): boolean`**
  Checks if any key bound to the action was pressed this frame.
- **`actionReleased(name: string): boolean`**
  Checks if any key bound to the action was released this frame.
- **`gamepadIsDown(button: number): boolean`**
  Checks if a button is held on the active gamepad (the last one that had input).
- **`gamepadStick(stick: number): { x: number, y: number }`**
  Returns the direction of an analog stick on the active gamepad (0 for left, 1 for right).
- **`isTouchActive(): boolean`**
  Checks if a touch interaction is active.
- **`touchPos(): { x: number, y: number }`**
  Returns the active touch coordinates in logical game space.
- **`setTouchMappedToMouse(enabled: boolean): void`**
  Enables or disables mapping primary touch coordinates to `mousePos()` and primary touch press/release to left mouse button state.
- **`addTouchControls(config: TouchControlsConfig): () => void`**
  Adds an on-screen touch control overlay attached to the active engine canvas. D-pad and button presses feed the normal keyboard/action state, so existing `keyDown()`, `keyPressed()`, `actionDown()`, and `actionPressed()` checks keep working. Returns a cleanup function.
- **`removeTouchControls(): void`**
  Removes the active on-screen touch controls and releases any held touch buttons.
- **`TouchControlsVisibility`**
  Visibility mode for on-screen controls: `"auto"` shows on coarse-pointer devices, `"always"` forces display, and `"never"` keeps the overlay hidden.
- **`TouchControlButtonConfig`**
  Action button configuration:
  `{ id?: string, label: string, keys: string | string[] }`
- **`TouchControlsConfig`**
  Touch overlay configuration:
  `{ left?: string | string[], right?: string | string[], up?: string | string[], down?: string | string[], buttons?: TouchControlButtonConfig[], visibility?: TouchControlsVisibility }`

### Text Input

Defined in [textInput.ts](src/core/textInput.ts)

- **`startTextInput(initial?: string, onChange?: (value: string) => void): TextInputState`**
  Starts a text field and returns its live state: `{ value: string, cursor: number, active: boolean }`. You draw it yourself with `drawText`.
- **`processTextInput(e: KeyboardEvent): boolean`**
  Feeds a key event to the field: typing, Backspace, Delete, arrows, Home, End and paste. Enter ends the field. Returns `true` if the event was used. Call it from your own `keydown` listener.
- **`getTextInput(): TextInputState | null`**
  The active field, or `null`.
- **`stopTextInput(): void`**
  Ends the field. Keep the state from `startTextInput` if you need the final `value`.

```js
const field = startTextInput("player");
window.addEventListener("keydown", (e) => processTextInput(e));
// render(): drawText(field.value, vec2(20, 20), { color: "#fff" });
```

### Math and Vectors

Defined in [math.ts](src/core/math.ts)

- **`Vec2`** (Class)
  Vector for positions, sizes and velocities. Methods that return `this` change the vector in place; call `clone()` first to keep the original:
  - `constructor(x?: number, y?: number)`
  - `set(x: number, y: number): this`
  - `copy(v: Vec2): this`
  - `clone(): Vec2`
  - `add(v: Vec2): this`
  - `subtract(v: Vec2): this`
  - `scale(s: number): this`
  - `dot(v: Vec2): number`
  - `length(): number`
  - `lengthSquared(): number`
  - `normalize(): this`
  - `distanceTo(v: Vec2): number`
  - `lerp(v: Vec2, t: number): this`
  - `angle(): number`
  - `rotate(angle: number): this`
  - `perp(): this`
  - `floor(): this`
  - `round(): this`
- **`vec2(x?: number, y?: number): Vec2`**
  Convenience helper to instantiate a new `Vec2` object.
- **`rect(x: number, y: number, w: number, h: number): Rect`**
  Creates an object representing a 2D bounding rectangle.
- **`clamp(value: number, min: number, max: number): number`**
  Clamps a numerical value within bounds.
- **`lerp(a: number, b: number, t: number): number`**
  Linearly interpolates between two numbers.
- **`mapRange(v: number, inMin: number, inMax: number, outMin: number, outMax: number): number`**
  Maps a value from one range to another.
- **`rand(min: number, max: number): number`**
  Random float from min up to max.
- **`randInt(min: number, max: number): number`**
  Generates a pseudo-random integer in the range [min, max].
- **`choose<T>(arr: T[]): T`**
  Picks a random item from the provided array.
- **`createRng(seed?: number): Rng`**
  Seeded random generator (defined in [random.ts](src/core/random.ts)). Call `rng()` for a float in [0, 1); also `rng.range(min, max)`, `rng.int(min, max)`, `rng.pick(arr)`, `rng.chance(p)`, `rng.shuffle(arr)` and `rng.seed`. Same seed, same sequence.

### Assets

Defined in [assets.ts](src/core/assets.ts)

- **`loadImage(url: string): Promise<HTMLImageElement>`**
  Loads an image from a URL and caches it.
- **`loadText(url: string): Promise<string>`**
  Loads plain text from a URL.
- **`loadJson<T>(url: string): Promise<T>`**
  Loads and parses a JSON file from a URL.
- **`loadAssets(manifest: AssetManifest): Promise<AssetBundle>`**
  Batches requests to load multiple resources (images, sounds, files) at once.

### ECS (Entity Component System)

Defined in [ecs.ts](src/core/ecs.ts)

- **`Registry`** (Class)
  - `createEntity(): number` - Spawns a new entity ID. IDs count up and are never reused, so an ID kept after its entity is destroyed never points at a newer one.
  - `isAlive(entity: Entity): boolean` - False once the entity has been destroyed.
  - `destroyEntity(entity: Entity): void` - Destroys an entity and all its attached components.
  - `addComponent<T>(entity: Entity, componentClass: ComponentClass<T>, component: T): T` - Attaches a component instance to an entity.
  - `getComponent<T>(entity: Entity, componentClass: ComponentClass<T>): T | undefined` - Fetches component instance.
  - `hasComponent(entity: Entity, componentClass: ComponentClass<any>): boolean` - Checks for component presence.
  - `removeComponent(entity: Entity, componentClass: ComponentClass<any>): void` - Removes a component.
  - `view(...componentClasses: ComponentClass<any>[]): number[]` - Finds all entities containing all matching components. Also takes `{ with, without }`. Returns the same array until a matching entity changes.
  - `obtain<T>(componentClass, ...args): T` - Reuses a removed component if its class has `init()` or `reset()` (called with `args`), otherwise creates a new one.
  - `clear(): void` - Purges all entities and components.
- **`Parent`** (Component Class)
  Maintains entity parent hierarchies.
- **`Children`** (Component Class)
  Tracks children entities.

### Timer

Defined in [timer.ts](src/core/timer.ts)

- **`Timer`** (Class)
  A stopwatch. It counts by itself from when it's made, so there is nothing to update:
  - `constructor(useEngineTime?: boolean)` - Engine time by default, which stops when the game does; pass `false` for real time.
  - `elapsed(): number` / `elapsedMs(): number` - Time since the start, in seconds or milliseconds.
  - `done(duration: number): boolean` - True once `duration` seconds have passed.
  - `progress(duration: number): number` - From 0 to 1.
  - `remaining(duration: number): number` - Seconds left, never below 0.
  - `reset(): void` - Back to zero, and running.
  - `pause(): void` / `resume(): void` / `isPaused(): boolean`

```js
const cooldown = new Timer();
// update(): fire at most twice a second
if (keyDown("Space") && cooldown.done(0.5)) {
    fire();
    cooldown.reset();
}
```

### Scenes

Defined in [scene.ts](src/core/scene.ts)

- **`Scene`** (Class)
  Extend it and override what you need: `onEnter()`, `onExit()`, `update(dt)` and `render()`. The constructor takes a name.
- **`SceneManager`** (Class)
  A stack of scenes. Only the top one updates.
  - `constructor(config?: { renderMode?: "top" | "stack" })` - `"stack"` also draws the scenes underneath, for a pause menu over the game.
  - `push(scene: Scene): void` / `pop(): Scene | undefined` / `replace(scene: Scene): void` / `clear(): void`
  - `update(dt: number): void` / `render(): void` - Call both from your game loop.
  - `current` is the top scene and `depth` is how many there are.

```js
class Pause extends Scene {
    update() { if (keyPressed("Escape")) scenes.pop(); }
    render() { drawText("PAUSED", vec2(240, 135), { align: "center", color: "#fff" }); }
}
const scenes = new SceneManager({ renderMode: "stack" });
scenes.push(new Game("game"));   // your own Scene
scenes.push(new Pause("pause")); // the game stays visible underneath
```

### Plugins and Debug Overlay

Defined in [engine.ts](src/core/engine.ts) and [debugOverlayPlugin.ts](src/plugins/debugOverlayPlugin.ts)

- **`EnginePlugin`**
  An object with a `name` and any of `init(engine)`, `update(engine, dt)`, `render(engine, alpha)` and `destroy(engine)`. Add it with `getActiveEngine().registerPlugin(plugin)`.
- **`DebugOverlayPlugin`** (Class)
  Frame times, draw calls and particle counts on screen. F1 shows and hides it.

```js
const engine = engineStart({ /* ... */ });
engine.registerPlugin(new DebugOverlayPlugin());
```

### Easing and Tweens

Defined in [easing.ts](src/core/easing.ts)

- **`addTween(config: TweenConfig): Tween`**
  Spawns a new tween and registers it to the active engine's manager.
- **`updateTweens(dt: number): void`**
  Updates all active tweens. Called automatically by the engine.
- **`clearTweens(): void`**
  Cancels and removes all currently active tweens.
- **Easing Curves:**
  `linear`, `quadIn`, `quadOut`, `quadInOut`, `cubicIn`, `cubicOut`, `cubicInOut`, `elasticOut`, `bounceOut`, `backOut`

## Rendering Module

### Renderer 2D

Defined in [renderer2d.ts](src/render/renderer2d.ts)

- **`clear(color: string | Color): void`**
  Clears the canvas with the specified color.
- **`drawRect(pos: Vec2, size: Vec2, color: string | Color): void`**
  Draws a filled rectangle.
- **`drawRectOutline(pos: Vec2, size: Vec2, color: string | Color, thickness?: number): void`**
  Draws a hollow border rectangle.
- **`drawLine(a: Vec2, b: Vec2, color: string | Color, thickness?: number): void`**
  Draws a straight line.
- **`drawCircle(pos: Vec2, radius: number, color: string | Color): void`**
  Draws a filled circle.
- **`drawCircleOutline(pos: Vec2, radius: number, color: string | Color, thickness?: number): void`**
  Draws a hollow border circle.
- **`drawSprite(image: CanvasImageSource, pos: Vec2, size?: Vec2, options?: SpriteOptions): void`**
  Draws an image or sprite region. Supports source framing (`sourceX`, `sourceY`, `sourceWidth`, `sourceHeight`), `angle` rotation in radians, scale flipping (`flipX`, `flipY`), and rendering `color` tint overrides.
- **`refreshTexture(image: CanvasImageSource): void`**
  Call after drawing into a canvas you also draw as a sprite (a health bar, a minimap), so WebGL2 and WebGPU upload it again; they keep the first upload otherwise. Canvas2D always draws the canvas as it is.
- **`drawText(text: string, pos: Vec2, options?: TextOptions): void`**
  Draws text. Options: `size`, `font`, `color`, `align` (left/center/right) and `baseline`. When `TextOptions.font` is omitted, TinyTS uses the bundled TinyTS font.
- **`setRenderTransform(pos: Vec2, zoom: number): void`**
  Transforms drawing operations into world/camera space.
- **`resetRenderTransform(): void`**
  Resets drawing coordinates to logical screen space.
- **`createFrameBuffer(width: number, height: number): FrameBuffer`**
  Creates an offscreen canvas rendering target.
- **`bindFrameBuffer(fb: FrameBuffer | null): void`**
  Binds a framebuffer as the active drawing destination (pass `null` to return to screen).
- **`drawFrameBuffer(fb: FrameBuffer, x: number, y: number, w: number, h: number): void`**
  Draws the contents of a framebuffer to the screen.
- **`onGpuRestored(callback: (info: { rendererChanged: boolean }) => void): () => void`**
  Runs `callback` after the renderer recovers from a lost GPU. Textures and text come back on their own, but framebuffer contents don't: redraw anything you drew into a framebuffer only once. `rendererChanged` is true when WebGPU handed over to another renderer, so make your framebuffers again. Returns a function that removes the callback.
- **`getActiveRenderer(): Renderer | null`**
  The running renderer; its `type` tells you which one it is.
- **`getContext(): unknown`**
  The raw canvas context, for drawing the engine doesn't cover: a `CanvasRenderingContext2D` when Canvas2D is running.
- **`getRendererStats(): RendererStats`**
  Returns per-frame renderer instrumentation counters for the active renderer.
- **`setBlendMode(mode: 'normal' | 'add'): void`**
  `'add'` makes the following draws brighten what's underneath (glows, fire, sparks); resets to `'normal'` every frame.
- **`RendererStats`**
  Renderer instrumentation snapshot:
  `{ drawCalls: number, batchFlushes: number, textureSwitches: number, shapeSwitches: number, quads: number, overlayLineCalls: number, overlayTextCalls: number }`
  `overlayLineCalls` and `overlayTextCalls` are always 0 now that text and lines draw inside every renderer; they're kept so existing code still compiles.
- **Render backends**
  `Renderer.type` can be `"canvas2d"`, `"webgl2"`, or `"webgpu"`. WebGPU uses instanced rendering and a texture atlas; WebGL2 batches quads. `webgl2Renderer` and `webgpuRenderer` are `RendererBackend` values you can pass in `renderers`.

### Post Processing

Defined in [types.ts](src/render/types.ts)

- **`PostProcessingConfig`**
  Passed via `engineStart({ post: {...} })`.
  - `enabled?: boolean` - Master toggle (default true when object is given).
  - `resolutionScale?: number` - Global scale for intermediate targets (1.0 = full res).
  - `bloom?: BloomConfig` - Bright-pass bloom with separable gaussian blur.
  - `colorGrade?: ColorGradeConfig` - Contrast, saturation, gamma, temperature, tint.
  - `vignette?: VignetteConfig` - Screen-edge darkening.
  - `grain?: GrainConfig` - Film-grain noise overlay.
  - `atmosphere?: AtmosphereConfig` - Gradient fog rising from the bottom of the screen.

- **`BloomConfig`**
  `{ enabled?, threshold?, softKnee?, intensity?, radius?, passes?, resolutionScale? }`
  - `threshold` (default 0.72) - Luminance threshold for bright-pass extraction.
  - `softKnee` (default 0.16) - Smooth transition width around the threshold.
  - `intensity` (default 0.35) - Bloom brightness multiplier during compositing.
  - `radius` (default 1) - Blur spread radius in pixels.
  - `passes` (default 3) - Number of separable blur passes (each direction counts as one).

- **`ColorGradeConfig`**
  `{ brightness?, contrast?, saturation?, gamma?, temperature?, tint? }`
  - `brightness` (default 0) - Brightness offset added before other adjustments.
  - `contrast` (default 1) - Contrast multiplier.
  - `saturation` (default 1) - Saturation multiplier.
  - `gamma` (default 1) - Gamma correction exponent.
  - `temperature` (default 0) - Color temperature shift (negative = cooler/blue, positive = warmer/red).
  - `tint` (default [1,1,1]) - RGB tint multiplier applied before gamma.

- **`VignetteConfig`**
  `{ intensity?, radius?, softness?, color? }`
  - `intensity` (default 0) - Darkening strength.
  - `radius` (default 0.72) - Normalised inner radius of the vignette.
  - `softness` (default 0.35) - Feather width of the vignette edge.
  - `color` (default [0,0,0]) - Color applied at the screen edges.

- **`GrainConfig`**
  `{ amount?, scale?, animated? }`
  - `amount` (default 0) - Noise intensity.
  - `scale` (default 1) - Grain size in pixels.
  - `animated` (default true) - Animate the noise pattern each frame.

- **`AtmosphereConfig`**
  `{ intensity?, color?, start?, end?, noiseAmount?, noiseScale? }`
  - `intensity` (default 0) - Fog opacity (0-1).
  - `color` (default [0,0,0]) - Fog tint.
  - `start` (default 0) - Normalised height where fog begins (0 = bottom edge of screen).
  - `end` (default 1) - Normalised height where fog reaches full strength.
  - `noiseAmount` (default 0) - Amount of procedural noise variation.
  - `noiseScale` (default 128) - Scale of the noise pattern in pixels.

### Color

Defined in [color.ts](src/render/color.ts)

- **`Color`** (Class)
  Red, green, blue and alpha from 0 to 1. `copy`, `lerp`, `darken` and `lighten` change the colour in place; call `clone()` first to keep the original:
  - `constructor(r?: number, g?: number, b?: number, a?: number)`
  - `copy(c: Color): this`
  - `clone(): Color`
  - `toRGBA(): string`
  - `toHex(): string`
  - `lerp(c: Color, t: number): this`
  - `darken(amount: number): this`
  - `lighten(amount: number): this`
  - `static fromHex(hex: string): Color` - Also takes `rgb()`, `hsl()` and CSS colour names.
  - `static fromHSL(h: number, s: number, l: number, a?: number): Color` - Hue 0 to 360, saturation and lightness 0 to 1.
- **`rgb(r: number, g: number, b: number, a?: number): Color`**
  Helper mapping integer inputs [0, 255] to a Color object.
- **`hsl(h: number, s: number, l: number, a?: number): Color`**
  Helper mapping HSL values ([0, 360], [0, 100], [0, 100]) to a Color object.
- **Color Constants:**
  `WHITE`, `BLACK`, `RED`, `GREEN`, `BLUE`, `YELLOW`, `CYAN`, `MAGENTA`, `TRANSPARENT`

### Camera

Defined in [camera.ts](src/render/camera.ts)

- **`createCamera(config?: CameraConfig): Camera`**
  Instantiates a camera to handle viewport panning, zooming, and screenshakes.
- **`Camera`** (Class)
  - `follow(target: Vec2, options?: { deadZone?: Vec2, lookahead?: Vec2, speed?: number }): void` - Tracks a moving target smoothly. `stopFollow()` ends it.
  - `shake(intensity: number): void` - Shakes the screen by up to `intensity` pixels for 0.25 s.
  - `update(dt: number): void` - Advances follow and shake and keeps the camera in its bounds. Call it every update.
  - `apply(): void` - Enforces camera translation/scaling on the renderer.
  - `end(): void` - Restores default screen space coordinates.
  - `worldToScreen(worldPos: Vec2): Vec2` - Converts world to screen coordinates.
  - `screenToWorld(screenPos: Vec2): Vec2` - Converts screen to world coordinates.

### Sprite Animation

Defined in [spriteAnimation.ts](src/render/spriteAnimation.ts)

- **`new SpriteAnimation(config: SpriteAnimationConfig)`**
  Plays frames from a sprite sheet. `config` is `{ frameWidth, frameHeight, frames, speed, loop? }`: `frames` are cell numbers counted left to right, top to bottom from 0, `speed` is frames per second, and `loop` defaults to `true`.
- **`anim.update(dt: number): void`**
  Advances the animation; a long frame skips ahead several cells.
- **`anim.getSpriteOptions(sheetWidth: number): SpriteOptions`**
  The source rectangle of the current cell, to pass to `drawSprite(sheet, pos, size, options)`.
- **`anim.getFrame(): number`** / **`anim.reset(): void`**
  The current cell number, and back to the first frame.

```js
const walk = new SpriteAnimation({ frameWidth: 16, frameHeight: 16, frames: [1, 0, 2, 0], speed: 8 });
// update(dt):  walk.update(dt);
// render():    drawSprite(sheet, pos, vec2(32, 32), walk.getSpriteOptions(sheet.width));
```

### Procedural Textures

Defined in [procedural.ts](src/render/procedural.ts)

Draw textures in code instead of loading files. The [Texture Maker](https://tinyts.ujjwalvivek.com/examples/texture-maker/) example writes this code for you:

```js
const coin = createTexture((ctx) => {
    drawProceduralCircle(ctx, 8, 8, 7, "#a8641e");
    drawProceduralCircle(ctx, 8, 8, 6, "#f0b732");
}, undefined, 16);
// render(): drawSprite(coin, vec2(40, 40), vec2(16, 16));
```

- **`createTexture(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, key?: string, size?: number): HTMLCanvasElement`**
  Makes a square canvas (`size` defaults to 32) and draws into it. With a `key`, later calls with the same key return the same canvas.
- **`clearTextureCache(): void`**
  Forgets the textures cached by `key`.
- **`assets.make*Texture()`**: ready-made textures for prototypes: `Player`, `Enemy`, `Ground`, `Wall`, `Coin`, `Heart`, `Spike`, `Ladder`, `Checkpoint`, `Stone`, `Sand`, `Snow`, `Water`, `Tree` and `UI`, as in `assets.makePlayerTexture()`.
- **`drawProceduralRect`, `drawProceduralCircle`, `drawProceduralLine`, `drawProceduralPolygon`, `drawProceduralArc`, `drawProceduralEllipse`, `drawProceduralBezierCurve`, `drawProceduralText`, `drawProceduralGradientRect`, `drawProceduralGridPattern`, `drawProceduralRoundedRect`, `drawProceduralRegularPolygon`, `drawProceduralStar`, `drawProceduralRing`, `drawProceduralSector`, `drawProceduralCapsule`, `drawProceduralQuadraticCurve`**

## Audio Module

### Audio Manager and Synth

Defined in [audio.ts](src/audio/audio.ts)

- **`unlockAudio(): void`**
  Resumes the browser AudioContext on user interaction to satisfy security policies.
- **`setMasterVolume(volume: number): void`** / **`getMasterVolume(): number`**
  The overall volume, 0 to 1.
- **`playSound(params: SynthOptions): AudioHandle`**
  Synthesizes game sounds procedurally on the fly using a sound definition object:
  - `wave`: oscillator waveform type (`'sine'`, `'square'`, `'triangle'`, `'sawtooth'`, `'noise'`)
  - `frequency`: start frequency in Hz
  - `frequencySlide`: pitch sliding amount in Hz
  - `attack` / `decay` / `release`: ADSR envelope phases in seconds
  - `volume` / `pan`: volume level and stereo panning [-1, 1]
  - `tag`: custom identifier to allow batch stopping
  - `delay`: seconds to wait on the audio clock before it starts (default 0)
- **`loadAudio(url: string): Promise<AudioClip>`**
  Downloads and decodes an audio asset into an AudioBuffer.
- **`playLoadedAudio(buffer: AudioBuffer | AudioClip, options?: PlayOptions): AudioHandle`**
  Plays a decoded audio asset.
- **`playSoundAt(params: SynthOptions, worldPos: Vec2, listenerPos: Vec2, falloff?: number): AudioHandle`**
  Pans the sound by its side of the listener and fades it to silence at `falloff` units away (default 300).
- **`stopAll(): void`**
  Immediately stops all active sound channels.
- **`stopSoundsWithTag(tag: string): void`**
  Stops any sound playing under a specific tag category.

### Music Sequencer

Defined in [audio.ts](src/audio/audio.ts)

- **`midiToFreq(note: number): number`**
  Converts a MIDI pitch index to frequency (Hz).
- **`Pattern`** (Class)
  A named list of timed notes: `new Pattern(name, notes, bars = 1, beatsPerBar = 4)`. Each note is `{ beat, note, duration, velocity?, slide? }`, with `note` a MIDI number.
- **`Sequencer`** (Class)
  Plays patterns on synth tracks:
  - `constructor(bpm?: number)` (default 120); `loop` (default `true`), `bpm`, `playing`, `currentBeat`
  - `addPattern(pattern: Pattern): void`
  - `addTrack({ pattern, wave?, volume?, pan?, pitchOffset? }): void`
  - `play(): void` / `stop(): void`
  - `onBeat`, `onBar`, `onFinish` callbacks
  - `update(dt)`: optional. Once `play()` is called the engine advances it every step; a game that calls `update(dt)` itself isn't advanced twice.
  - Timing follows the audio clock: notes are scheduled 0.1 s ahead at their exact time, so slow frames don't delay or bunch them. A gap over 0.25 s (hidden tab) counts as a pause, and the song carries on from where it was. Before audio is unlocked, frame time drives it.
- **`updateSequencers(dt: number): void`**
  Advances every playing sequencer. The engine calls it; use it only without `engineStart`.

### Ready-made Music

Defined in [musicPresets.ts](src/plugins/musicPresets.ts)

Accessible via the `music.*` namespace. Each song returns a `Sequencer` that isn't playing yet; pass `{ volume, bpm }` to change it:

```js
const bgm = music.adventure();
bgm.play();               // loops until bgm.stop()
music.victory().play();   // a jingle plays once and stops
```

- Loops (16 beats): `music.adventure()` (bright, C major), `music.dungeon()` (slow, A minor), `music.battle()` (fast, E minor), `music.menu()` (calm, F major).
- Jingles that play once: `music.victory()`, `music.gameOver()`, `music.levelUp()`.
- Write your own:
  - **`music.melody(text, { step?, velocity?, length?, slide? }): TimedNote[]`** turns `"E4 G4 C5-2 . G4"` into notes: one step per word (default half a beat), `.` rests, `C5-2` holds for two steps.
  - **`music.song({ bpm, tracks, loop?, beats?, volume? }): Sequencer`** plays tracks of `{ notes, wave?, volume?, pan? }` together.
  - **`music.note(name): number`** gives the MIDI number of `"C4"`, `"F#3"` or `"Bb2"`.

### Audio Presets

Defined in [audioPresets.ts](src/plugins/audioPresets.ts)

Accessible via `sfx.*` namespace. Each returns settings for `playSound`:

- `sfx.jump`, `sfx.land`, `sfx.dash`, `sfx.bounce`, `sfx.teleport`
- `sfx.laser`, `sfx.hit`, `sfx.explosion`, `sfx.death`, `sfx.enemyDeath`
- `sfx.coin`, `sfx.powerup`, `sfx.alarm`, `sfx.blip`, `sfx.menuAccept`, `sfx.menuCancel`

Each takes optional overrides: `playSound(sfx.jump({ volume: 0.3 }))`.

## Physics Module

### AABB Physics

Defined in [aabb.ts](src/physics/aabb.ts)

- **`aabb(pos: Vec2, size: Vec2): AABB`**
  Creates an Axis-Aligned Bounding Box: `{ pos, size }`.
- **`aabbOverlap(a: AABB, b: AABB): boolean`**
  Tests if two AABBs intersect.
- **`aabbOverlapResult(a: AABB, b: AABB): OverlapResult | null`**
  Calculates the minimum translation vector required to separate two overlapping AABBs.
- **`pointInRect(point: Vec2, r: AABB): boolean`**
  Checks if a point is contained inside an AABB.
- **`aabbExpand(r: AABB, amount: number): AABB`**
  Grows an AABB by `amount` on every side.
- **`aabbCenter(r: AABB): Vec2`**
  Returns the center coordinates of an AABB.
- **`moveAABB(body: AABB, velocity: Vec2, colliders: (AABB | ColliderEntry)[], dt: number, bodyLayer?: number, ccdSubsteps?: number): MoveResult`**
  Moves a box and stops it at the colliders. Returns `{ pos, velocity, hit, normal, colliderIndex }`. Raise `ccdSubsteps` for very fast bodies.
- **`sweepAABB(body: AABB, velocity: Vec2, target: AABB, dt: number): SweepResult | null`**
  When a moving box first hits a target this step: `{ t, normal }` with `t` from 0 to 1, or `null` if it misses.

### Tilemap

Defined in [tilemap.ts](src/physics/tilemap.ts)

- **`createTilemap(width: number, height: number, tileSize: number, spriteDefs: TileDef[], initialValue?: number): TileMap`**
  Creates a grid-based map structure.
- **`tilemapFromGrid(tiles: number[][], tileSize: number, spriteDefs: TileDef[]): TileMap`**
  Creates a tilemap around an existing grid, such as a generator's `tiles`.
- **`tilemapFromString(text: string, legend: Record<string, Partial<TileDef> & { spawn?: string }>, tileSize?: number): TileMap`**
  Loads a tilemap directly from an ascii layout string.
- **`moveTilemap(body: AABB, velocity: Vec2, tilemap: TileMap, dt: number, bodyLayer?: number): MoveResult`**
  Swept collision resolver for moving AABB boxes against solid map tiles.
- **`TileMap`** (Interface)
  - `tiles: number[][]` - The grid, as `tiles[y][x]`. Change it at any time.
  - `isSolid(x: number, y: number, layer?: number): boolean` - Checks if tile coordinates contain a solid block.
  - `isSolidAABB(aabb: AABB, layer?: number): boolean` - Tests overlap between an AABB and solid tiles.
  - `worldToTile(wx: number, wy: number): { x: number, y: number }` - Converts world position to grid indices.
  - `tileToWorld(tx: number, ty: number): Vec2` - Converts grid index to world position (top-left).
  - `getSpawn(name: string, index?: number): Vec2 | null` - World position of a spawn point from a `tilemapFromString` map.
  - `render(offsetX?: number, offsetY?: number, camera?: Camera): void` - Draws each tile's `image` (or its `color` when it has none). Give `image` an array for variants; each cell keeps the same pick. Pass your camera to draw only the tiles it can see.

### Tilemap Helpers

Defined in [tilemapHelpers.ts](src/physics/tilemapHelpers.ts)

- **`fillTiles(map: TileMap, x: number, y: number, w: number, h: number, sprite: number): void`**
  Fills a rectangular section of tiles.
- **`drawLineTiles(map: TileMap, x0: number, y0: number, x1: number, y1: number, sprite: number): void`**
  Draws a grid line using Bresenham's algorithm.
- **`drawCircleTiles(map: TileMap, cx: number, cy: number, radius: number, sprite: number): void`**
  Draws a filled circular region on the map.
- **`stampTiles(map: TileMap, destX: number, destY: number, source: number[][]): void`**
  Copies a 2D grid layout matrix onto the map.
- **`stampTilemap(map: TileMap, destX: number, destY: number, source: TileMap, srcX?: number, srcY?: number, srcW?: number, srcH?: number): void`**
  Copies a rectangular region from one map onto another.

### Noise

Defined in [noise.ts](src/physics/noise.ts)

- **`noise2D(x: number, y: number, seed?: number): number`**
  Generates deterministic, continuous 2D value noise in the range [0, 1]. Each seed gives a different field.
- **`fractalNoise2D(x: number, y: number, octaves?: number, lacunarity?: number, gain?: number, seed?: number): number`**
  Layers multiple noise octaves to generate fractal landscapes or organic shapes.

### Level Generators

Defined in [generate.ts](src/physics/generate.ts)

Each returns `{ tiles, width, height, seed, start, exit, spots }` in tile coordinates. Tile codes: `0` empty, `1` wall, `2` one-way platform. The exit and every spot can be reached from the start. Pass `seed` for the same level again; `spots` sets how many item spots come back.

```ts
const level = generateDungeon(48, 32, { seed: 7 });
const map = tilemapFromGrid(level.tiles, 16, [
    { image: assets.makeGroundTexture() },
    { solid: true, image: assets.makeWallTexture() },
]);
```

- **`generateCaves(width: number, height: number, opts?: { seed?, spots?, fill?, steps? }): GeneratedLevel`**
  Top-down caves; only the largest open area is kept. Start and exit sit at opposite ends.
- **`generateDungeon(width: number, height: number, opts?: { seed?, spots?, rooms?, minRoom?, maxRoom? }): GeneratedLevel`**
  Top-down rooms joined by corridors; also returns `rooms`. Start in the first room, exit in the farthest.
- **`generatePlatformer(width: number, height: number, opts?: { seed?, spots?, maxGap?, maxStep? }): GeneratedLevel`**
  Side-view level, left to right: ground with gaps of at most `maxGap` tiles (default 3), steps of at most `maxStep` (default 2), and one-way platforms. Start and exit stand on ground.

### Verlet Physics

Defined in [verlet.ts](src/physics/verlet.ts)

- **`createVerletPoint(x: number, y: number, pinned?: boolean): VerletPoint`**
  Instantiates a particle point.
- **`createVerletStick(a: VerletPoint, b: VerletPoint, length?: number): VerletStick`**
  Links two points. `length` defaults to the distance between them now.
- **`createVerletRope(x: number, y: number, segments: number, segmentLength: number, startPinned?: boolean): VerletRope`**
  Makes a chain of `points` and `sticks` from (x, y). The first point is pinned by default; set `rope.points.at(-1).pinned = true` to pin the other end.
- **`verletIntegrate(point: VerletPoint, gravity: Vec2, dt: number): void`**
  Applies gravity to one point and moves it.
- **`verletSolveStick(stick: VerletStick): void`**
  Resolves stretching stick constraint forces.
- **`updateVerletRope(rope: VerletRope, gravity: Vec2, substeps: number, iterations: number, dt: number): void`**
  Advances a rope one step. More `iterations` make it stiffer.

### Spatial Grid

Defined in [spatialGrid.ts](src/physics/spatialGrid.ts)

- **`createSpatialGrid(cellSize: number): SpatialGrid`**
  A grid for finding what's near something without checking every pair. Clear it and insert everything again each update.
- **`SpatialGrid`** (Interface)
  - `insert(id: number, aabb: AABB): void` - Adds an id to every cell its box touches.
  - `query(aabb: AABB): Set<number>` - Ids in the cells the box touches. They are near, not always overlapping, so check with `aabbOverlap`.
  - `queryAll(): Set<number>` - Every id in the grid.
  - `queryInto(aabb: AABB, result: Set<number>): Set<number>` - Like `query`, but fills a set you reuse.
  - `clear(): void` - Empties the grid.

## FX and Particle Presets

Defined in [particlePresets.ts](src/plugins/particlePresets.ts)

Accessible via the `fx.*` namespace. Each returns an `EmitterConfig` for `getActiveEngine().particleSystem.addEmitter(...)`; pass `pos` and any overrides:

```ts
const ps = getActiveEngine().particleSystem;
ps.addEmitter(fx.explosion({ pos: vec2(x, y) }));
const torch = ps.addEmitter(fx.fire({ pos: vec2(40, 200) })); // torch.stop() to end it
```

- Bursts that end on their own: `fx.explosion`, `fx.sparkBurst`, `fx.confetti`, `fx.dust`, `fx.magicSparkle`, `fx.pickup`.
- Continuous until `stop()`: `fx.fire`, `fx.smoke`, `fx.trail`, `fx.bubble`, `fx.portal`, `fx.rain`, `fx.snow` (rain and snow fill `area`, 480 wide by default).

The engine moves particles every step and draws them at the end of the frame, so nothing more is needed. Call `renderParticles()` yourself to draw them somewhere else, such as inside your camera or under your HUD, and the engine then skips its own draw. Calling `updateParticles(dt)` yourself is still fine: they're never moved twice in one step.

Emitter options worth knowing: `shape: 'glow'` draws a soft light (pair with `additive: true` for fire and magic), `shape: 'streak'` draws a line along the velocity, and `area: vec2(w, h)` spawns anywhere in a box around `pos`. Particles look the same on Canvas2D, WebGL2 and WebGPU.

For a quick burst without an emitter:

- **`emitParticles(params: EmitParams): void`**
  Spawns `count` particles at `pos`. Also takes `life`, `speed`, `size`, `sizeEnd` and `angle` as `[min, max]`, `color` as `[start, end]`, plus `gravity`, `damping`, `additive` and `sprite`.
- **`updateParticles(dt: number): void`** / **`renderParticles(): void`**
  Optional, as described above.
- **`getActiveParticleCount(): number`** / **`clearParticles(): void`**
  How many are alive, and remove them all.
