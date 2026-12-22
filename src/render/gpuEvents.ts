/** What {@link onGpuRestored} callbacks are told. */
export interface GpuRestoredInfo {
    /**
     * True when WebGPU couldn't get a new device and drawing moved to the next
     * renderer. Framebuffers made before then belong to the old renderer, so
     * make them again with `createFrameBuffer`.
     */
    rendererChanged: boolean;
}

const restoredListeners = new Set<(info: GpuRestoredInfo) => void>();

/**
 * Run `callback` after the renderer has recovered from a lost GPU
 * (WebGL2 context restored, a new WebGPU device, or a hand-over to the next renderer).
 *
 * Textures and text come back by themselves, but whatever was drawn into a
 * framebuffer is gone: redraw anything you drew into one only once, like a
 * pre-baked background. Framebuffers you redraw every frame need nothing.
 *
 * Returns a function that removes the callback.
 *
 * @example
 * ```ts
 * const bg = createFrameBuffer(640, 360);
 * function bakeBackground() { bindFrameBuffer(bg); ...; bindFrameBuffer(null); }
 * bakeBackground();
 * onGpuRestored(bakeBackground);
 * ```
 */
export function onGpuRestored(callback: (info: GpuRestoredInfo) => void): () => void {
    restoredListeners.add(callback);
    return () => {
        restoredListeners.delete(callback);
    };
}

/** @internal Called by the renderers once they can draw again after a loss. */
export function notifyGpuRestored(rendererChanged = false): void {
    for (const cb of [...restoredListeners]) {
        try {
            cb({ rendererChanged });
        } catch (err) {
            console.error("[tinyts] onGpuRestored callback failed:", err);
        }
    }
}
