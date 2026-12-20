import { type CanvasManager } from "./canvas";
import { activeEngine } from "./engine";

const globalActionMap: Record<string, string[]> = {};

/** Radial dead zone applied to gamepad sticks. */
const STICK_DEAD_ZONE = 0.15;

export type TouchControlsVisibility = "auto" | "always" | "never";

export interface TouchControlButtonConfig {
    id?: string;
    label: string;
    keys: string | string[];
}

export interface TouchControlsConfig {
    left?: string | string[];
    right?: string | string[];
    up?: string | string[];
    down?: string | string[];
    buttons?: TouchControlButtonConfig[];
    visibility?: TouchControlsVisibility;
}

interface TouchControlButtonInternal {
    el: HTMLElement;
    keys: string[];
    activePointers: Set<number>;
}

/** Manages keyboard, mouse, touch, and gamepad input states. */
export class InputManager {
    readonly canvasManager: CanvasManager;
    /** Map of key codes to their pressed, down, or released state bitmasks. */
    readonly keyboardState: Record<string, number> = {};
    /** Action names mapped to a list of key/button codes. */
    readonly actionMap: Record<string, string[]> = {};
    /** Map of action names to their active state bitmasks. */
    readonly actionState: Record<string, number> = {};
    mouseX = 0;
    mouseY = 0;
    mouseBtnDown = 0;
    mouseBtnPressed = 0;
    mouseBtnReleased = 0;
    mouseWheelDelta = 0;

    touchActive = false;
    touchX = 0;
    touchY = 0;
    /** Whether touch events also trigger mouse events. */
    touchMappedToMouse = false;

    /** Active gamepad index, or -1 if none. */
    gamepadIndex = -1;

    /** Last polled pressed state of the active gamepad's buttons. */
    private padButtons: boolean[] = [];
    /** Transient bits held back while extra fixed steps run (see stashTransient). */
    private stashedKeys: Record<string, number> = {};
    private stashedActions: Record<string, number> = {};
    private stashedMousePressed = 0;
    private stashedMouseReleased = 0;
    private stashedWheel = 0;
    private hasStash = false;

    private touchControlsRoot: HTMLElement | null = null;
    private touchControlButtons: TouchControlButtonInternal[] = [];
    private touchCodeCounts: Record<string, number> = {};
    private removeTouchResizeListener: (() => void) | null = null;
    private onKeyDownBound: (e: KeyboardEvent) => void;
    private onKeyUpBound: (e: KeyboardEvent) => void;
    private onMouseMoveBound: (e: MouseEvent) => void;
    private onMouseDownBound: (e: MouseEvent) => void;
    private onMouseUpBound: (e: MouseEvent) => void;
    private onWheelBound: (e: WheelEvent) => void;
    private onTouchStartBound: (e: TouchEvent) => void;
    private onTouchMoveBound: (e: TouchEvent) => void;
    private onTouchEndBound: (e: TouchEvent) => void;
    private onBlurBound: () => void;

    constructor(canvasManager: CanvasManager) {
        this.canvasManager = canvasManager;

        // Copy any action bindings made prior to engine startup
        Object.assign(this.actionMap, globalActionMap);

        this.onKeyDownBound = (e) => this.onKeyDown(e);
        this.onKeyUpBound = (e) => this.onKeyUp(e);
        this.onMouseMoveBound = (e) => this.onMouseMove(e);
        this.onMouseDownBound = (e) => this.onMouseDown(e);
        this.onMouseUpBound = (e) => this.onMouseUp(e);
        this.onWheelBound = (e) => this.onWheel(e);
        this.onTouchStartBound = (e) => this.onTouchStart(e);
        this.onTouchMoveBound = (e) => this.onTouchMove(e);
        this.onTouchEndBound = (e) => this.onTouchEnd(e);
        this.onBlurBound = () => this.reset();

        window.addEventListener("keydown", this.onKeyDownBound);
        window.addEventListener("keyup", this.onKeyUpBound);
        window.addEventListener("blur", this.onBlurBound);

        const canvas = this.canvasManager.canvas;
        if (
            typeof canvas.hasAttribute !== "function" ||
            !canvas.hasAttribute("tabindex")
        ) {
            canvas.tabIndex = 0;
        }
        canvas.style.outline = "none";
        canvas.addEventListener("mousemove", this.onMouseMoveBound);
        canvas.addEventListener("mousedown", this.onMouseDownBound);
        // On window so a button released outside the canvas still lets go.
        window.addEventListener("mouseup", this.onMouseUpBound);
        canvas.addEventListener("wheel", this.onWheelBound, { passive: true });

        canvas.addEventListener("touchstart", this.onTouchStartBound, {
            passive: false,
        });
        canvas.addEventListener("touchmove", this.onTouchMoveBound, {
            passive: false,
        });
        canvas.addEventListener("touchend", this.onTouchEndBound);
        canvas.addEventListener("touchcancel", this.onTouchEndBound);
    }

