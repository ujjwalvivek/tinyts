import type { Vec2 } from "../core/math.js";
import { getCanvasState, isSmooth } from "../core/canvas.js";
import { notifyGpuRestored } from "./gpuEvents.js";
import { Color } from "./color.js";
import { ensureDefaultFontFace } from "./font.js";
import { layoutText, type VersionedCanvas } from "./glyphAtlas.js";
import { vec2 } from "../core/math.js";
import type {
    FrameBuffer,
    Renderer,
    RendererBackend,
    RendererStats,
    SpriteOptions,
    TextOptions,
    PostProcessingConfig,
    BlendMode,
} from "./types.js";
import { Canvas2DRenderer } from "./rendererCanvas2d.js";

type GPUAny = any;
const GPU_BUFFER_USAGE = (globalThis as any).GPUBufferUsage;
const GPU_TEXTURE_USAGE = (globalThis as any).GPUTextureUsage;

// Instance layout: 20 floats (5 × vec4f = 80 bytes) per instance
//
//  [0..3]   posSize:  centerX, centerY, halfW, halfH
//  [4..7]   uvRect:   u0, v0, u1, v1  (atlas coordinates)
//  [8..11]  color:    r, g, b, a
//  [12..15] misc:     shapePacked, shapeParam0, shapeParam1, rotation
//  [16..19] cam:      camX, camY, camZoom, _pad
//
const FLOATS_PER_INSTANCE = 20;
const INITIAL_CAPACITY = 8192;
const ATLAS_SIZE = 2048;
const ATLAS_PAD = 1;

// WGSL Shader
//
// Instanced quad renderer.  The vertex shader generates quad corners
// procedurally from per-instance data stored in a storage buffer.
// Camera transform is read from the uniforms.  Rotation is performed
// on the GPU if the rotation type dictates.  A single atlas texture
// eliminates texture-switch flushes.
//
const SHADER = `
struct Uniforms {
  viewSize: vec2f,
  _pad: vec2f,
};

struct Instance {
  posSize: vec4f,
  uvRect:  vec4f,
  color:   vec4f,
  misc:    vec4f,
  cam:     vec4f,   // camX, camY, camZoom, _pad
};

@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var<storage, read> instances: array<Instance>;
@group(0) @binding(2) var samp: sampler;
@group(0) @binding(3) var atlas: texture_2d<f32>;

struct VOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) color: vec4f,
  @location(2) @interpolate(flat) shapeInfo: vec4f,
  @location(3) localUV: vec2f,
  @location(4) @interpolate(flat) edge: vec4f,
};

@vertex
fn vs(@builtin(vertex_index) vid: u32, @builtin(instance_index) iid: u32) -> VOut {
  let inst = instances[iid];

  // Corner selector: vid ∈ {0,1,2,3} via index buffer [0,1,2, 2,1,3]
  let right  = f32(vid & 1u);                // 0 left, 1 right
  let bottom = f32((vid & 2u) >> 1u);        // 0 top,  1 bottom

  // Offset from instance centre (±halfW, ±halfH)
  let dx = (right  * 2.0 - 1.0) * inst.posSize.z;
  let dy = (bottom * 2.0 - 1.0) * inst.posSize.w;

  // Unpack shape and rotation type
  let shapePacked = i32(inst.misc.x);
  let shape       = shapePacked % 10;
  let rotType     = shapePacked / 10;

  var sinA = 0.0;
  var cosA = 1.0;

  if (rotType == 1) {
    let angle = inst.misc.w;
    sinA = sin(angle);
    cosA = cos(angle);
  } else if (rotType == 2) {
    sinA = inst.misc.y;
    cosA = inst.misc.z;
  }

  let rx = dx * cosA - dy * sinA;
  let ry = dx * sinA + dy * cosA;

  let worldPos = vec2f(inst.posSize.x + rx, inst.posSize.y + ry);

  // Camera transform (per-instance)
  let s   = (worldPos - inst.cam.xy) * inst.cam.z;
  let ndc = s / u.viewSize * 2.0;

  var out: VOut;
  out.pos = vec4f(ndc.x, -ndc.y, 0.0, 1.0);

  // Atlas UV: rows run top to bottom, like y on screen (top verts → v0, bottom verts → v1)
  out.uv = vec2f(
    mix(inst.uvRect.x, inst.uvRect.z, right),
    mix(inst.uvRect.y, inst.uvRect.w, bottom)
  );

  // Smoothing reads up to half a texel past an image's edge, into the gap between
  // images. Stop at the middle of the edge texels, like clamp-to-edge does.
  let half  = vec2f(0.5) / vec2f(textureDimensions(atlas));
  let first = min(inst.uvRect.xy, inst.uvRect.zw);
  let last  = max(inst.uvRect.xy, inst.uvRect.zw);
  let mid   = (first + last) * 0.5;
  out.edge  = vec4f(min(first + half, mid), max(last - half, mid));

  out.color     = inst.color;
  out.shapeInfo = vec4f(f32(shape), inst.misc.y, inst.misc.z, 0.0);
  out.localUV   = vec2f(right, bottom);        // 0‥1 for SDF
  return out;
}

@fragment
fn fs(input: VOut) -> @location(0) vec4f {
  // Always sample atlas × colour.  Non-textured shapes point their
  // UVs at a 1×1 white pixel so sample = (1,1,1,1).
  let uv = select(input.uv, clamp(input.uv, input.edge.xy, input.edge.zw), SMOOTH);
  var texel = textureSample(atlas, samp, uv);
  // Smoothed textures are premultiplied, so clear pixels don't darken the edges.
  if (SMOOTH && texel.a > 0.0) { texel = vec4f(texel.rgb / texel.a, texel.a); }
  var base = texel * input.color;

  // SDF shapes
  let shape = i32(input.shapeInfo.x);
  if (shape != 0) {
    let lc = input.localUV;
    let d  = abs(lc - vec2f(0.5, 0.5));
    let aa = clamp(2.0 / (u.viewSize.x + u.viewSize.y), 0.0005, 0.05);

    if (shape == 1) {
      // Filled circle
      let dist = length(lc - vec2f(0.5, 0.5));
      base.a *= 1.0 - smoothstep(0.5 - aa, 0.5 + aa, dist);

    } else if (shape == 2) {
      // Rect outline
      let t     = input.shapeInfo.yz;
      let inner = vec2f(0.5, 0.5) - t;
      let outer = 1.0 - smoothstep(0.5 - aa, 0.5 + aa, max(d.x, d.y));
      let holeX = smoothstep(inner.x - aa, inner.x + aa, d.x);
      let holeY = smoothstep(inner.y - aa, inner.y + aa, d.y);
      base.a *= outer * (1.0 - (1.0 - holeX) * (1.0 - holeY));

    } else if (shape == 3) {
      // Circle outline
      let dist      = length(lc - vec2f(0.5, 0.5));
      let t         = input.shapeInfo.y;
      let outerEdge = 1.0 - smoothstep(0.5 - aa, 0.5 + aa, dist);
      let innerEdge = smoothstep(0.5 - t - aa, 0.5 - t + aa, dist);
      base.a *= outerEdge * innerEdge;
    }
  }

  if (base.a < 0.0039) { discard; }
  // The blend state expects premultiplied alpha; colours and textures are straight.
  return vec4f(base.rgb * base.a, base.a);
}
`;

const POST_VERTEX = `
struct VOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

@vertex
fn vs(@builtin(vertex_index) vid: u32) -> VOut {
  var p = vec2f(-1.0, 3.0);
  if (vid == 0u) {
    p = vec2f(-1.0, -1.0);
  } else if (vid == 1u) {
    p = vec2f(3.0, -1.0);
  }
  var out: VOut;
  out.pos = vec4f(p, 0.0, 1.0);
  out.uv = vec2f(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  return out;
}`;

