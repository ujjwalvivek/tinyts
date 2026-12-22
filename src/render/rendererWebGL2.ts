import type { Vec2 } from "../core/math.js";
import { getCanvasState, isSmooth } from "../core/canvas.js";
import { notifyGpuRestored } from "./gpuEvents.js";
import { Color } from "./color.js";
import { ensureDefaultFontFace } from "./font.js";
import { layoutText, type VersionedCanvas } from "./glyphAtlas.js";
import { vec2 } from "../core/math.js";
import type {
    Renderer,
    RendererBackend,
    SpriteOptions,
    TextOptions,
    FrameBuffer,
    RendererStats,
    PostProcessingConfig,
    BlendMode,
} from "./types.js";

const VS = `#version 300 es
in vec2 aPos;
in vec2 aUV;
in vec4 aColor;
uniform vec2 uViewSize;
uniform vec3 uCamera;
out vec2 vUV;
out vec4 vColor;
void main() {
  vec2 s = (aPos - uCamera.xy) * uCamera.z;
  vec2 c = s / uViewSize * 2.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  vUV = aUV;
  vColor = aColor;
}`;

// SDF-based shape renderer.
// uShape: 0=rect, 1=circle, 2=rect-outline, 3=circle-outline
// uShapeParams:
//   shape=2: (thickness_uv_x, thickness_uv_y, 0, 0)
//   shape=3: (thickness_uv, 0, 0, 0)
const FS = `#version 300 es
precision mediump float;
in vec2 vUV;
in vec4 vColor;
uniform sampler2D uTex;
uniform int uUseTex;
uniform int uSmooth;
uniform int uShape;
uniform vec4 uShapeParams;
uniform vec2 uPixelScale;
out vec4 fragColor;
void main() {
  vec4 base = texture(uTex, vUV);
  if (uUseTex == 1) {
    // Smoothed textures are premultiplied, so clear pixels don't darken the edges.
    if (uSmooth == 1 && base.a > 0.0) base.rgb /= base.a;
    base *= vColor;
  } else {
    base = vColor;
  }

  vec2 d = abs(vUV - 0.5);

  // Anti-alias width in UV space - estimate ~1 pixel
  // A quad covering the full viewport has uv-size 1.0,
  // so 1 pixel ~ 1.0 / uPixelScale
  // For smaller quads the AA is slightly wider, which is acceptable.
  float aa = 1.0 / (uPixelScale.x + uPixelScale.y) * 2.0;
  aa = clamp(aa, 0.0005, 0.05);

  if (uShape == 1) {
    // Circle (inscribed in the quad)
    float dist = length(vUV - 0.5);
    float radius = 0.5;
    float alpha = 1.0 - smoothstep(radius - aa, radius + aa, dist);
    base.a *= alpha;

  } else if (uShape == 2) {
    // Rect outline (border region)
    vec2 t = uShapeParams.xy;
    vec2 inner = 0.5 - t;
    float outer = 1.0 - smoothstep(0.5 - aa, 0.5 + aa, max(d.x, d.y));
    float holeX = smoothstep(inner.x - aa, inner.x + aa, d.x);
    float holeY = smoothstep(inner.y - aa, inner.y + aa, d.y);
    float alpha = outer * (1.0 - (1.0 - holeX) * (1.0 - holeY));
    base.a *= alpha;

  } else if (uShape == 3) {
    // Circle outline (ring)
    float dist = length(vUV - 0.5);
    float outerR = 0.5;
    float t = uShapeParams.x;
    float innerR = outerR - t;
    float outerEdge = 1.0 - smoothstep(outerR - aa, outerR + aa, dist);
    float innerEdge = smoothstep(innerR - aa, innerR + aa, dist);
    float alpha = outerEdge * innerEdge;
    base.a *= alpha;
  }

  if (base.a < 0.0039) discard;
  // The blend func expects premultiplied alpha; colours and textures are straight.
  fragColor = vec4(base.rgb * base.a, base.a);
}`;

const POST_VS = `#version 300 es
precision mediump float;
out vec2 vUV;
void main() {
  vec2 p = gl_VertexID == 0 ? vec2(-1.0, -1.0) : (gl_VertexID == 1 ? vec2(3.0, -1.0) : vec2(-1.0, 3.0));
  vUV = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const BRIGHT_FS = `#version 300 es
