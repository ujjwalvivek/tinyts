import { activeEngine } from './engine.js';

export type ScaleMode = 'fit' | 'integer' | 'integer-or-fit' | 'stretch';
export type CanvasState = CanvasManager;

/** Configuration options for creating a CanvasManager. */
export interface CanvasOptions {
  /** Optional existing canvas element to manage. */
  canvas?: HTMLCanvasElement;
  /** Logical resolution in pixels. */
  size: { width: number; height: number };
  /** Canvas scaling mode. */
  scaleMode?: ScaleMode;
  /** Hard pixels (the default). False smooths images that are drawn larger or smaller than they are. */
  pixelated?: boolean;
  /**
   * Element to put the canvas in and size it against. Without one, the
   * canvas goes in `document.body` and sizes against the window.
   */
  parent?: HTMLElement;
}

/** True when the game asked for `pixelated: false`. Renderers read it to choose how images scale. */
export const isSmooth = (canvas: HTMLCanvasElement): boolean => canvas.style?.imageRendering === 'auto';

export type CanvasResizeListener = (manager: CanvasManager) => void;

/** Manages canvas sizing, resolution, scaling, and event coordination. */
export class CanvasManager {
  /** Managed HTML canvas element. */
  readonly canvas: HTMLCanvasElement;
  /** Whether the canvas was created by the manager. */
  readonly ownsCanvas: boolean;

  /** Logical canvas width. */
  logicalWidth: number;
  /** Logical canvas height. */
  logicalHeight: number;
  /** CSS display width in pixels. */
  displayWidth: number = 0;
  /** CSS display height in pixels. */
  displayHeight: number = 0;
  /** Physical backing store width in pixels. */
  backingWidth: number = 0;
  /** Physical backing store height in pixels. */
  backingHeight: number = 0;
  /** X backing store scale factor. */
  backingScaleX: number = 1;
  /** Y backing store scale factor. */
  backingScaleY: number = 1;
  /** Device pixel ratio. */
  dpr: number = 1;
  /** CSS horizontal scale factor. */
  scaleX: number = 1;
  /** CSS vertical scale factor. */
  scaleY: number = 1;
  /** CSS horizontal offset in pixels. */
  offsetX: number = 0;
  /** CSS vertical offset in pixels. */
  offsetY: number = 0;

  /** Element the canvas sizes against, or null for the window. */
  readonly container: HTMLElement | null;

  private resizeFn: () => void;
  private resizeListeners = new Set<CanvasResizeListener>();
  private resizeObserver: ResizeObserver | null = null;
  /** True when the container had no height and we gave it a min-height. */
  private autoHeight = false;

  constructor(options: CanvasOptions) {
    this.canvas = options.canvas ?? document.createElement('canvas');
    this.ownsCanvas = !options.canvas;
    this.logicalWidth = options.size.width;
    this.logicalHeight = options.size.height;

    this.container = options.parent ?? null;

    if (this.ownsCanvas || (this.container && this.canvas.parentElement !== this.container)) {
      this.canvas.style.display = 'block';
      (this.container ?? document.body).appendChild(this.canvas);
    }

    if (this.container && typeof getComputedStyle === 'function' &&
        getComputedStyle(this.container).position === 'static') {
      // The canvas, overlay and touch controls are placed absolutely inside it.
      this.container.style.position = 'relative';
    }

    const pixelated = options.pixelated ?? true;
    const scaleMode = options.scaleMode ?? 'integer-or-fit';

    this.resizeFn = () => this.handleResize(pixelated, scaleMode);
    // Window resize still matters in container mode: it catches DPR changes.
    window.addEventListener('resize', this.resizeFn);
    if (this.container && typeof ResizeObserver === 'function') {
      this.resizeObserver = new ResizeObserver(this.resizeFn);
      this.resizeObserver.observe(this.container);
    }
    this.handleResize(pixelated, scaleMode);
  }

  /**
   * Space to fit the canvas in: the window, or the container's content box.
   * `left`/`top` are where that space starts, in the canvas's positioning box.
   */
  private measure(): { width: number; height: number; left: number; top: number } {
    const el = this.container;
    if (!el) {
      return { width: window.innerWidth, height: window.innerHeight, left: 0, top: 0 };
    }
    const cs = typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
    const px = (v: string | undefined) => parseFloat(v ?? '') || 0;
    const padL = px(cs?.paddingLeft);
    const padT = px(cs?.paddingTop);
    const padX = padL + px(cs?.paddingRight);
    const padY = padT + px(cs?.paddingBottom);
    const width = Math.max(0, el.clientWidth - padX);
    let height = Math.max(0, el.clientHeight - padY);

    if (width > 0 && (this.autoHeight || height === 0)) {
      // A container with no height of its own (the usual <div id="app">):
      // fit to its width and give it a min-height so it holds the canvas.
      height = (width * this.logicalHeight) / this.logicalWidth;
      const extra = cs?.boxSizing === 'border-box'
        ? padY + px(cs?.borderTopWidth) + px(cs?.borderBottomWidth)
        : 0;
      el.style.minHeight = `${Math.ceil(height + extra)}px`;
      this.autoHeight = true;
    }
    return { width, height, left: padL, top: padT };
  }