const BRIGHT_SHADER = `${POST_VERTEX}

struct BrightUniforms {
  threshold: f32,
  softKnee: f32,
  _pad: vec2f,
};

@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var sceneTex: texture_2d<f32>;
@group(0) @binding(2) var<uniform> u: BrightUniforms;

@fragment
fn fs(input: VOut) -> @location(0) vec4f {
  let color = textureSample(sceneTex, samp, input.uv).rgb;
  let luma = dot(color, vec3f(0.2126, 0.7152, 0.0722));
  let knee = max(u.softKnee, 0.0001);
  let bloom = smoothstep(u.threshold - knee, u.threshold + knee, luma);
  return vec4f(color * bloom, 1.0);
}`;

const BLUR_SHADER = `${POST_VERTEX}

struct BlurUniforms {
  texelSize: vec2f,
  direction: vec2f,
  radius: f32,
  _pad: vec3f,
};

@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var sourceTex: texture_2d<f32>;
@group(0) @binding(2) var<uniform> u: BlurUniforms;

@fragment
fn fs(input: VOut) -> @location(0) vec4f {
  let stepUV = u.texelSize * u.direction * max(u.radius, 0.0);
  var color = textureSample(sourceTex, samp, input.uv).rgb * 0.227027;
  color += textureSample(sourceTex, samp, input.uv + stepUV * 1.384615).rgb * 0.316216;
  color += textureSample(sourceTex, samp, input.uv - stepUV * 1.384615).rgb * 0.316216;
  color += textureSample(sourceTex, samp, input.uv + stepUV * 3.230769).rgb * 0.070270;
  color += textureSample(sourceTex, samp, input.uv - stepUV * 3.230769).rgb * 0.070270;
  return vec4f(color, 1.0);
}`;

const COMPOSITE_SHADER = `${POST_VERTEX}

struct CompositeUniforms {
  viewBloomBrightness: vec4f,
  contrastSaturationGammaTemperature: vec4f,
  tintVignetteIntensity: vec4f,
  vignetteRadiusSoftnessColorRG: vec4f,
  vignetteColorBGrainAmountScaleFrame: vec4f,
  atmosphereIntensityStartEndNoise: vec4f,
  atmosphereColorNoiseScale: vec4f,
};

@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var sceneTex: texture_2d<f32>;
@group(0) @binding(2) var bloomTex: texture_2d<f32>;
@group(0) @binding(3) var<uniform> u: CompositeUniforms;

fn hash(p: vec2f) -> f32 {
  var p3 = fract(vec3f(p.x, p.y, p.x) * 0.1031);
  p3 += dot(p3, p3.yzx + vec3f(33.33));
  return fract((p3.x + p3.y) * p3.z);
}

@fragment
fn fs(input: VOut) -> @location(0) vec4f {
  var color = textureSample(sceneTex, samp, input.uv).rgb;
  color += textureSample(bloomTex, samp, input.uv).rgb * u.viewBloomBrightness.z;

  let heightFromBottom = 1.0 - input.uv.y;
  let fogBand = 1.0 - smoothstep(u.atmosphereIntensityStartEndNoise.y, u.atmosphereIntensityStartEndNoise.z, heightFromBottom);
  let fogNoise = hash(input.uv * max(u.atmosphereColorNoiseScale.w, 1.0) + u.vignetteColorBGrainAmountScaleFrame.w * 0.017) - 0.5;
  let fog = clamp(fogBand * u.atmosphereIntensityStartEndNoise.x + fogNoise * u.atmosphereIntensityStartEndNoise.w, 0.0, 1.0);
  color = mix(color, u.atmosphereColorNoiseScale.rgb, fog);

  color += u.viewBloomBrightness.w;
  color = (color - vec3f(0.5)) * max(u.contrastSaturationGammaTemperature.x, 0.0) + vec3f(0.5);
  let gray = dot(color, vec3f(0.2126, 0.7152, 0.0722));
  color = mix(vec3f(gray), color, max(u.contrastSaturationGammaTemperature.y, 0.0));
  color.r += max(u.contrastSaturationGammaTemperature.w, 0.0) * 0.08;
  color.b += max(-u.contrastSaturationGammaTemperature.w, 0.0) * 0.08;
  color *= u.tintVignetteIntensity.rgb;
  color = pow(max(color, vec3f(0.0)), vec3f(1.0 / max(u.contrastSaturationGammaTemperature.z, 0.0001)));

  let centered = input.uv - vec2f(0.5, 0.5);
  let vigEdge = smoothstep(
    u.vignetteRadiusSoftnessColorRG.x - max(u.vignetteRadiusSoftnessColorRG.y, 0.0001),
    u.vignetteRadiusSoftnessColorRG.x,
    length(centered),
  );
  let vigColor = vec3f(u.vignetteRadiusSoftnessColorRG.z, u.vignetteRadiusSoftnessColorRG.w, u.vignetteColorBGrainAmountScaleFrame.x);
  color = mix(color, vigColor, vigEdge * clamp(u.tintVignetteIntensity.w, 0.0, 1.0));

  let grain = hash(floor(input.uv * u.viewBloomBrightness.xy / max(u.vignetteColorBGrainAmountScaleFrame.z, 1.0)) + u.vignetteColorBGrainAmountScaleFrame.w) - 0.5;
  color += grain * u.vignetteColorBGrainAmountScaleFrame.y;

  return vec4f(clamp(color, vec3f(0.0), vec3f(1.0)), 1.0);
}`;

// Scratch values for drawing glyphs, so text allocates nothing per character.
const WHITE_TEXT = new Color(1, 1, 1, 1);
const GLYPH_POS = vec2();
const GLYPH_SIZE = vec2();
const GLYPH_OPTS: SpriteOptions = {};

/** A framebuffer's GPU texture and the atlas area it is copied into for drawing. */
interface WebGPUFrameBuffer {
    texture: GPUAny;
    view: GPUAny;
    region: AtlasRegion;
    /** Stand-in "image" so drawSprite finds the region. */
    image: { width: number; height: number; _tinytsAtlasRegion: AtlasRegion };
}

// Helpers

interface AtlasRegion {
    /** The atlas texture this region lives in (a restarted engine has a new one). */
    atlas?: GPUAny;
    /** Atlas generation; a cleared atlas makes older regions stale. */
    epoch?: number;
    /** `tinytsVersion` of the canvas when it was uploaded. */
    version?: number;
    x: number;
    y: number;
    w: number;
    h: number;
    u0: number;
    v0: number;
    u1: number;
    v1: number;
}

interface WebGPUPostTarget {
    texture: GPUAny;
    view: GPUAny;
    width: number;
    height: number;
}

// Renderer

/**
 * Highly optimized WebGPU renderer utilizing instanced rendering,
 * a GPU-side texture atlas with shelf packing, and hardware-accelerated
 * transformations directly in the vertex shader.
 */
export class WebGPURenderer implements Renderer {
    readonly canvas: HTMLCanvasElement;

    get type(): Renderer["type"] {
        return this.fallback?.type ?? "webgpu";
    }

    // Private state

    private frameBuffers = new Map<FrameBuffer, WebGPUFrameBuffer>();
    private boundFrameBuffer: WebGPUFrameBuffer | null = null;
    private fallback: Renderer | null = null;
    private blendMode: BlendMode = "normal";
    private pipelineAdd: GPUAny = null;
    private bindGroupAdd: GPUAny = null;

    // GPU objects
    private device: GPUAny = null;
    private context: GPUAny = null;
    private format = "";
    private pipeline: GPUAny = null;
    private brightPipeline: GPUAny = null;
    private blurPipeline: GPUAny = null;
    private compositePipeline: GPUAny = null;
    /** Smooth scaled images, from `pixelated: false`. */
    private readonly smooth: boolean;
    private sampler: GPUAny = null;
    private postSampler: GPUAny = null;
    private indexBuffer: GPUAny = null;
    private uniformBuffer: GPUAny = null;
    private brightUniformBuffer: GPUAny = null;
    private blurUniformBuffer: GPUAny = null;
    private compositeUniformBuffer: GPUAny = null;
    private instanceBuffer: GPUAny = null;
    private bindGroup: GPUAny = null;
    private postConfig?: PostProcessingConfig;