    private onKeyDown(e: KeyboardEvent): void {
        if (!this.shouldHandleKeyboardEvent(e)) return;
        if (this.shouldPreventBrowserDefault(e)) e.preventDefault();
        if (e.repeat) return;
        this.pressCode(e.code);
    }

    private onKeyUp(e: KeyboardEvent): void {
        if (!this.shouldHandleKeyboardEvent(e)) return;
        if (this.shouldPreventBrowserDefault(e)) e.preventDefault();
        this.releaseCode(e.code);
    }

    private onMouseMove(e: MouseEvent): void {
        const pos = this.canvasManager.clientToLogical(e.clientX, e.clientY);
        this.mouseX = pos.x;
        this.mouseY = pos.y;
    }

    private onMouseDown(e: MouseEvent): void {
        this.focusCanvas();
        e.preventDefault();
        const btn = e.button;
        if (!(this.mouseBtnDown & (1 << btn))) {
            this.mouseBtnPressed |= 1 << btn;
        }
        this.mouseBtnDown |= 1 << btn;

        const code = `Mouse${btn}`;
        this.pressCode(code);
    }

    private onMouseUp(e: MouseEvent): void {
        const btn = e.button;
        if (!(this.mouseBtnDown & (1 << btn))) return;
        this.mouseBtnDown &= ~(1 << btn);
        this.mouseBtnReleased |= 1 << btn;

        const code = `Mouse${btn}`;
        this.releaseCode(code);
    }

    private onWheel(e: WheelEvent): void {
        this.mouseWheelDelta += e.deltaY;
    }

    private onTouchStart(e: TouchEvent): void {
        this.focusCanvas();
        const touch = e.touches[0];
        if (!touch) return;
        this.touchActive = true;

        const pos = this.canvasManager.clientToLogical(
            touch.clientX,
            touch.clientY,
        );
        this.touchX = pos.x;
        this.touchY = pos.y;

        if (this.touchMappedToMouse) {
            e.preventDefault();
            this.mouseX = this.touchX;
            this.mouseY = this.touchY;
            if (!(this.mouseBtnDown & 1)) {
                this.mouseBtnPressed |= 1;
            }
            this.mouseBtnDown |= 1;
        }
    }

    private onTouchMove(e: TouchEvent): void {
        const touch = e.touches[0];
        if (!touch) return;

        const pos = this.canvasManager.clientToLogical(
            touch.clientX,
            touch.clientY,
        );
        this.touchX = pos.x;
        this.touchY = pos.y;

        if (this.touchMappedToMouse) {
            e.preventDefault();
            this.mouseX = this.touchX;
            this.mouseY = this.touchY;
        }
    }

    private onTouchEnd(e: TouchEvent): void {
        if (e.touches.length === 0) {
            this.touchActive = false;
        }

        if (this.touchMappedToMouse && e.touches.length === 0) {
            this.mouseBtnDown &= ~1;
            this.mouseBtnReleased |= 1;
        }
    }

