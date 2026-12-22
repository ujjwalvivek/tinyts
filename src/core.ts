/**
 * tinyts core: the whole engine with the Canvas2D renderer only.
 * Add GPU renderers with `@ujjwalvivek/tinyts/webgl2` and `@ujjwalvivek/tinyts/webgpu`
 * and list them in `EngineConfig.renderers`.
 * @module
 */
export {
    Vec2,
    vec2,
    rect,
    clamp,
    lerp,
    mapRange,
    rand,
    randInt,
    choose,
} from "./core/math.js";
export type { Rect } from "./core/math.js";

export {
    Engine,
    engineStart,
    engineStop,
    activeEngine,
    getActiveEngine,
    stats,
    frameCount,
    time,
    alpha,
} from "./core/engine.js";
export type {
    EngineConfig,
    EngineStats,
    ScaleMode,
    EnginePlugin,
} from "./core/engine.js";

export {
    keyDown,
    keyPressed,
    keyReleased,
    mousePos,
    mouseDown,
    mousePressed,
    mouseReleased,
    mouseWheel,
    bindAction,
    actionDown,
    actionPressed,
    actionReleased,
    gamepadIsDown,
    gamepadStick,
    isTouchActive,
    touchPos,
    setTouchMappedToMouse,
    addTouchControls,
    removeTouchControls,
} from "./core/input.js";
export { InputManager } from "./core/input.js";
export type {
    TouchControlButtonConfig,
    TouchControlsConfig,
    TouchControlsVisibility,
} from "./core/input.js";

export {
    clear,
    drawRect,
    drawLine,
    drawCircle,
    drawSprite,
    refreshTexture,
    drawText,
    drawRectOutline,
    drawCircleOutline,
    getContext,
    setRenderTransform,
    resetRenderTransform,
    getActiveRenderer,
    createFrameBuffer,
    bindFrameBuffer,
    drawFrameBuffer,
    getRendererStats,
    setBlendMode,
    createRenderer,
} from "./render/renderer2d.js";
export { onGpuRestored } from "./render/gpuEvents.js";
export type { GpuRestoredInfo } from "./render/gpuEvents.js";
export { SpriteAnimation } from "./render/spriteAnimation.js";
export type { SpriteAnimationConfig } from "./render/spriteAnimation.js";
export type { FrameBuffer, RendererStats, Renderer, RendererBackend, SpriteOptions, TextOptions, BlendMode } from "./render/types.js";
export type {
    PostProcessingConfig,
    BloomConfig,
    ColorGradeConfig,
    VignetteConfig,
    GrainConfig,
    AtmosphereConfig,
} from "./render/types.js";

export {
    Color,
    rgb,
    hsl,
    WHITE,
    BLACK,
    RED,
    GREEN,
    BLUE,
    YELLOW,
    CYAN,
    MAGENTA,
    TRANSPARENT,
} from "./render/color.js";

export { loadImage, loadText, loadJson, loadAssets } from "./core/assets.js";
export type { AssetManifest, AssetBundle } from "./core/assets.js";

export {
    aabb,
    aabbOverlap,
    aabbOverlapResult,
    pointInRect,
    moveAABB,
    sweepAABB,
    aabbExpand,
    aabbCenter,
} from "./physics/aabb.js";
export type {
    AABB,
    OverlapResult,
    MoveResult,
    SweepResult,
    ColliderEntry,
} from "./physics/aabb.js";

export {
    tilemapFromString,
    createTilemap,
    tilemapFromGrid,
    moveTilemap,
} from "./physics/tilemap.js";
export type { TileDef, TileMap } from "./physics/tilemap.js";

export {
    fillTiles,
    drawLineTiles,
    drawCircleTiles,
    stampTiles,
    stampTilemap,
} from "./physics/tilemapHelpers.js";

export { noise2D, fractalNoise2D } from "./physics/noise.js";