    // Atlas
    private atlasTexture: GPUAny = null;
    private atlasView: GPUAny = null;
    private atlasRegions = new WeakMap<CanvasImageSource, AtlasRegion>();
    private shelfX = 0;
    private shelfY = 0;
    private shelfRowH = 0;
    /** Bumped each time a full atlas is cleared, so older regions are packed again. */
    private atlasEpoch = 0;
    /** Atlas clears this frame; more than one means a frame needs more than the atlas holds. */
    private atlasClearsThisFrame = 0;
    private atlasWarned = false;
    private whiteU = 0;
    private whiteV = 0;

    // Instance ring
    private instanceCapacity = INITIAL_CAPACITY;
    private instanceData = new Float32Array(
        INITIAL_CAPACITY * FLOATS_PER_INSTANCE,
    );
    private instanceCount = 0;
    private uniformData = new Float32Array(4);

    // Frame state
    private frameTextureView: GPUAny = null;
    private sceneTarget: WebGPUPostTarget | null = null;
    private bloomA: WebGPUPostTarget | null = null;
    private bloomB: WebGPUPostTarget | null = null;
    private commandEncoder: GPUAny = null;
    private pass: GPUAny = null;
    private frameIndex = 0;

    // Lifecycle flags
    private ready = false;
    private initializing = false;
    private destroyed = false;
    private warned = false;
    private configuredWidth = 0;
    private configuredHeight = 0;

    // Camera / viewport (updated each frame)
    private viewWidth = 640;
    private viewHeight = 360;
    private backingScaleX = 1;
    private backingScaleY = 1;
    private camPosX = 320;
    private camPosY = 180;
    private camZoom = 1;

    private stats: RendererStats = {
        drawCalls: 0,
        batchFlushes: 0,
        textureSwitches: 0,
        shapeSwitches: 0,
        quads: 0,
        overlayLineCalls: 0,
        overlayTextCalls: 0,
    };

    // Constructor

    /** Builds the renderer to use if WebGPU can't start (the rest of the chain). */
    private readonly next: () => Renderer;

    constructor(
        canvas: HTMLCanvasElement,
        next: () => Renderer = () => new Canvas2DRenderer(canvas),
    ) {
        this.canvas = canvas;
        this.next = next;
        this.smooth = isSmooth(canvas);
        const state = getCanvasState();
        this.viewWidth =
            state?.canvas === canvas ? state.logicalWidth : canvas.width;
        this.viewHeight =
            state?.canvas === canvas ? state.logicalHeight : canvas.height;
        this.backingScaleX = state?.canvas === canvas ? state.backingScaleX : 1;
        this.backingScaleY = state?.canvas === canvas ? state.backingScaleY : 1;
        void this.init();
    }

    // Async initialisation

    private async init(): Promise<void> {
        if (this.initializing) return;
        this.initializing = true;

        const gpu = (navigator as Navigator & { gpu?: GPUAny }).gpu;
        if (!gpu) {
            this.activateFallback("navigator.gpu is not available");
            return;
        }
        if (!GPU_BUFFER_USAGE || !GPU_TEXTURE_USAGE) {
            this.activateFallback("WebGPU usage constants are not available");
            return;
        }

        let adapter: GPUAny = null;
        try {
            adapter = await gpu.requestAdapter();
        } catch (err) {
            this.activateFallback(`requestAdapter() failed: ${String(err)}`);
            return;
        }
        if (this.destroyed) return;
        if (!adapter) {
            this.activateFallback("requestAdapter() returned null");
            return;
        }

        try {
            this.device = await adapter.requestDevice();
        } catch (err) {
            this.activateFallback(`requestDevice() failed: ${String(err)}`);
            return;
        }
        // engineStop() ran while the device was being requested.
        if (this.destroyed) {
            this.device.destroy?.();
            this.device = null;
            return;
        }
        // The GPU can go away (driver reset, too many tabs, a laptop switching
        // graphics cards). Build everything again on a new device when it does.
        const device = this.device;
        device.lost?.then((info: GPUAny) => {
            if (this.destroyed || info?.reason === "destroyed" || this.device !== device) return;
            this.recoverFromDeviceLoss(String(info?.message ?? ""));
        });

        this.context = this.canvas.getContext("webgpu") as GPUAny;
        if (!this.context) {
            this.activateFallback("canvas.getContext('webgpu') failed");
            return;
        }

        this.format = gpu.getPreferredCanvasFormat();

        // Hard pixels unless the game asked for `pixelated: false`.
        const filter = this.smooth ? "linear" : "nearest";
        this.sampler = this.device.createSampler({
            magFilter: filter,
            minFilter: filter,
        });
        this.postSampler = this.device.createSampler({
            magFilter: "linear",
            minFilter: "linear",
            addressModeU: "clamp-to-edge",
            addressModeV: "clamp-to-edge",
        });

        // Index buffer (6 indices for one quad, reused across all instances)
        const indices = new Uint16Array([0, 1, 2, 2, 1, 3]);
        this.indexBuffer = this.createStaticBuffer(
            indices,
            GPU_BUFFER_USAGE.INDEX,
        );

        // Atlas texture
        // Same format as the canvas, so framebuffer textures can be copied in.
        this.atlasTexture = this.device.createTexture({
            size: [ATLAS_SIZE, ATLAS_SIZE],
            format: this.format,
            usage:
                GPU_TEXTURE_USAGE.TEXTURE_BINDING |
                GPU_TEXTURE_USAGE.COPY_DST |
                GPU_TEXTURE_USAGE.RENDER_ATTACHMENT,
        });
        this.atlasView = this.atlasTexture.createView();

        // White pixel at (0, 0)
        this.device.queue.writeTexture(
            { texture: this.atlasTexture, origin: { x: 0, y: 0 } },
            new Uint8Array([255, 255, 255, 255]),
            { bytesPerRow: 4 },
            { width: 1, height: 1 },
        );
        this.whiteU = 0.5 / ATLAS_SIZE;
        this.whiteV = 0.5 / ATLAS_SIZE;
        this.shelfX = 1 + ATLAS_PAD;
        this.shelfRowH = 1 + ATLAS_PAD;

        // Uniform buffer (32 bytes: viewSize + camera + padding)
        this.uniformBuffer = this.device.createBuffer({
            size: 16,
            usage: GPU_BUFFER_USAGE.UNIFORM | GPU_BUFFER_USAGE.COPY_DST,
        });
        this.brightUniformBuffer = this.device.createBuffer({
            size: 16,
            usage: GPU_BUFFER_USAGE.UNIFORM | GPU_BUFFER_USAGE.COPY_DST,
        });
        this.blurUniformBuffer = this.device.createBuffer({
            size: 48,
            usage: GPU_BUFFER_USAGE.UNIFORM | GPU_BUFFER_USAGE.COPY_DST,
        });
        this.compositeUniformBuffer = this.device.createBuffer({
            size: 112,
            usage: GPU_BUFFER_USAGE.UNIFORM | GPU_BUFFER_USAGE.COPY_DST,
        });

        // Instance storage buffer
        this.instanceBuffer = this.device.createBuffer({
            size: this.instanceCapacity * FLOATS_PER_INSTANCE * 4,
            usage: GPU_BUFFER_USAGE.STORAGE | GPU_BUFFER_USAGE.COPY_DST,
        });

        // Pipeline
        const shader = this.device.createShaderModule({ code: `const SMOOTH = ${this.smooth};\n${SHADER}` });
        // Colours leave the shader premultiplied: "one" on the destination adds rgb * a.
        const makePipeline = (dst: string) =>
            this.device.createRenderPipeline({
                layout: "auto",
                vertex: {
                    module: shader,
                    entryPoint: "vs",
                    // No vertex buffers, everything comes from the storage buffer
                },
                fragment: {
                    module: shader,
                    entryPoint: "fs",
                    targets: [
                        {
                            format: this.format,
                            blend: {
                                color: { srcFactor: "one", dstFactor: dst, operation: "add" },
                                alpha: { srcFactor: "one", dstFactor: "one-minus-src-alpha", operation: "add" },
                            },
                        },
                    ],
                },
                primitive: { topology: "triangle-list" },
            });
        this.pipeline = makePipeline("one-minus-src-alpha");
        this.pipelineAdd = makePipeline("one");

        this.brightPipeline = this.createFullscreenPipeline(BRIGHT_SHADER);
        this.blurPipeline = this.createFullscreenPipeline(BLUR_SHADER);
        this.compositePipeline =
            this.createFullscreenPipeline(COMPOSITE_SHADER);

        // Bind group
        this.bindGroup = this.createBindGroup();
        this.bindGroupAdd = this.createBindGroup(this.pipelineAdd);

        this.ready = true;
    }