    addTouchControls(config: TouchControlsConfig): () => void {
        this.removeTouchControls();

        const root = document.createElement("div");
        root.className = "tinyts-touch-controls";
        root.style.cssText = [
            "position:absolute",
            "pointer-events:none",
            "z-index:50",
            "display:flex",
            "align-items:flex-end",
            "justify-content:space-between",
            "box-sizing:border-box",
            "padding:12px",
            "touch-action:none",
            "user-select:none",
            "-webkit-user-select:none",
        ].join(";");

        const visibility = config.visibility ?? "auto";
        if (visibility === "never") root.style.display = "none";
        else if (visibility === "auto") {
            root.style.display = this.isLikelyTouchDevice() ? "flex" : "none";
        }

        const leftGroup = document.createElement("div");
        leftGroup.className = "tinyts-touch-dpad";
        leftGroup.style.cssText = [
            "display:grid",
            "grid-template-columns:42px 42px 42px",
            "grid-template-rows:42px 42px 42px",
            "gap:6px",
            "pointer-events:none",
        ].join(";");

        const rightGroup = document.createElement("div");
        rightGroup.className = "tinyts-touch-actions";
        rightGroup.style.cssText = [
            "display:flex",
            "align-items:flex-end",
            "gap:8px",
            "pointer-events:none",
        ].join(";");

        root.appendChild(leftGroup);
        root.appendChild(rightGroup);

        const dpad = [
            { label: "UP", keys: config.up, col: 2, row: 1 },
            { label: "LT", keys: config.left, col: 1, row: 2 },
            { label: "RT", keys: config.right, col: 3, row: 2 },
            { label: "DN", keys: config.down, col: 2, row: 3 },
        ];

        for (const item of dpad) {
            if (!item.keys) continue;
            const button = this.createTouchButton(item.label, item.keys);
            button.el.style.gridColumn = String(item.col);
            button.el.style.gridRow = String(item.row);
            leftGroup.appendChild(button.el);
            this.touchControlButtons.push(button);
        }

        for (const item of config.buttons ?? []) {
            const button = this.createTouchButton(item.label, item.keys);
            button.el.dataset.touchControl = item.id ?? item.label;
            button.el.style.minWidth = "54px";
            button.el.style.height = "54px";
            rightGroup.appendChild(button.el);
            this.touchControlButtons.push(button);
        }

        const parent = this.canvasManager.canvas.parentElement ?? document.body;
        if (
            typeof getComputedStyle === "function" &&
            getComputedStyle(parent).position === "static"
        ) {
            parent.style.position = "relative";
        }
        parent.appendChild(root);
        this.touchControlsRoot = root;
        this.syncTouchControlsRoot();
        this.removeTouchResizeListener = this.canvasManager.addResizeListener(
            () => this.syncTouchControlsRoot(),
        );

        return () => this.removeTouchControls();
    }

    removeTouchControls(): void {
        for (const button of this.touchControlButtons) {
            this.releaseTouchButton(button);
        }
        this.touchControlButtons = [];
        this.touchCodeCounts = {};
        if (this.removeTouchResizeListener) {
            this.removeTouchResizeListener();
            this.removeTouchResizeListener = null;
        }
        this.touchControlsRoot?.remove();
        this.touchControlsRoot = null;
    }

    private createTouchButton(
        label: string,
        keys: string | string[],
    ): TouchControlButtonInternal {
        const el = document.createElement("button");
        el.type = "button";
        el.textContent = label;
        el.style.cssText = [
            "width:42px",
            "height:42px",
            "display:inline-flex",
            "align-items:center",
            "justify-content:center",
            "pointer-events:auto",
            "border:1px solid rgba(205,214,244,0.75)",
            "background:rgba(17,17,27,0.55)",
            "color:#cdd6f4",
            "font:700 8px TinyTS, monospace",
            "padding:0",
            "margin:0",
            "border-radius:0",
            "touch-action:none",
            "user-select:none",
            "-webkit-user-select:none",
        ].join(";");

        const button: TouchControlButtonInternal = {
            el,
            keys: normalizeKeys(keys),
            activePointers: new Set(),
        };

        el.addEventListener("pointerdown", (e) => {
            e.preventDefault();
            this.focusCanvas();
            button.activePointers.add(e.pointerId);
            if (typeof el.setPointerCapture === "function") {
                el.setPointerCapture(e.pointerId);
            }
            el.style.background = "rgba(137,180,250,0.72)";
            for (const code of button.keys) this.pressTouchCode(code);
        });

        const release = (e: PointerEvent) => {
            if (!button.activePointers.has(e.pointerId)) return;
            e.preventDefault();
            button.activePointers.delete(e.pointerId);
            if (button.activePointers.size === 0) {
                el.style.background = "rgba(17,17,27,0.55)";
            }
            for (const code of button.keys) this.releaseTouchCode(code);
        };

        el.addEventListener("pointerup", release);
        el.addEventListener("pointercancel", release);
        el.addEventListener("lostpointercapture", release);

        return button;
    }