export {
    generateCaves,
    generateDungeon,
    generatePlatformer,
} from "./physics/generate.js";
export type {
    GeneratedLevel,
    GenerateOptions,
    CaveOptions,
    DungeonOptions,
    PlatformerOptions,
    GridPoint,
    GridRoom,
} from "./physics/generate.js";

export { createRng } from "./core/random.js";
export type { Rng } from "./core/random.js";

export {
    createVerletPoint,
    createVerletStick,
    createVerletRope,
    verletIntegrate,
    verletSolveStick,
    updateVerletRope,
} from "./physics/verlet.js";
export type { VerletPoint, VerletStick, VerletRope } from "./physics/verlet.js";

export { createSpatialGrid } from "./physics/spatialGrid.js";
export type { SpatialGrid } from "./physics/spatialGrid.js";
export { CanvasManager } from "./core/canvas.js";
export type { CanvasOptions, CanvasResizeListener } from "./core/canvas.js";

export {
    Camera, createCamera
} from "./render/camera.js";
export type { CameraConfig } from "./render/camera.js";
export {
    initAudio,
    unlockAudio,
    getAudioContext,
    setMasterVolume,
    getMasterVolume,
    playSound,
    loadAudio,
    playLoadedAudio,
    playSoundAt,
    stopAll,
    stopSoundsWithTag,
    AudioManager,
    AudioClip,
    AudioHandle,
    getAudioManager,
} from "./audio/audio.js";
export { Sequencer, Pattern, midiToFreq, updateSequencers } from "./audio/audio.js";
export { Voice } from "./audio/audio.js";
export type {
    SoundParams,
    SynthOptions,
    PlayOptions,
    WaveType,
    TimedNote,
    TrackDef,
} from "./audio/audio.js";

export {
    emitParticles,
    updateParticles,
    renderParticles,
    clearParticles,
    getActiveParticleCount,
    ParticleSystem,
    Emitter,
} from "./fx/particles.js";
export type { Particle, EmitParams, EmitterConfig, ParticleShape } from "./fx/particles.js";

export {
    tween,
    addTween,
    updateTweens,
    clearTweens,
    linear,
    quadIn,
    quadOut,
    quadInOut,
    cubicIn,
    cubicOut,
    cubicInOut,
    elasticOut,
    bounceOut,
    backOut,
} from "./core/easing.js";
export { TweenManager } from "./core/easing.js";
export type { EasingFn, Tween, TweenConfig } from "./core/easing.js";

export {
    startTextInput,
    stopTextInput,
    getTextInput,
    processTextInput,
} from "./core/textInput.js";
export type { TextInputState } from "./core/textInput.js";

export { DebugOverlayPlugin } from "./plugins/debugOverlayPlugin.js";

export {
    createTexture,
    clearTextureCache,
    drawProceduralRect,
    drawProceduralCircle,
    drawProceduralLine,
    drawProceduralPolygon,
    drawProceduralArc,
    drawProceduralEllipse,
    drawProceduralBezierCurve,
    drawProceduralText,
    drawProceduralGradientRect,
    drawProceduralGridPattern,
    drawProceduralRoundedRect,
    drawProceduralRegularPolygon,
    drawProceduralStar,
    drawProceduralRing,
    drawProceduralSector,
    drawProceduralCapsule,
    drawProceduralQuadraticCurve,
} from "./render/procedural.js";
export type { ColorStop, Point2D } from "./render/procedural.js";

export * as assets from "./plugins/assets.js";
export * as fx from "./plugins/particlePresets.js";
export * as sfx from "./plugins/audioPresets.js";
export * as music from "./plugins/musicPresets.js";

export { Registry, Parent, Children } from "./core/ecs.js";
export type { Entity, Component, QueryConfig } from "./core/ecs.js";

export { Timer } from "./core/timer.js";
export { Scene, SceneManager } from "./core/scene.js";
export type { SceneRenderMode, SceneManagerConfig } from "./core/scene.js";