precision mediump float;
in vec2 vUV;
uniform sampler2D uScene;
uniform float uThreshold;
uniform float uSoftKnee;
out vec4 fragColor;
void main() {
  vec3 color = texture(uScene, vUV).rgb;
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  float knee = max(uSoftKnee, 0.0001);
  float bloom = smoothstep(uThreshold - knee, uThreshold + knee, luma);
  fragColor = vec4(color * bloom, 1.0);
}`;

const BLUR_FS = `#version 300 es
precision mediump float;
in vec2 vUV;
uniform sampler2D uTex;
uniform vec2 uTexelSize;
uniform vec2 uDirection;
uniform float uRadius;
out vec4 fragColor;
void main() {
  vec2 stepUV = uTexelSize * uDirection * max(uRadius, 0.0);
  vec3 color = texture(uTex, vUV).rgb * 0.227027;
  color += texture(uTex, vUV + stepUV * 1.384615).rgb * 0.316216;
  color += texture(uTex, vUV - stepUV * 1.384615).rgb * 0.316216;
  color += texture(uTex, vUV + stepUV * 3.230769).rgb * 0.070270;
  color += texture(uTex, vUV - stepUV * 3.230769).rgb * 0.070270;
  fragColor = vec4(color, 1.0);
}`;

const COMPOSITE_FS = `#version 300 es
precision mediump float;
in vec2 vUV;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uViewSize;
uniform float uBloomIntensity;
uniform float uBrightness;
uniform float uContrast;
uniform float uSaturation;
uniform float uGamma;
uniform float uTemperature;
uniform vec3 uTint;
uniform float uVignetteIntensity;
uniform float uVignetteRadius;
uniform float uVignetteSoftness;
uniform vec3 uVignetteColor;
uniform float uGrainAmount;
uniform float uGrainScale;
uniform float uGrainFrame;
uniform float uAtmosphereIntensity;
uniform vec3 uAtmosphereColor;
uniform float uAtmosphereStart;
uniform float uAtmosphereEnd;
uniform float uAtmosphereNoiseAmount;
uniform float uAtmosphereNoiseScale;
out vec4 fragColor;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec3 color = texture(uScene, vUV).rgb;
  vec3 bloom = texture(uBloom, vUV).rgb * uBloomIntensity;
  color += bloom;

  float heightFromBottom = vUV.y;
  float fogBand = 1.0 - smoothstep(uAtmosphereStart, uAtmosphereEnd, heightFromBottom);
  float fogNoise = hash(vUV * max(uAtmosphereNoiseScale, 1.0) + uGrainFrame * 0.017) - 0.5;
  float fog = clamp(fogBand * uAtmosphereIntensity + fogNoise * uAtmosphereNoiseAmount, 0.0, 1.0);
  color = mix(color, uAtmosphereColor, fog);

  color += uBrightness;
  color = (color - 0.5) * max(uContrast, 0.0) + 0.5;
  float gray = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = mix(vec3(gray), color, max(uSaturation, 0.0));
  color.r += max(uTemperature, 0.0) * 0.08;
  color.b += max(-uTemperature, 0.0) * 0.08;
  color *= uTint;
  color = pow(max(color, vec3(0.0)), vec3(1.0 / max(uGamma, 0.0001)));

  vec2 centered = vUV - 0.5;
  float vigEdge = smoothstep(uVignetteRadius - max(uVignetteSoftness, 0.0001), uVignetteRadius, length(centered));
  color = mix(color, uVignetteColor, vigEdge * clamp(uVignetteIntensity, 0.0, 1.0));

  float grain = hash(floor(vUV * uViewSize / max(uGrainScale, 1.0)) + uGrainFrame) - 0.5;
  color += grain * uGrainAmount;

  fragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}`;

const MAX_QUADS = 8192;
const FLOATS_PER_VERT = 8;
const VERTS_PER_QUAD = 4;
const FLOATS_PER_QUAD = FLOATS_PER_VERT * VERTS_PER_QUAD;

// Scratch values for drawing glyphs, so text allocates nothing per character.
const WHITE_TEXT = new Color(1, 1, 1, 1);
const GLYPH_POS = vec2();
const GLYPH_SIZE = vec2();
const GLYPH_OPTS: SpriteOptions = {};

type GLFrameBuffer = Required<Pick<FrameBuffer, "texture" | "fbo" | "width" | "height">>;

function compileShader(
    gl: WebGL2RenderingContext,
    type: number,
    src: string,
): WebGLShader {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        throw new Error(`Shader compile error: ${gl.getShaderInfoLog(s)}`);
    }
    return s;
}

function createProgram(
    gl: WebGL2RenderingContext,
    vsSrc: string,
    fsSrc: string,
): WebGLProgram {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const p = gl.createProgram()!;
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    // Shaders are only needed until link; flag them for deletion with the program.
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        throw new Error(`Program link error: ${gl.getProgramInfoLog(p)}`);
    }
    return p;
}

/**
 * Check that WebGL2 works and the sprite shaders compile, on a throwaway
 * canvas, so a failure never leaves a WebGL context on the game canvas.
 * Uses the same shader source as the renderer and loses the probe context
 * straight away so it doesn't count against the browser's context limit.
 */
export function probeWebGL2(): boolean {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    try {
        gl.deleteProgram(createProgram(gl, VS, FS));
        return true;
    } catch (e) {
        console.warn("[tinyts] WebGL2 shader probe failed:", e);
        return false;
    } finally {
        gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
}

/** 2D renderer using WebGL2. */
export class WebGL2Renderer implements Renderer {
    /** The rendering backend type. */
    readonly type = "webgl2" as const;
    /** The HTML canvas element used for rendering. */
    readonly canvas: HTMLCanvasElement;
    /** The WebGL2 rendering context. */
    readonly gl: WebGL2RenderingContext;

    private program!: WebGLProgram;
    private vao!: WebGLVertexArrayObject;
    private buffer!: WebGLBuffer;
    private indexBuffer!: WebGLBuffer;
    private batchData!: Float32Array;
    private batchCount!: number;
    private currentTex: WebGLTexture | null = null;
    private texCache!: Map<
        HTMLImageElement | HTMLCanvasElement | ImageBitmap,
        WebGLTexture
    >;
    private whiteTex!: WebGLTexture;
    private postConfig?: PostProcessingConfig;
    private postVao!: WebGLVertexArrayObject;
    private brightProgram!: WebGLProgram;
    private blurProgram!: WebGLProgram;
    private compositeProgram!: WebGLProgram;
    private sceneBuffer: GLFrameBuffer | null = null;
    private bloomA: GLFrameBuffer | null = null;
    private bloomB: GLFrameBuffer | null = null;
    /** Framebuffer currently drawn into, or null for the screen. */
    private boundFrameBuffer: FrameBuffer | null = null;
    /** Texture versions uploaded for canvases that change (glyph atlases). */
    private texVersions = new WeakMap<object, number>();
    private blendMode: BlendMode = "normal";
    /** Framebuffers made with createFrameBuffer, freed by destroy(). */
    private userFrameBuffers = new Set<FrameBuffer>();
    private frameIndex = 0;
    private uViewSize!: WebGLUniformLocation;
    private uCamera!: WebGLUniformLocation;
    private uTex!: WebGLUniformLocation;
    /** Smooth scaled images, from `pixelated: false`. */
    private readonly smooth: boolean;
    private uUseTex!: WebGLUniformLocation;
    private uShape!: WebGLUniformLocation;
    private uShapeParams!: WebGLUniformLocation;
    private uPixelScale!: WebGLUniformLocation;

    private currentUseTex = -1;
    private currentShape = -1;
    private currentShapeParams: [number, number, number, number] = [0, 0, 0, 0];
    private stats: RendererStats = {
        drawCalls: 0,
        batchFlushes: 0,
        textureSwitches: 0,
        shapeSwitches: 0,
        quads: 0,
        overlayLineCalls: 0,
        overlayTextCalls: 0,
    };

    private camPosX = 0;
    private camPosY = 0;
    private camZoom = 1;

    private setUseTex(val: number): void {
        if (this.currentUseTex !== val) {
            this.gl.uniform1i(this.uUseTex, val);
            this.currentUseTex = val;
        }
    }

    /**
     * Set the shape uniform for subsequent quads in the batch.
     * Flushes the current batch if the shape or params differ,
     * since uniforms apply per-draw-call and cannot change mid-batch.
     *
     * @param shape  0=rect, 1=circle, 2=rect-outline, 3=circle-outline
     * @param params Optional shape parameters (interpretation depends on shape)
     */
    private setShape(
        shape: number,
        ...params: [number, number, number, number]
    ): void {
        if (
            this.currentShape !== shape ||
            this.currentShapeParams[0] !== params[0] ||
            this.currentShapeParams[1] !== params[1] ||
            this.currentShapeParams[2] !== params[2] ||
            this.currentShapeParams[3] !== params[3]
        ) {
            this.flush();
            this.stats.shapeSwitches++;
            this.gl.uniform1i(this.uShape, shape);
            this.gl.uniform4f(
                this.uShapeParams,
                params[0],
                params[1],
                params[2],
                params[3],
            );
            this.currentShape = shape;
            this.currentShapeParams = params;
        }
    }

    private viewWidth: number;
    private viewHeight: number;
    private backingScaleX: number;
    private backingScaleY: number;

    /**
     * Create a WebGL2 renderer.
     * @param canvas - Target canvas element.
     */
    constructor(
        canvas: HTMLCanvasElement,
    ) {
        this.canvas = canvas;
        const state = getCanvasState();
        this.viewWidth =
            state?.canvas === canvas ? state.logicalWidth : canvas.width;
        this.viewHeight =
            state?.canvas === canvas ? state.logicalHeight : canvas.height;
        this.backingScaleX = state?.canvas === canvas ? state.backingScaleX : 1;
        this.backingScaleY = state?.canvas === canvas ? state.backingScaleY : 1;

        const gl = canvas.getContext("webgl2", {
            alpha: false,
            antialias: false,
            premultipliedAlpha: false,
        })!;
        this.gl = gl;
        this.smooth = isSmooth(canvas);

        this.setupGL();

        // A lost context (GPU reset, driver update, too many tabs) is restored
        // by the browser only if the page asks for it with preventDefault().
        canvas.addEventListener("webglcontextlost", this.onContextLost);
        canvas.addEventListener("webglcontextrestored", this.onContextRestored);
    }

    /** True between a lost context and its restore; frames draw nothing. */
    private lost = false;

    private onContextLost = (e: Event): void => {
        e.preventDefault();
        this.lost = true;
        console.warn("[tinyts] WebGL2 context lost; drawing resumes when the browser restores it");
    };

    private onContextRestored = (): void => {
        this.lost = false;
        // Every GL object died with the old context: build them again and
        // let textures upload again the next time they're drawn.
        this.texCache = new Map();
        this.texVersions = new WeakMap();
        this.sceneBuffer = this.bloomA = this.bloomB = null;
        this.currentTex = null;
        this.currentUseTex = -1;
        this.currentShape = -1;
        this.currentShapeParams = [0, 0, 0, 0];
        this.batchCount = 0;
        this.setupGL();
        if (this.blendMode === "add") this.gl.blendFunc(this.gl.ONE, this.gl.ONE);
        for (const fb of this.userFrameBuffers) {
            const made = this.makeFrameBufferObjects(fb.width, fb.height);
            fb.texture = made.texture;
            fb.fbo = made.fbo;
        }
        console.warn("[tinyts] WebGL2 context restored");
        notifyGpuRestored();
    };

    /** Create the programs, buffers and default state. Runs again after a lost context is restored. */
    private setupGL(): void {
        const gl = this.gl;

        this.program = createProgram(gl, VS, FS);
        gl.useProgram(this.program);

        this.uViewSize = gl.getUniformLocation(this.program, "uViewSize")!;
        this.uCamera = gl.getUniformLocation(this.program, "uCamera")!;
        this.uTex = gl.getUniformLocation(this.program, "uTex")!;
        this.uUseTex = gl.getUniformLocation(this.program, "uUseTex")!;
        this.uShape = gl.getUniformLocation(this.program, "uShape")!;
        this.uShapeParams = gl.getUniformLocation(
            this.program,
            "uShapeParams",
        )!;
        this.uPixelScale = gl.getUniformLocation(this.program, "uPixelScale")!;

        gl.uniform2f(this.uViewSize, this.viewWidth, this.viewHeight);
        gl.uniform1i(this.uTex, 0);
        gl.uniform1i(gl.getUniformLocation(this.program, "uSmooth"), this.smooth ? 1 : 0);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, this.smooth);
        gl.uniform1i(this.uShape, 0);
        gl.uniform4f(this.uShapeParams, 0, 0, 0, 0);
        gl.uniform2f(this.uPixelScale, this.viewWidth, this.viewHeight);

        // Batch buffer
        this.batchData = new Float32Array(MAX_QUADS * FLOATS_PER_QUAD);
        this.batchCount = 0;

        this.vao = gl.createVertexArray()!;
        gl.bindVertexArray(this.vao);

        this.buffer = gl.createBuffer()!;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
        gl.bufferData(
            gl.ARRAY_BUFFER,
            this.batchData.byteLength,
            gl.DYNAMIC_DRAW,
        );

        const stride = FLOATS_PER_VERT * 4;
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 8);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 16);
        gl.enableVertexAttribArray(2);

        // Index buffer (static, 6 indices per quad)
        const maxIndices = MAX_QUADS * 6;
        const indices = new Uint16Array(maxIndices);
        for (let i = 0; i < MAX_QUADS; i++) {
            const off = i * 4;
            const idx = i * 6;
            indices[idx] = off;
            indices[idx + 1] = off + 1;
            indices[idx + 2] = off + 2;
            indices[idx + 3] = off + 2;
            indices[idx + 4] = off + 1;
            indices[idx + 5] = off + 3;
        }
        this.indexBuffer = gl.createBuffer()!;
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

        gl.bindVertexArray(null);

        // Textures
        this.texCache = new Map();
        this.whiteTex = this.createWhiteTexture();

        this.postVao = gl.createVertexArray()!;
        this.brightProgram = createProgram(gl, POST_VS, BRIGHT_FS);
        this.blurProgram = createProgram(gl, POST_VS, BLUR_FS);
        this.compositeProgram = createProgram(gl, POST_VS, COMPOSITE_FS);

        // Default state
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.clearColor(0, 0, 0, 1);
        this.camPosX = this.viewWidth / 2;
        this.camPosY = this.viewHeight / 2;
        this.camZoom = 1;
        gl.uniform3f(this.uCamera, this.camPosX, this.camPosY, this.camZoom);
        }

    private createWhiteTexture(): WebGLTexture {
        const gl = this.gl;
        const tex = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            1,
            1,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            new Uint8Array([255, 255, 255, 255]),
        );
        const filter = this.smooth ? gl.LINEAR : gl.NEAREST;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
        return tex;
    }

    /** Configure WebGL2 post-processing. */
    setPostProcessing(config?: PostProcessingConfig): void {
        this.postConfig = config;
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

    private createPostBuffer(width: number, height: number): GLFrameBuffer {
        const gl = this.gl;
        const tex = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            width,
            height,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            null,
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        const fbo = gl.createFramebuffer()!;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(
            gl.FRAMEBUFFER,
            gl.COLOR_ATTACHMENT0,
            gl.TEXTURE_2D,
            tex,
            0,
        );
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return { texture: tex, fbo, width, height };
    }

    private deletePostBuffer(buffer: GLFrameBuffer | null): void {
        if (!buffer) return;
        const gl = this.gl;
        gl.deleteTexture(buffer.texture);
        gl.deleteFramebuffer(buffer.fbo);
    }

    private ensurePostBuffers(): void {
        if (!this.isPostEnabled()) return;

        const sceneW = Math.max(1, Math.round(this.viewWidth));
        const sceneH = Math.max(1, Math.round(this.viewHeight));
        if (
            !this.sceneBuffer ||
            this.sceneBuffer.width !== sceneW ||
            this.sceneBuffer.height !== sceneH
        ) {
            this.deletePostBuffer(this.sceneBuffer);
            this.sceneBuffer = this.createPostBuffer(sceneW, sceneH);
        }

        const bloomScale =
            this.postConfig?.bloom?.resolutionScale ??
            this.postConfig?.resolutionScale ??
            0.5;
        const bloomW = Math.max(1, Math.round(sceneW * bloomScale));
        const bloomH = Math.max(1, Math.round(sceneH * bloomScale));
        if (
            !this.bloomA ||
            !this.bloomB ||
            this.bloomA.width !== bloomW ||
            this.bloomA.height !== bloomH
        ) {
            this.deletePostBuffer(this.bloomA);
            this.deletePostBuffer(this.bloomB);
            this.bloomA = this.createPostBuffer(bloomW, bloomH);
            this.bloomB = this.createPostBuffer(bloomW, bloomH);
        }
    }

    private getOrCreateTexture(
        img: HTMLImageElement | HTMLCanvasElement | ImageBitmap,
    ): WebGLTexture {
        let tex = this.texCache.get(img);
        const version = (img as VersionedCanvas).tinytsVersion;
        if (!tex) {
            // Uploading binds the new texture, so draw what's queued with the old one first.
            this.flush();
            tex = this.uploadTexture(img);
            this.currentTex = null;
            this.texCache.set(img, tex);
            if (version !== undefined) this.texVersions.set(img, version);
        } else if (version !== undefined && this.texVersions.get(img) !== version) {
            // The canvas changed (a glyph was added): draw what's queued, then re-upload.
            this.flush();
            const gl = this.gl;
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            this.currentTex = null;
            this.texVersions.set(img, version);
        }
        return tex;
    }

    private uploadTexture(img: TexImageSource): WebGLTexture {
        const gl = this.gl;
        const tex = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            img,
        );
        const filter = this.smooth ? gl.LINEAR : gl.NEAREST;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return tex;
    }

    private flush(): void {
        if (this.batchCount === 0) return;
        if (this.lost) {
            this.batchCount = 0;
            return;
        }

        const gl = this.gl;

        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
        gl.bufferData(
            gl.ARRAY_BUFFER,
            this.batchData.byteLength,
            gl.DYNAMIC_DRAW,
        );
        gl.bufferSubData(
            gl.ARRAY_BUFFER,
            0,
            this.batchData.subarray(0, this.batchCount * FLOATS_PER_QUAD),
        );

        gl.bindVertexArray(this.vao);
        gl.drawElements(
            gl.TRIANGLES,
            this.batchCount * 6,
            gl.UNSIGNED_SHORT,
            0,
        );
        gl.bindVertexArray(null);

        this.stats.drawCalls++;
        this.stats.batchFlushes++;
        this.batchCount = 0;
        this.currentTex = null;
        this.currentShape = -1;
        this.currentShapeParams = [0, 0, 0, 0];
    }

    private addQuad(
        x: number,
        y: number,
        w: number,
        h: number,
        u0: number,
        v0: number,
        u1: number,
        v1: number,
        r: number,
        g: number,
        b: number,
        a: number,
    ): void {
        if (this.batchCount >= MAX_QUADS) this.flush();

        const offset = this.batchCount * FLOATS_PER_QUAD;
        const d = this.batchData;

        // BL
        let vo = offset;
        d[vo] = x;
        d[vo + 1] = y;
        d[vo + 2] = u0;
        d[vo + 3] = v1;
        d[vo + 4] = r;
        d[vo + 5] = g;
        d[vo + 6] = b;
        d[vo + 7] = a;

        // BR
        vo += FLOATS_PER_VERT;
        d[vo] = x + w;
        d[vo + 1] = y;
        d[vo + 2] = u1;
        d[vo + 3] = v1;
        d[vo + 4] = r;
        d[vo + 5] = g;
        d[vo + 6] = b;
        d[vo + 7] = a;

        // TL
        vo += FLOATS_PER_VERT;
        d[vo] = x;
        d[vo + 1] = y + h;
        d[vo + 2] = u0;
        d[vo + 3] = v0;
        d[vo + 4] = r;
        d[vo + 5] = g;
        d[vo + 6] = b;
        d[vo + 7] = a;

        // TR
        vo += FLOATS_PER_VERT;
        d[vo] = x + w;
        d[vo + 1] = y + h;
        d[vo + 2] = u1;
        d[vo + 3] = v0;
        d[vo + 4] = r;
        d[vo + 5] = g;
        d[vo + 6] = b;
        d[vo + 7] = a;

        this.batchCount++;
        this.stats.quads++;
    }

    private addTransformedQuad(
        x0: number,
        y0: number,
        x1: number,
        y1: number,
        x2: number,
        y2: number,
        x3: number,
        y3: number,
        u0: number,
        v0: number,
        u1: number,
        v1: number,
        r: number,
        g: number,
        b: number,
        a: number,
    ): void {
        if (this.batchCount >= MAX_QUADS) this.flush();

        const offset = this.batchCount * FLOATS_PER_QUAD;
        const d = this.batchData;

        // BL
        let vo = offset;
        d[vo] = x0;
        d[vo + 1] = y0;
        d[vo + 2] = u0;
        d[vo + 3] = v1;
        d[vo + 4] = r;
        d[vo + 5] = g;
        d[vo + 6] = b;
        d[vo + 7] = a;

        // BR
        vo += FLOATS_PER_VERT;
        d[vo] = x1;
        d[vo + 1] = y1;
        d[vo + 2] = u1;
        d[vo + 3] = v1;
        d[vo + 4] = r;
        d[vo + 5] = g;
        d[vo + 6] = b;
        d[vo + 7] = a;

        // TL
        vo += FLOATS_PER_VERT;
        d[vo] = x2;
        d[vo + 1] = y2;
        d[vo + 2] = u0;
        d[vo + 3] = v0;
        d[vo + 4] = r;
        d[vo + 5] = g;
        d[vo + 6] = b;
        d[vo + 7] = a;

        // TR
        vo += FLOATS_PER_VERT;
        d[vo] = x3;
        d[vo + 1] = y3;
        d[vo + 2] = u1;
        d[vo + 3] = v0;
        d[vo + 4] = r;
        d[vo + 5] = g;
        d[vo + 6] = b;
        d[vo + 7] = a;

        this.batchCount++;
        this.stats.quads++;
    }

    /** Begin a new render frame. */
    /** Set how following draws blend; flushes the batch when the mode changes. */
    setBlendMode(mode: BlendMode): void {
        if (mode === this.blendMode) return;
        this.flush();
        this.blendMode = mode;
        // Colours leave the shader premultiplied, so ONE/ONE adds rgb * a.
        this.gl.blendFunc(this.gl.ONE, mode === "add" ? this.gl.ONE : this.gl.ONE_MINUS_SRC_ALPHA);
    }

    begin(): void {
        this.resetStats();
        this.frameIndex++;
        const state = getCanvasState();
        const gl = this.gl;
        gl.useProgram(this.program);
        if (this.blendMode !== "normal") {
            this.blendMode = "normal";
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        }
        if (state?.canvas === this.canvas) {
            this.viewWidth = state.logicalWidth;
            this.viewHeight = state.logicalHeight;
            this.backingScaleX = state.backingScaleX;
            this.backingScaleY = state.backingScaleY;
            gl.viewport(0, 0, state.backingWidth, state.backingHeight);
            gl.uniform2f(this.uViewSize, this.viewWidth, this.viewHeight);
            gl.uniform2f(
                this.uPixelScale,
                this.viewWidth,
                this.viewHeight,
            );
        }
        this.batchCount = 0;
        this.currentTex = null;
        this.currentUseTex = -1;
        this.currentShape = -1;
        this.currentShapeParams = [0, 0, 0, 0];
        this.camPosX = this.viewWidth / 2;
        this.camPosY = this.viewHeight / 2;
        this.camZoom = 1;
        gl.uniform3f(this.uCamera, this.camPosX, this.camPosY, this.camZoom);
        this.ensurePostBuffers();
        if (this.isPostEnabled() && this.sceneBuffer) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneBuffer.fbo);
            gl.viewport(0, 0, this.sceneBuffer.width, this.sceneBuffer.height);
        } else {
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        }
    }

    /** End the current render frame and flush pending draws. */
    end(): void {
        this.flush();
        if (this.isPostEnabled() && this.sceneBuffer) {
            this.renderPostProcessing();
        }
        this.gl.useProgram(this.program);
        this.currentTex = null;
        this.currentUseTex = -1;
        this.currentShape = -1;
    }

    /** Clear the screen with a color. */
    clear(color: string | Color): void {
        this.flush();
        const c = color instanceof Color ? color : Color.shared(color);
        const gl = this.gl;
        gl.clearColor(c.r, c.g, c.b, c.a);
        gl.clear(gl.COLOR_BUFFER_BIT);
    }

    /** Return the WebGL2 rendering context. */
    getContext(): WebGL2RenderingContext {
        return this.gl;
    }

    /** Return per-frame renderer instrumentation counters. */
    getStats(): RendererStats {
        const snapshot = { ...this.stats };
        if (this.batchCount > 0) {
            snapshot.drawCalls++;
            snapshot.batchFlushes++;
        }
        return snapshot;
    }

    private resetStats(): void {
        this.stats.drawCalls = 0;
        this.stats.batchFlushes = 0;
        this.stats.textureSwitches = 0;
        this.stats.shapeSwitches = 0;
        this.stats.quads = 0;
        this.stats.overlayLineCalls = 0;
        this.stats.overlayTextCalls = 0;
    }

    private renderPostProcessing(): void {
        if (!this.sceneBuffer) return;
        const gl = this.gl;
        const wasBlendEnabled = gl.isEnabled(gl.BLEND);
        gl.disable(gl.BLEND);
        gl.bindVertexArray(this.postVao);

        let bloomTexture = this.sceneBuffer.texture;
        if (this.isBloomEnabled() && this.bloomA && this.bloomB) {
            this.renderBrightPass(this.sceneBuffer.texture, this.bloomA);
            const blurPasses = Math.max(
                1,
                Math.floor(this.postConfig?.bloom?.passes ?? 3),
            );
            for (let i = 0; i < blurPasses; i++) {
                this.renderBlurPass(
                    this.bloomA.texture,
                    this.bloomB,
                    1,
                    0,
                );
                this.renderBlurPass(
                    this.bloomB.texture,
                    this.bloomA,
                    0,
                    1,
                );
            }
            bloomTexture = this.bloomA.texture;
        }

        this.renderCompositePass(this.sceneBuffer.texture, bloomTexture);

        gl.bindVertexArray(null);
        if (wasBlendEnabled) gl.enable(gl.BLEND);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.whiteTex);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.useProgram(this.program);
        gl.uniform2f(this.uViewSize, this.viewWidth, this.viewHeight);
        gl.uniform2f(this.uPixelScale, this.viewWidth, this.viewHeight);
        gl.uniform3f(this.uCamera, this.camPosX, this.camPosY, this.camZoom);
    }

    private renderBrightPass(input: WebGLTexture, target: GLFrameBuffer): void {
        const gl = this.gl;
        const bloom = this.postConfig?.bloom;
        gl.useProgram(this.brightProgram);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
        gl.viewport(0, 0, target.width, target.height);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, input);
        gl.uniform1i(gl.getUniformLocation(this.brightProgram, "uScene"), 0);
        gl.uniform1f(
            gl.getUniformLocation(this.brightProgram, "uThreshold"),
            bloom?.threshold ?? 0.72,
        );
        gl.uniform1f(
            gl.getUniformLocation(this.brightProgram, "uSoftKnee"),
            bloom?.softKnee ?? 0.16,
        );
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        this.stats.drawCalls++;
    }

    private renderBlurPass(
        input: WebGLTexture,
        target: GLFrameBuffer,
        dirX: number,
        dirY: number,
    ): void {
        const gl = this.gl;
        gl.useProgram(this.blurProgram);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
        gl.viewport(0, 0, target.width, target.height);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, input);
        gl.uniform1i(gl.getUniformLocation(this.blurProgram, "uTex"), 0);
        gl.uniform2f(
            gl.getUniformLocation(this.blurProgram, "uTexelSize"),
            1 / target.width,
            1 / target.height,
        );
        gl.uniform2f(
            gl.getUniformLocation(this.blurProgram, "uDirection"),
            dirX,
            dirY,
        );
        gl.uniform1f(
            gl.getUniformLocation(this.blurProgram, "uRadius"),
            this.postConfig?.bloom?.radius ?? 1,
        );
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        this.stats.drawCalls++;
    }

    private renderCompositePass(scene: WebGLTexture, bloom: WebGLTexture): void {
        const gl = this.gl;
        const cfg = this.postConfig;
        const color = cfg?.colorGrade;
        const vignette = cfg?.vignette;
        const grain = cfg?.grain;
        const atmosphere = cfg?.atmosphere;

        gl.useProgram(this.compositeProgram);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, scene);
        gl.uniform1i(
            gl.getUniformLocation(this.compositeProgram, "uScene"),
            0,
        );
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, bloom);
        gl.uniform1i(
            gl.getUniformLocation(this.compositeProgram, "uBloom"),
            1,
        );
        gl.uniform2f(
            gl.getUniformLocation(this.compositeProgram, "uViewSize"),
            this.viewWidth,
            this.viewHeight,
        );
        gl.uniform1f(
            gl.getUniformLocation(this.compositeProgram, "uBloomIntensity"),
            this.isBloomEnabled() ? (cfg?.bloom?.intensity ?? 0.35) : 0,
        );
        gl.uniform1f(
            gl.getUniformLocation(this.compositeProgram, "uBrightness"),
            color?.brightness ?? 0,
        );
        gl.uniform1f(
            gl.getUniformLocation(this.compositeProgram, "uContrast"),
            color?.contrast ?? 1,
        );
        gl.uniform1f(
            gl.getUniformLocation(this.compositeProgram, "uSaturation"),
            color?.saturation ?? 1,
        );
        gl.uniform1f(
            gl.getUniformLocation(this.compositeProgram, "uGamma"),
            color?.gamma ?? 1,
        );
        gl.uniform1f(
            gl.getUniformLocation(this.compositeProgram, "uTemperature"),
            color?.temperature ?? 0,
        );
        this.uniformVec3("uTint", color?.tint ?? [1, 1, 1]);
        gl.uniform1f(
            gl.getUniformLocation(
                this.compositeProgram,
                "uVignetteIntensity",
            ),
            vignette?.intensity ?? 0,
        );
        gl.uniform1f(
            gl.getUniformLocation(this.compositeProgram, "uVignetteRadius"),
            vignette?.radius ?? 0.72,
        );
        gl.uniform1f(
            gl.getUniformLocation(this.compositeProgram, "uVignetteSoftness"),
            vignette?.softness ?? 0.35,
        );
        this.uniformVec3("uVignetteColor", vignette?.color ?? [0, 0, 0]);
        gl.uniform1f(
            gl.getUniformLocation(this.compositeProgram, "uGrainAmount"),
            grain?.amount ?? 0,
        );
        gl.uniform1f(
            gl.getUniformLocation(this.compositeProgram, "uGrainScale"),
            grain?.scale ?? 1,
        );
        gl.uniform1f(
            gl.getUniformLocation(this.compositeProgram, "uGrainFrame"),
            grain?.animated === false ? 0 : this.frameIndex,
        );
        gl.uniform1f(
            gl.getUniformLocation(
                this.compositeProgram,
                "uAtmosphereIntensity",
            ),
            atmosphere?.intensity ?? 0,
        );
        this.uniformVec3("uAtmosphereColor", atmosphere?.color ?? [0, 0, 0]);
        gl.uniform1f(
            gl.getUniformLocation(this.compositeProgram, "uAtmosphereStart"),
            atmosphere?.start ?? 0,
        );
        gl.uniform1f(
            gl.getUniformLocation(this.compositeProgram, "uAtmosphereEnd"),
            atmosphere?.end ?? 1,
        );
        gl.uniform1f(
            gl.getUniformLocation(
                this.compositeProgram,
                "uAtmosphereNoiseAmount",
            ),
            atmosphere?.noiseAmount ?? 0,
        );
        gl.uniform1f(
            gl.getUniformLocation(
                this.compositeProgram,
                "uAtmosphereNoiseScale",
            ),
            atmosphere?.noiseScale ?? 128,
        );
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        this.stats.drawCalls++;
    }

    private uniformVec3(name: string, value: [number, number, number]): void {
        const loc = this.gl.getUniformLocation(this.compositeProgram, name);
        this.gl.uniform3f(loc, value[0], value[1], value[2]);
    }

    /** Set the camera transform. */
    setTransform(pos: Vec2, zoom: number): void {
        this.flush();
        this.camPosX = pos.x;
        this.camPosY = pos.y;
        this.camZoom = zoom;
        const gl = this.gl;
        gl.uniform3f(this.uCamera, this.camPosX, this.camPosY, this.camZoom);
    }

    /** Reset the camera transform. */
    resetTransform(): void {
        this.flush();
        this.camPosX = this.viewWidth / 2;
        this.camPosY = this.viewHeight / 2;
        this.camZoom = 1;
        const gl = this.gl;
        gl.uniform3f(this.uCamera, this.camPosX, this.camPosY, this.camZoom);
    }

    /** Create an offscreen WebGL framebuffer. */
    createFrameBuffer(width: number, height: number): FrameBuffer {
        const { texture: tex, fbo } = this.makeFrameBufferObjects(width, height);
        const fb = { texture: tex, fbo, width, height };
        this.userFrameBuffers.add(fb);
        return fb;
    }

    private makeFrameBufferObjects(width: number, height: number): { texture: WebGLTexture; fbo: WebGLFramebuffer } {
        const gl = this.gl;
        const tex = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            width,
            height,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            null,
        );
        const filter = this.smooth ? gl.LINEAR : gl.NEAREST;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        const fbo = gl.createFramebuffer()!;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(
            gl.FRAMEBUFFER,
            gl.COLOR_ATTACHMENT0,
            gl.TEXTURE_2D,
            tex,
            0,
        );
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);

        return { texture: tex, fbo };
    }

    /** Delete every GL object this renderer made, then release the context. */
    destroy(): void {
        const gl = this.gl;
        this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
        this.canvas.removeEventListener("webglcontextrestored", this.onContextRestored);
        for (const tex of this.texCache.values()) gl.deleteTexture(tex);
        this.texCache.clear();
        for (const fb of this.userFrameBuffers) {
            if (fb.texture) gl.deleteTexture(fb.texture);
            if (fb.fbo) gl.deleteFramebuffer(fb.fbo);
        }
        this.userFrameBuffers.clear();
        this.deletePostBuffer(this.sceneBuffer);
        this.deletePostBuffer(this.bloomA);
        this.deletePostBuffer(this.bloomB);
        this.sceneBuffer = this.bloomA = this.bloomB = null;
        gl.deleteTexture(this.whiteTex);
        gl.deleteBuffer(this.buffer);
        gl.deleteBuffer(this.indexBuffer);
        gl.deleteVertexArray(this.vao);
        gl.deleteVertexArray(this.postVao);
        gl.deleteProgram(this.program);
        gl.deleteProgram(this.brightProgram);
        gl.deleteProgram(this.blurProgram);
        gl.deleteProgram(this.compositeProgram);
        this.currentTex = null;
        gl.getExtension("WEBGL_lose_context")?.loseContext();
    }

    /** Bind a framebuffer as the render target, or null for the main canvas. */
    bindFrameBuffer(fb: FrameBuffer | null): void {
        this.flush();
        const gl = this.gl;
        this.boundFrameBuffer = fb && fb.fbo ? fb : null;
        if (fb && fb.fbo) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, fb.fbo);
            gl.viewport(0, 0, fb.width, fb.height);
        } else if (this.isPostEnabled() && this.sceneBuffer) {
            // Back to the post-processing scene buffer, not straight to the screen.
            gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneBuffer.fbo);
            gl.viewport(0, 0, this.sceneBuffer.width, this.sceneBuffer.height);
            gl.uniform2f(this.uViewSize, this.viewWidth, this.viewHeight);
        } else {
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, this.canvas.width, this.canvas.height);
            gl.uniform2f(this.uViewSize, this.viewWidth, this.viewHeight);
        }
    }

    /** Draw a framebuffer to the screen. */
    drawFrameBuffer(
        fb: FrameBuffer,
        x: number,
        y: number,
        w: number,
        h: number,
    ): void {
        if (!fb.texture) return;
        this.flush();
        this.bindTexture(fb.texture);
        this.setUseTex(1);
        this.setShape(0, 0, 0, 0, 0);
        this.addQuad(x, y, w, h, 0, 0, 1, 1, 1, 1, 1, 1);
    }

    // ─── Batched shapes (WebGL, via SDF fragment shader) ────────

    /** Draw a filled rectangle. */
    drawRect(pos: Vec2, size: Vec2, color: string | Color): void {
        const c = color instanceof Color ? color : Color.shared(color);
        this.bindTexture(null);
        this.setUseTex(0);
        this.setShape(0, 0, 0, 0, 0);
        this.addQuad(
            pos.x,
            pos.y,
            size.x,
            size.y,
            0,
            0,
            1,
            1,
            c.r,
            c.g,
            c.b,
            c.a,
        );
    }

    /** Draw a filled circle. */
    drawCircle(pos: Vec2, radius: number, color: string | Color): void {
        const c = color instanceof Color ? color : Color.shared(color);
        this.bindTexture(null);
        this.setUseTex(0);
        this.setShape(1, 0, 0, 0, 0);
        const d = radius * 2;
        this.addQuad(
            pos.x - radius,
            pos.y - radius,
            d,
            d,
            0,
            0,
            1,
            1,
            c.r,
            c.g,
            c.b,
            c.a,
        );
    }

    /** Draw a rectangle outline. */
    drawRectOutline(
        pos: Vec2,
        size: Vec2,
        color: string | Color,
        thickness: number = 1,
    ): void {
        const c = color instanceof Color ? color : Color.shared(color);
        this.bindTexture(null);
        this.setUseTex(0);
        const tx = thickness / size.x;
        const ty = thickness / size.y;
        this.setShape(2, tx, ty, 0, 0);
        this.addQuad(
            pos.x,
            pos.y,
            size.x,
            size.y,
            0,
            0,
            1,
            1,
            c.r,
            c.g,
            c.b,
            c.a,
        );
    }

    /** Draw a circle outline. */
    drawCircleOutline(
        pos: Vec2,
        radius: number,
        color: string | Color,
        thickness: number = 1,
    ): void {
        const c = color instanceof Color ? color : Color.shared(color);
        this.bindTexture(null);
        this.setUseTex(0);
        const d = radius * 2;
        const t = thickness / d;
        this.setShape(3, t, 0, 0, 0);
        this.addQuad(
            pos.x - radius,
            pos.y - radius,
            d,
            d,
            0,
            0,
            1,
            1,
            c.r,
            c.g,
            c.b,
            c.a,
        );
    }

    // ─── Textured sprites (WebGL, shape=0 rect) ────────────

    /** Draw a sprite or image. */
    drawSprite(
        image: CanvasImageSource,
        pos: Vec2,
        size: Vec2,
        options?: SpriteOptions,
    ): void {
        const img = image as HTMLImageElement | HTMLCanvasElement | ImageBitmap;
        const dw = size?.x ?? img.width;
        const dh = size?.y ?? img.height;

        const tex = this.getOrCreateTexture(img);
        this.bindTexture(tex);

        const sx = options?.sourceX ?? 0;
        const sy = options?.sourceY ?? 0;
        const sw = options?.sourceWidth ?? img.width;
        const sh = options?.sourceHeight ?? img.height;
        const iw = img.width;
        const ih = img.height;

        const u0 = sx / iw;
        const v0 = sy / ih;
        const u1 = (sx + sw) / iw;
        const v1 = (sy + sh) / ih;

        const flipX = options?.flipX ?? false;
        const flipY = options?.flipY ?? false;
        const angle = options?.angle ?? 0;

        this.setUseTex(1);
        this.setShape(0, 0, 0, 0, 0);
        const tint = options?.color
            ? options.color instanceof Color
                ? options.color
                : Color.shared(options.color)
            : null;
        const r = tint ? tint.r : 1;
        const g = tint ? tint.g : 1;
        const b = tint ? tint.b : 1;
        const a = tint ? tint.a : 1;

        // Calculate geometry with CPU rotations & flips
        const cx = pos.x + dw / 2;
        const cy = pos.y + dh / 2;
        const hw = dw / 2;
        const hh = dh / 2;

        const scaleX = flipX ? -1 : 1;
        const scaleY = flipY ? -1 : 1;

        let x0 = -hw * scaleX,
            y0 = -hh * scaleY; // BL
        let x1 = hw * scaleX,
            y1 = -hh * scaleY; // BR
        let x2 = -hw * scaleX,
            y2 = hh * scaleY; // TL
        let x3 = hw * scaleX,
            y3 = hh * scaleY; // TR

        if (angle !== 0) {
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);

            const rx0 = x0 * cos - y0 * sin;
            const ry0 = x0 * sin + y0 * cos;
            const rx1 = x1 * cos - y1 * sin;
            const ry1 = x1 * sin + y1 * cos;
            const rx2 = x2 * cos - y2 * sin;
            const ry2 = x2 * sin + y2 * cos;
            const rx3 = x3 * cos - y3 * sin;
            const ry3 = x3 * sin + y3 * cos;

            x0 = rx0;
            y0 = ry0;
            x1 = rx1;
            y1 = ry1;
            x2 = rx2;
            y2 = ry2;
            x3 = rx3;
            y3 = ry3;
        }

        this.addTransformedQuad(
            cx + x0,
            cy + y0, // BL
            cx + x1,
            cy + y1, // BR
            cx + x2,
            cy + y2, // TL
            cx + x3,
            cy + y3, // TR
            // Image textures are stored top row first, so the quad's top edge
            // (the "BL"/"BR" corners, y = -hh) takes v0. Swapped here so sprites
            // aren't drawn upside down; framebuffers (bottom-up) use addQuad.
            u0,
            v1,
            u1,
            v0,
            r,
            g,
            b,
            a,
        );
    }

    private bindTexture(tex: WebGLTexture | null): void {
        if (tex === this.currentTex) return;
        this.flush();
        this.stats.textureSwitches++;
        const t = tex || this.whiteTex;
        this.gl.bindTexture(this.gl.TEXTURE_2D, t);
        this.currentTex = tex;
    }

    // ─── Lines and text ──────

    /** Draw a line between two points. */
    drawLine(
        a: Vec2,
        b: Vec2,
        color: string | Color,
        thickness: number = 1,
    ): void {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        if (len <= 0 || thickness <= 0) return;

        const c = color instanceof Color ? color : Color.shared(color);
        const half = thickness / 2;
        const nx = (-dy / len) * half;
        const ny = (dx / len) * half;

        this.bindTexture(null);
        this.setUseTex(0);
        this.setShape(0, 0, 0, 0, 0);
        this.addTransformedQuad(
            a.x - nx,
            a.y - ny,
            b.x - nx,
            b.y - ny,
            a.x + nx,
            a.y + ny,
            b.x + nx,
            b.y + ny,
            0,
            0,
            1,
            1,
            c.r,
            c.g,
            c.b,
            c.a,
        );
    }

    /** Draw text at a position, as glyph sprites so it layers like everything else. */
    drawText(text: string, pos: Vec2, options?: TextOptions): void {
        ensureDefaultFontFace();
        const color = options?.color
            ? options.color instanceof Color
                ? options.color
                : Color.shared(options.color)
            : WHITE_TEXT;
        // Screen pixels per logical pixel; framebuffers draw at 1:1.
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
}

/** WebGL2 batched renderer, for `EngineConfig.renderers`. */
export const webgl2Renderer: RendererBackend = {
    name: "webgl2",
    isAvailable: probeWebGL2,
    create: (canvas) => new WebGL2Renderer(canvas),
};