    private syncTouchControlsRoot(): void {
        if (!this.touchControlsRoot) return;
        const canvas = this.canvasManager.canvas;
        const parent =
            this.touchControlsRoot.parentElement ?? document.body;
        const canvasRect = canvas.getBoundingClientRect();
        const parentRect = parent.getBoundingClientRect();
        this.touchControlsRoot.style.left = `${canvasRect.left - parentRect.left}px`;
        this.touchControlsRoot.style.top = `${canvasRect.top - parentRect.top}px`;
        this.touchControlsRoot.style.width = `${canvasRect.width}px`;
        this.touchControlsRoot.style.height = `${canvasRect.height}px`;
    }

    private releaseTouchButton(button: TouchControlButtonInternal): void {
        const count = button.activePointers.size;
        button.activePointers.clear();
        button.el.style.background = "rgba(17,17,27,0.55)";
        for (let i = 0; i < count; i++) {
            for (const code of button.keys) this.releaseTouchCode(code);
        }
    }

    private pressTouchCode(code: string): void {
        this.touchCodeCounts[code] = (this.touchCodeCounts[code] ?? 0) + 1;
        if (this.touchCodeCounts[code] === 1) {
            this.pressCode(code);
        }
    }

    private releaseTouchCode(code: string): void {
        const count = this.touchCodeCounts[code] ?? 0;
        if (count <= 1) {
            delete this.touchCodeCounts[code];
            this.releaseCode(code);
        } else {
            this.touchCodeCounts[code] = count - 1;
        }
    }

    private pressCode(code: string): void {
        const wasDown = (this.keyboardState[code] ?? 0) & 1;
        this.keyboardState[code] =
            wasDown
                ? (this.keyboardState[code] ?? 0) | 1
                : (this.keyboardState[code] ?? 0) | 3;

        for (const name of Object.keys(this.actionMap)) {
            if (this.actionMap[name].includes(code)) {
                this.actionState[name] =
                    wasDown
                        ? (this.actionState[name] ?? 0) | 1
                        : (this.actionState[name] ?? 0) | 3;
            }
        }
    }

    private releaseCode(code: string): void {
        this.keyboardState[code] = (this.keyboardState[code] ?? 0) & ~1;
        this.keyboardState[code] = (this.keyboardState[code] ?? 0) | 4;

        for (const name of Object.keys(this.actionMap)) {
            if (this.actionMap[name].includes(code)) {
                this.actionState[name] = (this.actionState[name] ?? 0) & ~1;
                this.actionState[name] = (this.actionState[name] ?? 0) | 4;
            }
        }
    }

    private isLikelyTouchDevice(): boolean {
        return (
            typeof matchMedia === "function" &&
            matchMedia("(pointer: coarse)").matches
        );
    }

    private focusCanvas(): void {
        const canvas = this.canvasManager.canvas;
        if (document.activeElement !== canvas && typeof canvas.focus === "function") {
            canvas.focus({ preventScroll: true });
        }
    }

    private shouldHandleKeyboardEvent(e: KeyboardEvent): boolean {
        const target = e.target as HTMLElement | null;
        if (target && target !== this.canvasManager.canvas) {
            const tag = target.tagName;
            if (
                tag === "INPUT" ||
                tag === "TEXTAREA" ||
                tag === "SELECT" ||
                target.isContentEditable
            ) {
                return false;
            }
        }
        return true;
    }

    private shouldPreventBrowserDefault(e: KeyboardEvent): boolean {
        if (e.altKey || e.ctrlKey || e.metaKey) return false;
        if (document.activeElement !== this.canvasManager.canvas) return false;
        return true;
    }

    /**
     * Poll gamepads once and route the active pad's buttons through the same
     * press/release path as keys, so `Gamepad{i}` codes and bound actions update.
     * The engine calls this once per frame.
     */
    updateGamepad(): void {
        if (
            typeof navigator === "undefined" ||
            typeof navigator.getGamepads !== "function"
        ) {
            return;
        }

        const pad = this.pickGamepad(navigator.getGamepads());
        const buttons = pad?.buttons;
        const count = Math.max(this.padButtons.length, buttons?.length ?? 0);
        for (let i = 0; i < count; i++) {
            const pressed = buttons?.[i]?.pressed ?? false;
            if (pressed === (this.padButtons[i] ?? false)) continue;
            this.padButtons[i] = pressed;
            if (pressed) this.pressCode(`Gamepad${i}`);
            else this.releaseCode(`Gamepad${i}`);
        }
        this.gamepadIndex = pad ? pad.index : -1;
    }