  /**
   * Add a listener for canvas resize events.
   * @param listener - Callback triggered when canvas is resized.
   * @returns Unsubscribe function.
   */
  addResizeListener(listener: CanvasResizeListener): () => void {
    this.resizeListeners.add(listener);
    listener(this);
    return () => {
      this.resizeListeners.delete(listener);
    };
  }

  private handleResize(pixelated: boolean, mode: ScaleMode): void {
    const space = this.measure();
    if (space.width <= 0 || space.height <= 0) {
      // Hidden or detached container: use the logical size until it has room.
      space.width = this.logicalWidth;
      space.height = this.logicalHeight;
    }

    const scale = computeScale(
      space.width,
      space.height,
      this.logicalWidth,
      this.logicalHeight,
      mode,
    );

    this.scaleX = scale.scaleX;
    this.scaleY = scale.scaleY;
    this.offsetX = space.left + scale.offsetX;
    this.offsetY = space.top + scale.offsetY;
    this.displayWidth = this.logicalWidth * this.scaleX;
    this.displayHeight = this.logicalHeight * this.scaleY;
    this.dpr = Math.max(1, window.devicePixelRatio || 1);
    this.backingWidth = Math.max(1, Math.round(this.displayWidth * this.dpr));
    this.backingHeight = Math.max(1, Math.round(this.displayHeight * this.dpr));
    this.backingScaleX = this.backingWidth / this.logicalWidth;
    this.backingScaleY = this.backingHeight / this.logicalHeight;

    if (this.canvas.width !== this.backingWidth) {
      this.canvas.width = this.backingWidth;
    }
    if (this.canvas.height !== this.backingHeight) {
      this.canvas.height = this.backingHeight;
    }

    this.applyCanvasStyle(pixelated);
    for (const listener of this.resizeListeners) {
      listener(this);
    }
  }

  private applyCanvasStyle(pixelated: boolean): void {
    this.canvas.style.width = `${this.displayWidth}px`;
    this.canvas.style.height = `${this.displayHeight}px`;
    this.canvas.style.position = 'absolute';
    this.canvas.style.left = `${this.offsetX}px`;
    this.canvas.style.top = `${this.offsetY}px`;
    this.canvas.style.imageRendering = pixelated ? 'pixelated' : 'auto';
  }

  /**
   * Convert client (screen) coordinates to logical coordinates.
   * @param clientX - Screen X coordinate.
   * @param clientY - Screen Y coordinate.
   */
  clientToLogical(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: ((clientX - rect.left) / rect.width) * this.logicalWidth,
      y: ((clientY - rect.top) / rect.height) * this.logicalHeight,
    };
  }

  /**
   * Clean up event listeners and optionally remove the owned canvas.
   * @param removeOwnedCanvas - Whether to remove the canvas from the DOM.
   */
  destroy(removeOwnedCanvas: boolean = false): void {
    window.removeEventListener('resize', this.resizeFn);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.resizeListeners.clear();
    if (removeOwnedCanvas && this.ownsCanvas) {
      this.canvas.remove();
    }
  }
}

function computeScale(
  windowW: number,
  windowH: number,
  logicalW: number,
  logicalH: number,
  mode: ScaleMode,
): { scaleX: number; scaleY: number; offsetX: number; offsetY: number } {
  const ratioX = windowW / logicalW;
  const ratioY = windowH / logicalH;

  switch (mode) {
    case 'stretch':
      return { scaleX: ratioX, scaleY: ratioY, offsetX: 0, offsetY: 0 };

    case 'integer': {
      const s = Math.max(1, Math.floor(Math.min(ratioX, ratioY)));
      const w = logicalW * s;
      const h = logicalH * s;
      return {
        scaleX: s,
        scaleY: s,
        offsetX: Math.floor((windowW - w) / 2),
        offsetY: Math.floor((windowH - h) / 2),
      };
    }

    case 'integer-or-fit': {
      const integerScale = Math.floor(Math.min(ratioX, ratioY));
      if (integerScale >= 1) {
        const w = logicalW * integerScale;
        const h = logicalH * integerScale;
        return {
          scaleX: integerScale,
          scaleY: integerScale,
          offsetX: Math.floor((windowW - w) / 2),
          offsetY: Math.floor((windowH - h) / 2),
        };
      }
    }

    default: {
      const s = Math.min(ratioX, ratioY);
      const w = Math.floor(logicalW * s);
      const h = Math.floor(logicalH * s);
      return {
        scaleX: s,
        scaleY: s,
        offsetX: Math.floor((windowW - w) / 2),
        offsetY: Math.floor((windowH - h) / 2),
      };
    }
  }
}

/** Get the canvas manager of the active engine. */
export function getCanvasState(): CanvasManager | null {
  return activeEngine?.canvasManager ?? null;
}

/**
 * Add a resize listener to the active engine's canvas manager.
 * @param listener - Callback triggered when canvas is resized.
 * @returns Function to unsubscribe the listener.
 */
export function addCanvasResizeListener(listener: CanvasResizeListener): () => void {
  const manager = activeEngine?.canvasManager;
  if (!manager) return () => {};
  return manager.addResizeListener(listener);
}

/**
 * Convert client coordinates to logical coordinates using canvas state.
 * @param state - The CanvasManager state.
 * @param clientX - Screen X coordinate.
 * @param clientY - Screen Y coordinate.
 */
export function clientToLogical(
  state: CanvasManager,
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  return state.clientToLogical(clientX, clientY);
}