    // Device loss

    private recoverFromDeviceLoss(message: string): void {
        console.warn(`[tinyts] WebGPU device lost${message ? `: ${message}` : ""}; starting it again`);
        this.ready = false;
        this.initializing = false;
        this.pass = this.commandEncoder = this.frameTextureView = null;
        this.sceneTarget = this.bloomA = this.bloomB = null;
        this.atlasRegions = new WeakMap();
        this.shelfX = this.shelfY = this.shelfRowH = 0;
        this.instanceCount = 0;
        this.configuredWidth = this.configuredHeight = 0;
        const frameBuffers = [...this.frameBuffers.keys()];
        this.frameBuffers.clear();
        this.boundFrameBuffer = null;
        this.context?.unconfigure?.();
        this.device = null;
        // If a new device can't be had, init() hands over to the next renderer.
        void this.init().then(() => {
            if (this.ready) {
                for (const fb of frameBuffers) this.attachFrameBuffer(fb);
                notifyGpuRestored();
            } else if (this.fallback) {
                // Drawing goes on with the next renderer, which doesn't know the old framebuffers.
                notifyGpuRestored(true);
            }
        });
    }

    // Fallback

    private warnUnavailable(reason: string): void {
        if (this.warned) return;
        this.warned = true;
        console.warn(`[tinyts] WebGPU renderer unavailable: ${reason}`);
    }

    private activateFallback(reason: string): void {
        if (this.destroyed) return;
        this.warnUnavailable(reason);
        if (this.fallback) return;
        try {
            this.fallback = this.next();
            this.fallback.setPostProcessing(this.postConfig);
        } catch (err) {
            console.warn("[tinyts] WebGPU fallback failed:", err);
            if (this.canvas.getContext("2d")) {
                this.fallback = new Canvas2DRenderer(this.canvas);
                this.fallback.setPostProcessing(this.postConfig);
            }
        }
    }

    // Renderer interface: frame lifecycle

    begin(): void {
        if (this.fallback) {
            this.fallback.begin();
            return;
        }
        if (!this.ready) return;

        this.resetStats();
        this.frameIndex++;
        this.atlasClearsThisFrame = 0;
        this.blendMode = "normal";
        this.instanceCount = 0;

        const state = getCanvasState();
        if (state?.canvas === this.canvas) {
            this.viewWidth = state.logicalWidth;
            this.viewHeight = state.logicalHeight;
            this.backingScaleX = state.backingScaleX;
            this.backingScaleY = state.backingScaleY;
            this.configureIfNeeded(state.backingWidth, state.backingHeight);
        }

        this.camPosX = this.viewWidth / 2;
        this.camPosY = this.viewHeight / 2;
        this.camZoom = 1;

        this.frameTextureView = this.context.getCurrentTexture().createView();
        this.ensurePostTargets();
        this.commandEncoder = null;
        this.pass = null;

    }

    end(): void {
        if (this.fallback) {
            this.fallback.end();
            return;
        }
        if (!this.ready) return;

        this.flush();

        if (this.pass) {
            this.pass.end();
            this.pass = null;
        }
        if (this.isPostEnabled() && this.sceneTarget) {
            this.renderPostProcessing();
        }
        if (this.commandEncoder) {
            this.device.queue.submit([this.commandEncoder.finish()]);
            this.commandEncoder = null;
        }
        this.frameTextureView = null;
    }

    /** Set how following draws blend; draws so far are submitted first. */
    setBlendMode(mode: BlendMode): void {
        if (this.fallback) {
            this.fallback.setBlendMode(mode);
            return;
        }
        if (mode === this.blendMode) return;
        if (this.ready) {
            // The instance buffer is reused per flush, so submit before switching.
            this.flush();
            if (this.pass) {
                this.pass.end();
                this.pass = null;
            }
            if (this.commandEncoder) {
                this.device.queue.submit([this.commandEncoder.finish()]);
                this.commandEncoder = null;
            }
        }
        this.blendMode = mode;
    }

    clear(color: string | Color): void {
        if (this.fallback) {
            this.fallback.clear(color);
            return;
        }
        if (!this.ready) return;

        // Flush and submit any prior work on the current pass
        this.flush();
        if (this.pass) {
            this.pass.end();
            this.pass = null;
        }
        if (this.commandEncoder) {
            this.device.queue.submit([this.commandEncoder.finish()]);
            this.commandEncoder = null;
        }

        const c = color instanceof Color ? color : Color.shared(color);
        this.commandEncoder = this.device.createCommandEncoder();
        this.pass = this.commandEncoder.beginRenderPass({
            colorAttachments: [
                {
                    view: this.getRenderTargetView(),
                    clearValue: { r: c.r, g: c.g, b: c.b, a: c.a },
                    loadOp: "clear",
                    storeOp: "store",
                },
            ],
        });
    }

    // Renderer interface: queries

    getContext(): unknown {
        if (this.fallback) return this.fallback.getContext();
        return this.context ?? this.device;
    }

    getStats(): RendererStats {
        if (this.fallback) return this.fallback.getStats();
        return { ...this.stats };
    }

    setPostProcessing(config?: PostProcessingConfig): void {
        this.postConfig = config;
        this.fallback?.setPostProcessing(config);
    }

    // Renderer interface: camera
    // Camera is stored per-instance, so changing it never forces a flush.

    setTransform(pos: Vec2, zoom: number): void {
        if (this.fallback) {
            this.fallback.setTransform(pos, zoom);
            return;
        }
        this.camPosX = pos.x;
        this.camPosY = pos.y;
        this.camZoom = zoom;
    }

    resetTransform(): void {
        if (this.fallback) {
            this.fallback.resetTransform();
            return;
        }
        this.camPosX = this.viewWidth / 2;
        this.camPosY = this.viewHeight / 2;
        this.camZoom = 1;
    }

    // Renderer interface: framebuffers
    // A framebuffer is a texture of its own while drawn into, and is copied into
    // a reserved atlas area when unbound, so it draws like any other sprite.

    createFrameBuffer(width: number, height: number): FrameBuffer {
        if (this.fallback)
            return this.fallback.createFrameBuffer(width, height);
        const fb: FrameBuffer = { width, height };
        if (!this.ready) return fb;
        this.attachFrameBuffer(fb);
        return fb;
    }

    /** Give a framebuffer its GPU texture and atlas space (again, after a lost device). */
    private attachFrameBuffer(fb: FrameBuffer): void {
        const { width, height } = fb;
        const region = this.reserveRegion(width, height);
        if (!region) {
            console.warn("[tinyts] WebGPU texture atlas full, framebuffer can't be drawn");
            return;
        }
        const texture = this.device.createTexture({
            size: [width, height],
            format: this.format,
            usage:
                GPU_TEXTURE_USAGE.RENDER_ATTACHMENT |
                GPU_TEXTURE_USAGE.COPY_SRC,
        });
        fb.gpuTexture = texture;
        this.frameBuffers.set(fb, {
            texture,
            view: texture.createView(),
            region,
            image: { width, height, _tinytsAtlasRegion: region },
        });
    }