    /**
     * Choose one pad: stay on the current pad while it has input, switch to
     * another pad when it gets input, otherwise prefer a "standard" mapping.
     * Reading one pad keeps a second (or phantom) device from fighting it.
     */
    private pickGamepad(pads: ArrayLike<Gamepad | null>): Gamepad | null {
        let current: Gamepad | null = null;
        let withInput: Gamepad | null = null;
        let standard: Gamepad | null = null;
        let first: Gamepad | null = null;
        for (let i = 0; i < pads.length; i++) {
            const gp = pads[i];
            if (!gp || gp.connected === false) continue;
            first ??= gp;
            if (!standard && gp.mapping === "standard") standard = gp;
            if (gp.index === this.gamepadIndex) current = gp;
            else if (!withInput && gamepadHasInput(gp)) withInput = gp;
        }
        if (current && gamepadHasInput(current)) return current;
        return withInput ?? current ?? standard ?? first;
    }

    /**
     * Hold back this frame's pressed/released bits after the first fixed step,
     * so later steps in the same frame don't see the same press again.
     * Call `restoreTransient` before rendering.
     */
    stashTransient(): void {
        for (const code in this.keyboardState) {
            const bits = this.keyboardState[code] & 6;
            if (!bits) continue;
            this.stashedKeys[code] = bits;
            this.keyboardState[code] &= 1;
        }
        for (const name in this.actionState) {
            const bits = this.actionState[name] & 6;
            if (!bits) continue;
            this.stashedActions[name] = bits;
            this.actionState[name] &= 1;
        }
        this.stashedMousePressed = this.mouseBtnPressed;
        this.stashedMouseReleased = this.mouseBtnReleased;
        this.stashedWheel = this.mouseWheelDelta;
        this.mouseBtnPressed = 0;
        this.mouseBtnReleased = 0;
        this.mouseWheelDelta = 0;
        this.hasStash = true;
    }

    /** Put back bits held by `stashTransient`, so render sees this frame's presses. */
    restoreTransient(): void {
        if (!this.hasStash) return;
        for (const code in this.stashedKeys) {
            this.keyboardState[code] =
                (this.keyboardState[code] ?? 0) | this.stashedKeys[code];
        }
        for (const name in this.stashedActions) {
            this.actionState[name] =
                (this.actionState[name] ?? 0) | this.stashedActions[name];
        }
        this.mouseBtnPressed |= this.stashedMousePressed;
        this.mouseBtnReleased |= this.stashedMouseReleased;
        this.mouseWheelDelta += this.stashedWheel;
        this.clearStash();
    }

    private clearStash(): void {
        for (const code in this.stashedKeys) delete this.stashedKeys[code];
        for (const name in this.stashedActions) delete this.stashedActions[name];
        this.stashedMousePressed = 0;
        this.stashedMouseReleased = 0;
        this.stashedWheel = 0;
        this.hasStash = false;
    }

    /** Reset all input states. */
    reset(): void {
        for (const button of this.touchControlButtons) {
            button.activePointers.clear();
            button.el.style.background = "rgba(17,17,27,0.55)";
        }
        this.touchCodeCounts = {};
        for (const code in this.keyboardState) delete this.keyboardState[code];
        for (const name in this.actionState) delete this.actionState[name];
        this.mouseX = 0;
        this.mouseY = 0;
        this.mouseBtnDown = 0;
        this.mouseBtnPressed = 0;
        this.mouseBtnReleased = 0;
        this.mouseWheelDelta = 0;
        this.touchActive = false;
        this.touchX = 0;
        this.touchY = 0;
        this.gamepadIndex = -1;
        this.padButtons = [];
        this.clearStash();
    }

    /** Clear single-frame transition states (pressed and released). */
    clearTransient(): void {
        for (const code in this.keyboardState) {
            this.keyboardState[code] &= 1;
        }
        for (const name in this.actionState) {
            this.actionState[name] &= 1;
        }
        this.mouseBtnPressed = 0;
        this.mouseBtnReleased = 0;
        this.mouseWheelDelta = 0;
    }

