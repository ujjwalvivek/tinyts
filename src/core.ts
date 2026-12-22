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
} from "./core/math";
export type { Rect } from "./core/math";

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
} from "./core/engine";
export type {
    EngineConfig,
    EngineStats,
    ScaleMode,
    EnginePlugin,
} from "./core/engine";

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
} from "./core/input";
export { InputManager } from "./core/input";
export type {
    TouchControlButtonConfig,
    TouchControlsConfig,
    TouchControlsVisibility,
} from "./core/input";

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
} from "./render/renderer2d";
export { onGpuRestored } from "./render/gpuEvents";
export type { GpuRestoredInfo } from "./render/gpuEvents";
export { SpriteAnimation } from "./render/spriteAnimation";
export type { SpriteAnimationConfig } from "./render/spriteAnimation";
export type { FrameBuffer, RendererStats, Renderer, RendererBackend, SpriteOptions, TextOptions, BlendMode } from "./render/types";
export type {
    PostProcessingConfig,
    BloomConfig,
    ColorGradeConfig,
    VignetteConfig,
    GrainConfig,
    AtmosphereConfig,
} from "./render/types";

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
} from "./render/color";

export { loadImage, loadText, loadJson, loadAssets } from "./core/assets";
export type { AssetManifest, AssetBundle } from "./core/assets";

export {
    aabb,
    aabbOverlap,
    aabbOverlapResult,
    pointInRect,
    moveAABB,
    sweepAABB,
    aabbExpand,
    aabbCenter,
} from "./physics/aabb";
export type {
    AABB,
    OverlapResult,
    MoveResult,
    SweepResult,
    ColliderEntry,
} from "./physics/aabb";

export {
    tilemapFromString,
    createTilemap,
    tilemapFromGrid,
    moveTilemap,
} from "./physics/tilemap";
export type { TileDef, TileMap } from "./physics/tilemap";

export {
    fillTiles,
    drawLineTiles,
    drawCircleTiles,
    stampTiles,
    stampTilemap,
} from "./physics/tilemapHelpers";

export { noise2D, fractalNoise2D } from "./physics/noise";

export {
    generateCaves,
    generateDungeon,
    generatePlatformer,
} from "./physics/generate";
export type {
    GeneratedLevel,
    GenerateOptions,
    CaveOptions,
    DungeonOptions,
    PlatformerOptions,
    GridPoint,
    GridRoom,
} from "./physics/generate";

export { createRng } from "./core/random";
export type { Rng } from "./core/random";

export {
    createVerletPoint,
    createVerletStick,
    createVerletRope,
    verletIntegrate,
    verletSolveStick,
    updateVerletRope,
} from "./physics/verlet";
export type { VerletPoint, VerletStick, VerletRope } from "./physics/verlet";

export { createSpatialGrid } from "./physics/spatialGrid";
export type { SpatialGrid } from "./physics/spatialGrid";
export { CanvasManager } from "./core/canvas";
export type { CanvasOptions, CanvasResizeListener } from "./core/canvas";

export {
    Camera, createCamera
} from "./render/camera";
export type { CameraConfig } from "./render/camera";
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
} from "./audio/audio";
export { Sequencer, Pattern, midiToFreq, updateSequencers } from "./audio/audio";
export { Voice } from "./audio/audio";
export type {
    SoundParams,
    SynthOptions,
    PlayOptions,
    WaveType,
    TimedNote,
    TrackDef,
} from "./audio/audio";

export {
    emitParticles,
    updateParticles,
    renderParticles,
    clearParticles,
    getActiveParticleCount,
    ParticleSystem,
    Emitter,
} from "./fx/particles";
export type { Particle, EmitParams, EmitterConfig, ParticleShape } from "./fx/particles";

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
} from "./core/easing";
export { TweenManager } from "./core/easing";
export type { EasingFn, Tween, TweenConfig } from "./core/easing";

export {
    startTextInput,
    stopTextInput,
    getTextInput,
    processTextInput,
} from "./core/textInput";
export type { TextInputState } from "./core/textInput";

export { DebugOverlayPlugin } from "./plugins/debugOverlayPlugin";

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
} from "./render/procedural";
export type { ColorStop, Point2D } from "./render/procedural";

export * as assets from "./plugins/assets";
export * as fx from "./plugins/particlePresets";
export * as sfx from "./plugins/audioPresets";
export * as music from "./plugins/musicPresets";

export { Registry, Parent, Children } from "./core/ecs";
export type { Entity, Component, QueryConfig } from "./core/ecs";

export { Timer } from "./core/timer";
export { Scene, SceneManager } from "./core/scene";
export type { SceneRenderMode, SceneManagerConfig } from "./core/scene";