    bindFrameBuffer(fb: FrameBuffer | null): void {
        if (this.fallback) {
            this.fallback.bindFrameBuffer(fb);
            return;
        }
        const next = (fb && this.frameBuffers.get(fb)) || null;
        if (!this.ready || next === this.boundFrameBuffer) {
            this.boundFrameBuffer = next;
            return;
        }
        // Finish what was drawn so far, so the next target starts clean.
        this.flush();
        if (this.pass) {
            this.pass.end();
            this.pass = null;
        }
        const done = this.boundFrameBuffer;
        if (done) {
            this.commandEncoder ??= this.device.createCommandEncoder();
            this.commandEncoder.copyTextureToTexture(
                { texture: done.texture },
                {
                    texture: this.atlasTexture,
                    origin: { x: done.region.x, y: done.region.y },
                },
                { width: done.region.w, height: done.region.h },
            );
        }
        if (this.commandEncoder) {
            this.device.queue.submit([this.commandEncoder.finish()]);
            this.commandEncoder = null;
        }
        this.boundFrameBuffer = next;
    }

    drawFrameBuffer(
        fb: FrameBuffer,
        x: number,
        y: number,
        w: number,
        h: number,
    ): void {
        if (this.fallback) {
            this.fallback.drawFrameBuffer(fb, x, y, w, h);
            return;
        }
        const rec = this.frameBuffers.get(fb);
        if (!rec || rec === this.boundFrameBuffer) return;
        GLYPH_POS.set(x, y);
        GLYPH_SIZE.set(w, h);
        this.drawSprite(rec.image as unknown as CanvasImageSource, GLYPH_POS, GLYPH_SIZE);
    }

    // Renderer interface: draw primitives

    drawRect(pos: Vec2, size: Vec2, color: string | Color): void {
        if (this.fallback) {
            this.fallback.drawRect(pos, size, color);
            return;
        }
        const c = color instanceof Color ? color : Color.shared(color);
        const wu = this.whiteU;
        const wv = this.whiteV;
        this.addInstance(
            pos.x + size.x * 0.5,
            pos.y + size.y * 0.5,
            size.x * 0.5,
            size.y * 0.5,
            wu,
            wv,
            wu,
            wv,
            c.r,
            c.g,
            c.b,
            c.a,
            0,
            0,
            0,
            0,
        );
    }

    drawCircle(pos: Vec2, radius: number, color: string | Color): void {
        if (this.fallback) {
            this.fallback.drawCircle(pos, radius, color);
            return;
        }
        const c = color instanceof Color ? color : Color.shared(color);
        const wu = this.whiteU;
        const wv = this.whiteV;
        this.addInstance(
            pos.x,
            pos.y,
            radius,
            radius,
            wu,
            wv,
            wu,
            wv,
            c.r,
            c.g,
            c.b,
            c.a,
            1,
            0,
            0,
            0,
        );
    }

    drawLine(a: Vec2, b: Vec2, color: string | Color, thickness = 1): void {
        if (this.fallback) {
            this.fallback.drawLine(a, b, color, thickness);
            return;
        }
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        if (len <= 0) return;
        const c = color instanceof Color ? color : Color.shared(color);
        const wu = this.whiteU;
        const wv = this.whiteV;
        // Line = rotated rect.
        // rotType = 2 (pre-calculated sin/cos passed in shapeParam0/shapeParam1).
        // shape = 0.
        // shapePacked = shape + rotType * 10 = 0 + 2 * 10 = 20.
        this.addInstance(
            (a.x + b.x) * 0.5,
            (a.y + b.y) * 0.5,
            len * 0.5,
            -(thickness * 0.5),
            wu,
            wv,
            wu,
            wv,
            c.r,
            c.g,
            c.b,
            c.a,
            20,
            dy / len,
            dx / len,
            0,
        );
    }

    drawRectOutline(
        pos: Vec2,
        size: Vec2,
        color: string | Color,
        thickness = 1,
    ): void {
        if (this.fallback) {
            this.fallback.drawRectOutline(pos, size, color, thickness);
            return;
        }
        const c = color instanceof Color ? color : Color.shared(color);
        const wu = this.whiteU;
        const wv = this.whiteV;
        this.addInstance(
            pos.x + size.x * 0.5,
            pos.y + size.y * 0.5,
            size.x * 0.5,
            size.y * 0.5,
            wu,
            wv,
            wu,
            wv,
            c.r,
            c.g,
            c.b,
            c.a,
            2,
            thickness / Math.max(1, size.x),
            thickness / Math.max(1, size.y),
            0,
        );
    }

    drawCircleOutline(
        pos: Vec2,
        radius: number,
        color: string | Color,
        thickness = 1,
    ): void {
        if (this.fallback) {
            this.fallback.drawCircleOutline(pos, radius, color, thickness);
            return;
        }
        const c = color instanceof Color ? color : Color.shared(color);
        const d = radius * 2;
        const wu = this.whiteU;
        const wv = this.whiteV;
        this.addInstance(
            pos.x,
            pos.y,
            radius,
            radius,
            wu,
            wv,
            wu,
            wv,
            c.r,
            c.g,
            c.b,
            c.a,
            3,
            thickness / Math.max(1, d),
            0,
            0,
        );
    }

    drawSprite(
        image: CanvasImageSource,
        pos: Vec2,
        size?: Vec2,
        options?: SpriteOptions,
    ): void {
        if (this.fallback) {
            this.fallback.drawSprite(image, pos, size, options);
            return;
        }
        if (!this.ready) return;

        const region = this.getAtlasRegion(image);
        const dw = size ? size.x : region.w;
        const dh = size ? size.y : region.h;
        if (dw <= 0 || dh <= 0) return;

        let u0 = region.u0;
        let v0 = region.v0;
        let u1 = region.u1;
        let v1 = region.v1;

        if (options) {
            const sx = options.sourceX;
            const sy = options.sourceY;
            const sw = options.sourceWidth;
            const sh = options.sourceHeight;
            if (
                sx !== undefined ||
                sy !== undefined ||
                sw !== undefined ||
                sh !== undefined
            ) {
                const rx = region.x;
                const ry = region.y;
                const rw = region.w;
                const rh = region.h;
                const x = sx ?? 0;
                const y = sy ?? 0;
                const w = sw ?? rw;
                const h = sh ?? rh;
                u0 = (rx + x) / ATLAS_SIZE;
                v0 = (ry + y) / ATLAS_SIZE;
                u1 = (rx + x + w) / ATLAS_SIZE;
                v1 = (ry + y + h) / ATLAS_SIZE;
            }
            if (options.flipX) {
                const t = u0;
                u0 = u1;
                u1 = t;
            }
            if (options.flipY) {
                const t = v0;
                v0 = v1;
                v1 = t;
            }
        }

        let r = 1;
        let g = 1;
        let b = 1;
        let a = 1;

        if (options && options.color) {
            const color = options.color;
            const tint = color instanceof Color ? color : Color.shared(color);
            r = tint.r;
            g = tint.g;
            b = tint.b;
            a = tint.a;
        }

        const angle = options ? (options.angle ?? 0) : 0;

        this.addInstance(
            pos.x + dw * 0.5,
            pos.y + dh * 0.5,
            dw * 0.5,
            dh * 0.5,
            u0,
            v0,
            u1,
            v1,
            r,
            g,
            b,
            a,
            angle !== 0 ? 10 : 0,
            0,
            0,
            angle,
        );
    }