    /** Clean up all event listeners and reset states. */
    destroy(): void {
        window.removeEventListener("keydown", this.onKeyDownBound);
        window.removeEventListener("keyup", this.onKeyUpBound);
        window.removeEventListener("blur", this.onBlurBound);

        const canvas = this.canvasManager.canvas;
        canvas.removeEventListener("mousemove", this.onMouseMoveBound);
        canvas.removeEventListener("mousedown", this.onMouseDownBound);
        window.removeEventListener("mouseup", this.onMouseUpBound);
        canvas.removeEventListener("wheel", this.onWheelBound);

        canvas.removeEventListener("touchstart", this.onTouchStartBound);
        canvas.removeEventListener("touchmove", this.onTouchMoveBound);
        canvas.removeEventListener("touchend", this.onTouchEndBound);
        canvas.removeEventListener("touchcancel", this.onTouchEndBound);
        this.removeTouchControls();
        this.reset();
    }
}

// Compatibility Global Helpers
/** Check if a key is held down. */
export function keyDown(code: string): boolean {
    const mgr = activeEngine?.inputManager;
    if (!mgr) return false;
    return (mgr.keyboardState[code] ?? 0) & 1 ? true : false;
}

/** Check if a key was pressed this frame. */
export function keyPressed(code: string): boolean {
    const mgr = activeEngine?.inputManager;
    if (!mgr) return false;
    return (mgr.keyboardState[code] ?? 0) & 2 ? true : false;
}

/** Check if a key was released this frame. */
export function keyReleased(code: string): boolean {
    const mgr = activeEngine?.inputManager;
    if (!mgr) return false;
    return (mgr.keyboardState[code] ?? 0) & 4 ? true : false;
}

/** Get logical mouse coordinates. */
export function mousePos(): { x: number; y: number } {
    const mgr = activeEngine?.inputManager;
    if (!mgr) return { x: 0, y: 0 };
    return { x: mgr.mouseX, y: mgr.mouseY };
}

/** Check if a mouse button is held down. */
export function mouseDown(button?: number): boolean {
    const mgr = activeEngine?.inputManager;
    if (!mgr) return false;
    if (button === undefined) return mgr.mouseBtnDown !== 0;
    return (mgr.mouseBtnDown & (1 << button)) !== 0;
}

/** Check if a mouse button was pressed this frame. */
export function mousePressed(button?: number): boolean {
    const mgr = activeEngine?.inputManager;
    if (!mgr) return false;
    if (button === undefined) return mgr.mouseBtnPressed !== 0;
    return (mgr.mouseBtnPressed & (1 << button)) !== 0;
}

/** Check if a mouse button was released this frame. */
export function mouseReleased(button?: number): boolean {
    const mgr = activeEngine?.inputManager;
    if (!mgr) return false;
    if (button === undefined) return mgr.mouseBtnReleased !== 0;
    return (mgr.mouseBtnReleased & (1 << button)) !== 0;
}

/** Get mouse wheel scroll delta. */
export function mouseWheel(): number {
    return activeEngine?.inputManager?.mouseWheelDelta ?? 0;
}

/**
 * Bind an action name to a set of keys or buttons.
 * @param keys - Key or button codes.
 */
export function bindAction(name: string, keys: string | string[]): void {
    const list = normalizeKeys(keys);
    globalActionMap[name] = list;
    if (activeEngine?.inputManager) {
        activeEngine.inputManager.actionMap[name] = list;
    }
}

/** Check if an action is currently held down. */
export function actionDown(name: string): boolean {
    const mgr = activeEngine?.inputManager;
    if (!mgr) return false;
    const state = mgr.actionState[name] ?? 0;
    if (state & 1) return true;

    const keys = mgr.actionMap[name];
    if (keys) {
        for (const key of keys) {
            const mouseButton = mouseButtonFromCode(key);
            const isDown =
                mouseButton !== null
                    ? (mgr.mouseBtnDown & (1 << mouseButton)) !== 0
                    : (mgr.keyboardState[key] ?? 0) & 1
                      ? true
                      : false;
            if (isDown) return true;
        }
    }
    return false;
}