    /** Draw text at a position, as glyph sprites so it layers like everything else. */
    drawText(text: string, pos: Vec2, options?: TextOptions): void {
        if (this.fallback) {
            this.fallback.drawText(text, pos, options);
            return;
        }
        if (!this.ready) return;
        ensureDefaultFontFace();
        const color = options?.color
            ? options.color instanceof Color
                ? options.color
                : Color.shared(options.color)
            : WHITE_TEXT;
        const pixelScale = this.boundFrameBuffer
            ? this.camZoom
            : Math.max(this.backingScaleX, this.backingScaleY) * this.camZoom;
        layoutText(text, pos.x, pos.y, options, pixelScale, (q) => {
            GLYPH_POS.set(q.x, q.y);
            GLYPH_SIZE.set(q.w, q.h);
            GLYPH_OPTS.sourceX = q.sx;
            GLYPH_OPTS.sourceY = q.sy;
            GLYPH_OPTS.sourceWidth = q.sw;
            GLYPH_OPTS.sourceHeight = q.sh;
            GLYPH_OPTS.color = color;
            this.drawSprite(q.image, GLYPH_POS, GLYPH_SIZE, GLYPH_OPTS);
        });
    }

    // Core: add instance to the ring buffer

    /**
     * Queues a new quad instance in the storage buffer.
     * @param cx - Center X coordinate.
     * @param cy - Center Y coordinate.
     * @param hw - Half-width of the quad.
     * @param hh - Half-height of the quad (can be negative to flip rendering coordinates).
     * @param u0 - Left UV coordinate.
     * @param v0 - Top UV coordinate.
     * @param u1 - Right UV coordinate.
     * @param v1 - Bottom UV coordinate.
     * @param r - Red channel tint (0-1).
     * @param g - Green channel tint (0-1).
     * @param b - Blue channel tint (0-1).
     * @param a - Alpha channel tint (0-1).
     * @param shapePacked - Shape type + rotation mode packed integer (shape + rotType * 10).
     * @param sp0 - First shape parameter or sinA.
     * @param sp1 - Second shape parameter or cosA.
     * @param angle - Rotation angle in radians (used on GPU when rotType is 1).
     */
    private addInstance(
        cx: number,
        cy: number,
        hw: number,
        hh: number,
        u0: number,
        v0: number,
        u1: number,
        v1: number,
        r: number,
        g: number,
        b: number,
        a: number,
        shapePacked: number,
        sp0: number,
        sp1: number,
        angle: number,
    ): void {
        if (!this.ready) return;
        if (this.instanceCount >= this.instanceCapacity) this.grow();
        const o = this.instanceCount * 20;
        const d = this.instanceData;
        d[o] = cx;
        d[o + 1] = cy;
        d[o + 2] = hw;
        d[o + 3] = hh;
        d[o + 4] = u0;
        d[o + 5] = v0;
        d[o + 6] = u1;
        d[o + 7] = v1;
        d[o + 8] = r;
        d[o + 9] = g;
        d[o + 10] = b;
        d[o + 11] = a;
        d[o + 12] = shapePacked;
        d[o + 13] = sp0;
        d[o + 14] = sp1;
        d[o + 15] = angle;
        d[o + 16] = this.camPosX;
        d[o + 17] = this.camPosY;
        d[o + 18] = this.camZoom;
        d[o + 19] = 0;
        this.instanceCount++;
        this.stats.quads++;
    }

    // Core: flush all queued instances in one draw call

    private flush(): void {
        if (!this.ready || this.instanceCount === 0) return;
        this.ensurePass();

        const byteLen = this.instanceCount * 20 * 4;
        this.device.queue.writeBuffer(
            this.instanceBuffer,
            0,
            this.instanceData.buffer,
            this.instanceData.byteOffset,
            byteLen,
        );

        // Uniform: viewSize only (camera is per-instance)
        this.uniformData[0] = this.viewWidth;
        this.uniformData[1] = this.viewHeight;
        this.device.queue.writeBuffer(this.uniformBuffer, 0, this.uniformData);

        const add = this.blendMode === "add";
        this.pass.setPipeline(add ? this.pipelineAdd : this.pipeline);
        this.pass.setIndexBuffer(this.indexBuffer, "uint16");
        this.pass.setBindGroup(0, add ? this.bindGroupAdd : this.bindGroup);
        this.pass.drawIndexed(6, this.instanceCount);

        this.stats.drawCalls++;
        this.stats.batchFlushes++;
        this.instanceCount = 0;
    }

    private isPostEnabled(): boolean {
        const cfg = this.postConfig;
        if (!cfg || cfg.enabled === false) return false;
        return !!(
            cfg.bloom ||
            cfg.colorGrade ||
            cfg.vignette ||
            cfg.grain ||
            cfg.atmosphere
        );
    }

    private isBloomEnabled(): boolean {
        const bloom = this.postConfig?.bloom;
        if (!bloom || bloom.enabled === false) return false;
        return (bloom.intensity ?? 0.35) > 0;
    }

    private getRenderTargetView(): GPUAny {
        if (this.boundFrameBuffer) return this.boundFrameBuffer.view;
        return this.isPostEnabled() && this.sceneTarget
            ? this.sceneTarget.view
            : this.frameTextureView;
    }

    private ensurePostTargets(): void {
        if (!this.isPostEnabled() || !this.ready) return;

        const sceneW = Math.max(1, Math.round(this.viewWidth));
        const sceneH = Math.max(1, Math.round(this.viewHeight));
        if (
            !this.sceneTarget ||
            this.sceneTarget.width !== sceneW ||
            this.sceneTarget.height !== sceneH
        ) {
            this.destroyPostTarget(this.sceneTarget);
            this.sceneTarget = this.createPostTarget(sceneW, sceneH);
        }

        const scale =
            this.postConfig?.bloom?.resolutionScale ??
            this.postConfig?.resolutionScale ??
            0.5;
        const bloomW = Math.max(1, Math.round(sceneW * scale));
        const bloomH = Math.max(1, Math.round(sceneH * scale));
        if (
            !this.bloomA ||
            !this.bloomB ||
            this.bloomA.width !== bloomW ||
            this.bloomA.height !== bloomH
        ) {
            this.destroyPostTarget(this.bloomA);
            this.destroyPostTarget(this.bloomB);
            this.bloomA = this.createPostTarget(bloomW, bloomH);
            this.bloomB = this.createPostTarget(bloomW, bloomH);
        }
    }

    private createPostTarget(width: number, height: number): WebGPUPostTarget {
        const texture = this.device.createTexture({
            size: [width, height],
            format: this.format,
            usage:
                GPU_TEXTURE_USAGE.RENDER_ATTACHMENT |
                GPU_TEXTURE_USAGE.TEXTURE_BINDING,
        });
        return {
            texture,
            view: texture.createView(),
            width,
            height,
        };
    }

    private destroyPostTarget(target: WebGPUPostTarget | null): void {
        target?.texture?.destroy?.();
    }

    /** Destroy textures and buffers, then the device (or the fallback renderer). */
    destroy(): void {
        this.destroyed = true;
        this.ready = false;
        this.fallback?.destroy();
        this.fallback = null;
        this.destroyPostTarget(this.sceneTarget);
        this.destroyPostTarget(this.bloomA);
        this.destroyPostTarget(this.bloomB);
        this.sceneTarget = this.bloomA = this.bloomB = null;
        for (const rec of this.frameBuffers.values()) rec.texture.destroy?.();
        this.frameBuffers.clear();
        this.boundFrameBuffer = null;
        this.atlasTexture?.destroy?.();
        for (const buffer of [
            this.indexBuffer,
            this.uniformBuffer,
            this.brightUniformBuffer,
            this.blurUniformBuffer,
            this.compositeUniformBuffer,
            this.instanceBuffer,
        ]) {
            buffer?.destroy?.();
        }
        this.context?.unconfigure?.();
        this.device?.destroy?.();
        this.atlasTexture = this.atlasView = this.bindGroup = this.bindGroupAdd = null;
        this.indexBuffer = this.uniformBuffer = this.instanceBuffer = null;
        this.brightUniformBuffer = this.blurUniformBuffer = null;
        this.compositeUniformBuffer = null;
        this.commandEncoder = this.pass = null;
        this.context = this.device = null;
    }

    private renderPostProcessing(): void {
        if (!this.commandEncoder) {
            this.commandEncoder = this.device.createCommandEncoder();
        }
        if (!this.sceneTarget) return;

        let bloomView = this.sceneTarget.view;
        if (this.isBloomEnabled() && this.bloomA && this.bloomB) {
            this.renderBrightPass(this.sceneTarget.view, this.bloomA);
            const passes = Math.max(
                1,
                Math.floor(this.postConfig?.bloom?.passes ?? 3),
            );
            for (let i = 0; i < passes; i++) {
                this.renderBlurPass(this.bloomA.view, this.bloomB, 1, 0);
                this.renderBlurPass(this.bloomB.view, this.bloomA, 0, 1);
            }
            bloomView = this.bloomA.view;
        }

        this.renderCompositePass(this.sceneTarget.view, bloomView);
    }

    private renderBrightPass(
        sourceView: GPUAny,
        target: WebGPUPostTarget,
    ): void {
        const bloom = this.postConfig?.bloom;
        this.device.queue.writeBuffer(
            this.brightUniformBuffer,
            0,
            new Float32Array([
                bloom?.threshold ?? 0.72,
                bloom?.softKnee ?? 0.16,
                0,
                0,
            ]),
        );
        const pass = this.commandEncoder.beginRenderPass({
            colorAttachments: [
                {
                    view: target.view,
                    loadOp: "clear",
                    storeOp: "store",
                    clearValue: { r: 0, g: 0, b: 0, a: 1 },
                },
            ],
        });
        pass.setPipeline(this.brightPipeline);
        pass.setBindGroup(
            0,
            this.createPostBindGroup(this.brightPipeline, [
                this.postSampler,
                sourceView,
                { buffer: this.brightUniformBuffer },
            ]),
        );
        pass.draw(3);
        pass.end();
        this.stats.drawCalls++;
    }

    private renderBlurPass(
        sourceView: GPUAny,
        target: WebGPUPostTarget,
        dirX: number,
        dirY: number,
    ): void {
        this.device.queue.writeBuffer(
            this.blurUniformBuffer,
            0,
            new Float32Array([
                1 / target.width,
                1 / target.height,
                dirX,
                dirY,
                this.postConfig?.bloom?.radius ?? 1,
                0,
                0,
                0,
            ]),
        );
        const pass = this.commandEncoder.beginRenderPass({
            colorAttachments: [
                {
                    view: target.view,
                    loadOp: "clear",
                    storeOp: "store",
                    clearValue: { r: 0, g: 0, b: 0, a: 1 },
                },
            ],
        });
        pass.setPipeline(this.blurPipeline);
        pass.setBindGroup(
            0,
            this.createPostBindGroup(this.blurPipeline, [
                this.postSampler,
                sourceView,
                { buffer: this.blurUniformBuffer },
            ]),
        );
        pass.draw(3);
        pass.end();
        this.stats.drawCalls++;
    }

    private renderCompositePass(sceneView: GPUAny, bloomView: GPUAny): void {
        const cfg = this.postConfig;
        const color = cfg?.colorGrade;
        const vignette = cfg?.vignette;
        const grain = cfg?.grain;
        const atmosphere = cfg?.atmosphere;
        const tint = color?.tint ?? [1, 1, 1];
        const vignetteColor = vignette?.color ?? [0, 0, 0];
        const atmosphereColor = atmosphere?.color ?? [0, 0, 0];

        this.device.queue.writeBuffer(
            this.compositeUniformBuffer,
            0,
            new Float32Array([
                this.viewWidth,
                this.viewHeight,
                this.isBloomEnabled() ? (cfg?.bloom?.intensity ?? 0.35) : 0,
                color?.brightness ?? 0,
                color?.contrast ?? 1,
                color?.saturation ?? 1,
                color?.gamma ?? 1,
                color?.temperature ?? 0,
                tint[0],
                tint[1],
                tint[2],
                vignette?.intensity ?? 0,
                vignette?.radius ?? 0.72,
                vignette?.softness ?? 0.35,
                vignetteColor[0],
                vignetteColor[1],
                vignetteColor[2],
                grain?.amount ?? 0,
                grain?.scale ?? 1,
                grain?.animated === false ? 0 : this.frameIndex,
                atmosphere?.intensity ?? 0,
                atmosphere?.start ?? 0,
                atmosphere?.end ?? 1,
                atmosphere?.noiseAmount ?? 0,
                atmosphereColor[0],
                atmosphereColor[1],
                atmosphereColor[2],
                atmosphere?.noiseScale ?? 128,
            ]),
        );
        const pass = this.commandEncoder.beginRenderPass({
            colorAttachments: [
                {
                    view: this.frameTextureView,
                    loadOp: "clear",
                    storeOp: "store",
                    clearValue: { r: 0, g: 0, b: 0, a: 1 },
                },
            ],
        });
        pass.setPipeline(this.compositePipeline);
        pass.setBindGroup(
            0,
            this.createPostBindGroup(this.compositePipeline, [
                this.postSampler,
                sceneView,
                bloomView,
                { buffer: this.compositeUniformBuffer },
            ]),
        );
        pass.draw(3);
        pass.end();
        this.stats.drawCalls++;
    }

    // Render pass management

    private ensurePass(): void {
        if (this.pass) return;
        this.commandEncoder = this.device.createCommandEncoder();
        this.pass = this.commandEncoder.beginRenderPass({
            colorAttachments: [
                {
                    view: this.getRenderTargetView(),
                    loadOp: "load",
                    storeOp: "store",
                },
            ],
        });
    }

    // Instance buffer growth

    private grow(): void {
        this.instanceCapacity *= 2;
        const newData = new Float32Array(
            this.instanceCapacity * FLOATS_PER_INSTANCE,
        );
        newData.set(this.instanceData);
        this.instanceData = newData;
        // Old buffer will be GC'd after pending GPU work completes.
        this.instanceBuffer = this.device.createBuffer({
            size: this.instanceCapacity * FLOATS_PER_INSTANCE * 4,
            usage: GPU_BUFFER_USAGE.STORAGE | GPU_BUFFER_USAGE.COPY_DST,
        });
        this.bindGroup = this.createBindGroup();
        this.bindGroupAdd = this.createBindGroup(this.pipelineAdd);
    }

    // Bind group

    private createBindGroup(pipeline: GPUAny = this.pipeline): GPUAny {
        return this.device.createBindGroup({
            layout: pipeline.getBindGroupLayout(0),
            entries: [
                { binding: 0, resource: { buffer: this.uniformBuffer } },
                { binding: 1, resource: { buffer: this.instanceBuffer } },
                { binding: 2, resource: this.sampler },
                { binding: 3, resource: this.atlasView },
            ],
        });
    }

    private createFullscreenPipeline(shaderCode: string): GPUAny {
        const shader = this.device.createShaderModule({ code: shaderCode });
        return this.device.createRenderPipeline({
            layout: "auto",
            vertex: {
                module: shader,
                entryPoint: "vs",
            },
            fragment: {
                module: shader,
                entryPoint: "fs",
                targets: [{ format: this.format }],
            },
            primitive: { topology: "triangle-list" },
        });
    }

    private createPostBindGroup(pipeline: GPUAny, resources: GPUAny[]): GPUAny {
        return this.device.createBindGroup({
            layout: pipeline.getBindGroupLayout(0),
            entries: resources.map((resource, binding) => ({
                binding,
                resource,
            })),
        });
    }

    // Atlas texture management

    /**
     * Retrieves the cached atlas region coordinates for the given image.
     * Uses direct property lookup first for max performance, falling back to Map lookup.
     * @param image - The canvas image source.
     * @returns The resolved AtlasRegion containing location and pre-calculated UVs.
     */
    private getAtlasRegion(image: CanvasImageSource): AtlasRegion {
        let region: AtlasRegion | undefined = (image as any)._tinytsAtlasRegion;
        if (region && (region.atlas !== this.atlasTexture || region.epoch !== this.atlasEpoch))
            region = undefined;
        const version = (image as VersionedCanvas).tinytsVersion;
        if (region && version !== undefined && region.version !== version) {
            return this.refreshRegion(image, region, version);
        }
        if (region) return region;
        region = this.atlasRegions.get(image);
        if (region) {
            try {
                (image as any)._tinytsAtlasRegion = region;
            } catch (_) {}
            return region;
        }
        return this.packIntoAtlas(image);
    }