/** Check if an action was pressed this frame. */
export function actionPressed(name: string): boolean {
    const mgr = activeEngine?.inputManager;
    if (!mgr) return false;
    const state = mgr.actionState[name] ?? 0;
    if (state & 2) return true;

    const keys = mgr.actionMap[name];
    if (keys) {
        for (const key of keys) {
            const mouseButton = mouseButtonFromCode(key);
            const isPressed =
                mouseButton !== null
                    ? (mgr.mouseBtnPressed & (1 << mouseButton)) !== 0
                    : (mgr.keyboardState[key] ?? 0) & 2
                      ? true
                      : false;
            if (isPressed) return true;
        }
    }
    return false;
}

/** Check if an action was released this frame. */
export function actionReleased(name: string): boolean {
    const mgr = activeEngine?.inputManager;
    if (!mgr) return false;
    const state = mgr.actionState[name] ?? 0;
    if (state & 4) return true;

    const keys = mgr.actionMap[name];
    if (keys) {
        for (const key of keys) {
            const mouseButton = mouseButtonFromCode(key);
            const isReleased =
                mouseButton !== null
                    ? (mgr.mouseBtnReleased & (1 << mouseButton)) !== 0
                    : (mgr.keyboardState[key] ?? 0) & 4
                      ? true
                      : false;
            if (isReleased) return true;
        }
    }
    return false;
}

/** Check if a gamepad button is held down. */
export function gamepadIsDown(button: number): boolean {
    const mgr = activeEngine?.inputManager;
    if (!mgr) return false;
    return (mgr.keyboardState[`Gamepad${button}`] ?? 0) & 1 ? true : false;
}

/**
 * Get the x and y axes of a gamepad stick.
 * @param stick - Stick index (0 for left, 1 for right).
 */
export function gamepadStick(stick: number): { x: number; y: number } {
    const result = { x: 0, y: 0 };
    const mgr = activeEngine?.inputManager;
    if (!mgr) return result;

    if (typeof navigator.getGamepads !== "function") return result;
    const gamepads = navigator.getGamepads();
    for (const gp of gamepads) {
        if (!gp || gp.index !== mgr.gamepadIndex) continue;
        if (stick === 0) {
            result.x = gp.axes[0] ?? 0;
            result.y = gp.axes[1] ?? 0;
        } else {
            result.x = gp.axes[2] ?? 0;
            result.y = gp.axes[3] ?? 0;
        }

        if (Math.hypot(result.x, result.y) < STICK_DEAD_ZONE) {
            result.x = 0;
            result.y = 0;
        }
        break;
    }
    return result;
}

/** Check if touch input is currently active. */
export function isTouchActive(): boolean {
    return activeEngine?.inputManager?.touchActive ?? false;
}

/** Get logical touch coordinates. */
export function touchPos(): { x: number; y: number } {
    const mgr = activeEngine?.inputManager;
    if (!mgr) return { x: 0, y: 0 };
    return { x: mgr.touchX, y: mgr.touchY };
}

/** Set whether touch events also trigger mouse events. */
export function setTouchMappedToMouse(enabled: boolean): void {
    const mgr = activeEngine?.inputManager;
    if (mgr) {
        mgr.touchMappedToMouse = enabled;
    }
}

/** Add on-screen touch controls mapped to normal key/action input. */
export function addTouchControls(config: TouchControlsConfig): () => void {
    const mgr = activeEngine?.inputManager;
    if (!mgr) return () => {};
    return mgr.addTouchControls(config);
}

/** Remove active on-screen touch controls. */
export function removeTouchControls(): void {
    activeEngine?.inputManager?.removeTouchControls();
}

function mouseButtonFromCode(code: string): number | null {
    if (!code.startsWith("Mouse")) return null;
    const button = Number(code.slice(5));
    return Number.isInteger(button) && button >= 0 ? button : null;
}

/** A button is pressed, or (on a standard mapping) a stick is pushed. */
function gamepadHasInput(gp: Gamepad): boolean {
    for (const button of gp.buttons) {
        if (button?.pressed) return true;
    }
    if (gp.mapping !== "standard") return false;
    for (let a = 0; a + 1 < Math.min(gp.axes.length, 4); a += 2) {
        if (Math.hypot(gp.axes[a], gp.axes[a + 1]) >= STICK_DEAD_ZONE) {
            return true;
        }
    }
    return false;
}

function normalizeKeys(keys: string | string[]): string[] {
    return Array.isArray(keys) ? keys : [keys];
}