    /**
     * Packs the given image into the atlas texture and copies it to GPU memory.
     * @param image - The canvas image source to pack.
     * @returns The new AtlasRegion coordinates, or a white-pixel region fallback if the atlas is full.
     */
    private packIntoAtlas(image: CanvasImageSource): AtlasRegion {
        const img = image as CanvasImageSource & {
            width?: number;
            height?: number;
            naturalWidth?: number;
            naturalHeight?: number;
        };
        const w = img.width ?? img.naturalWidth ?? 0;
        const h = img.height ?? img.naturalHeight ?? 0;

        if (w <= 0 || h <= 0) {
            // Zero-size image → white pixel
            return {
                x: 0,
                y: 0,
                w: 1,
                h: 1,
                u0: this.whiteU,
                v0: this.whiteV,
                u1: this.whiteU,
                v1: this.whiteV,
            };
        }

        let region = this.reserveRegion(w, h);
        const fits = w + ATLAS_PAD <= ATLAS_SIZE && h + ATLAS_PAD <= ATLAS_SIZE;
        if (!region && fits && this.atlasClearsThisFrame === 0) {
            // Full: start the atlas over. Images still in use pack again as they're drawn.
            this.clearAtlas();
            region = this.reserveRegion(w, h);
        }
        if (!region) {
            if (!this.atlasWarned) {
                this.atlasWarned = true;
                console.warn(
                    "[tinyts] WebGPU texture atlas full, sprite will render as white",
                );
            }
            return {
                x: 0,
                y: 0,
                w: 1,
                h: 1,
                u0: this.whiteU,
                v0: this.whiteV,
                u1: this.whiteU,
                v1: this.whiteV,
            };
        }

        try {
            this.device.queue.copyExternalImageToTexture(
                { source: image },
                {
                    texture: this.atlasTexture,
                    origin: { x: region.x, y: region.y },
                    premultipliedAlpha: this.smooth,
                },
                { width: w, height: h },
            );
        } catch (err) {
            console.warn("[tinyts] WebGPU atlas upload failed:", err);
            return {
                x: 0,
                y: 0,
                w: 1,
                h: 1,
                u0: this.whiteU,
                v0: this.whiteV,
                u1: this.whiteU,
                v1: this.whiteV,
            };
        }

        region.atlas = this.atlasTexture;
        region.epoch = this.atlasEpoch;
        region.version = (image as VersionedCanvas).tinytsVersion;
        try {
            (image as any)._tinytsAtlasRegion = region;
        } catch (_) {}
        this.atlasRegions.set(image, region);
        return region;
    }

    /**
     * Empty a full atlas so it can be packed again. Draws queued so far are
     * submitted first, and framebuffers get their space and pixels back.
     */
    private clearAtlas(): void {
        this.submitPending();
        this.atlasClearsThisFrame++;
        this.atlasEpoch++;
        this.atlasRegions = new WeakMap();
        // Keep the white pixel at (0, 0).
        this.shelfX = 1 + ATLAS_PAD;
        this.shelfY = 0;
        this.shelfRowH = 1 + ATLAS_PAD;
        let encoder: GPUAny = null;
        for (const rec of this.frameBuffers.values()) {
            const region = this.reserveRegion(rec.region.w, rec.region.h);
            if (!region) continue;
            rec.region = region;
            rec.image._tinytsAtlasRegion = region;
            if (rec === this.boundFrameBuffer) continue; // copied when unbound
            encoder ??= this.device.createCommandEncoder();
            encoder.copyTextureToTexture(
                { texture: rec.texture },
                { texture: this.atlasTexture, origin: { x: region.x, y: region.y } },
                { width: region.w, height: region.h },
            );
        }
        if (encoder) this.device.queue.submit([encoder.finish()]);
    }

    /** Submit draws queued so far, so atlas writes after this don't change them. */
    private submitPending(): void {
        this.flush();
        if (this.pass) {
            this.pass.end();
            this.pass = null;
        }
        if (this.commandEncoder) {
            this.device.queue.submit([this.commandEncoder.finish()]);
            this.commandEncoder = null;
        }
    }

    /** Shelf-pack a w x h area in the atlas, or null when it's full. */
    private reserveRegion(w: number, h: number): AtlasRegion | null {
        const pw = w + ATLAS_PAD;
        const ph = h + ATLAS_PAD;
        if (this.shelfX + pw > ATLAS_SIZE) {
            this.shelfY += this.shelfRowH;
            this.shelfX = 0;
            this.shelfRowH = 0;
        }
        if (this.shelfY + ph > ATLAS_SIZE) return null;
        const region: AtlasRegion = {
            atlas: this.atlasTexture,
            epoch: this.atlasEpoch,
            x: this.shelfX,
            y: this.shelfY,
            w,
            h,
            u0: this.shelfX / ATLAS_SIZE,
            v0: this.shelfY / ATLAS_SIZE,
            u1: (this.shelfX + w) / ATLAS_SIZE,
            v1: (this.shelfY + h) / ATLAS_SIZE,
        };
        this.shelfX += pw;
        this.shelfRowH = Math.max(this.shelfRowH, ph);
        return region;
    }

    /** Re-upload a canvas that changed (a glyph atlas, or refreshTexture()): same spot if it fits, else a new one. */
    private refreshRegion(
        image: CanvasImageSource,
        region: AtlasRegion,
        version: number,
    ): AtlasRegion {
        const img = image as HTMLCanvasElement;
        if (img.width !== region.w || img.height !== region.h) {
            return this.packIntoAtlas(image);
        }
        // Earlier draws this frame keep the old pixels.
        this.submitPending();
        try {
            this.device.queue.copyExternalImageToTexture(
                { source: image },
                { texture: this.atlasTexture, origin: { x: region.x, y: region.y }, premultipliedAlpha: this.smooth },
                { width: region.w, height: region.h },
            );
        } catch (err) {
            console.warn("[tinyts] WebGPU atlas upload failed:", err);
        }
        region.version = version;
        return region;
    }

    // GPU buffer helpers

    private createStaticBuffer(data: ArrayBufferView, usage: number): GPUAny {
        const size = Math.max(4, (data.byteLength + 3) & ~3);
        const buffer = this.device.createBuffer({
            size,
            usage,
            mappedAtCreation: true,
        });
        const dst = new Uint8Array(buffer.getMappedRange());
        dst.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
        buffer.unmap();
        return buffer;
    }

    // Canvas context configuration

    private configureIfNeeded(width: number, height: number): void {
        if (!this.ready || !this.context) return;
        if (width === this.configuredWidth && height === this.configuredHeight)
            return;
        this.configuredWidth = width;
        this.configuredHeight = height;
        this.context.configure({
            device: this.device,
            format: this.format,
            alphaMode: "opaque",
        });
    }


    // Stats

    private resetStats(): void {
        this.stats.drawCalls = 0;
        this.stats.batchFlushes = 0;
        this.stats.textureSwitches = 0;
        this.stats.shapeSwitches = 0;
        this.stats.quads = 0;
        this.stats.overlayLineCalls = 0;
        this.stats.overlayTextCalls = 0;
    }
}

/** WebGPU instanced renderer, for `EngineConfig.renderers`. Falls back to the next renderer in the list. */
export const webgpuRenderer: RendererBackend = {
    name: "webgpu",
    isAvailable: () =>
        typeof navigator !== "undefined" &&
        !!(navigator as Navigator & { gpu?: unknown }).gpu,
    create: (canvas, next) => new WebGPURenderer(canvas, next),
};
