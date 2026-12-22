// Buttons for fingers, drawn like the rest of the page. They press the same keys
// a keyboard does. Held sideways they sit in the corners, and on a phone held
// upright they go in the space under the picture.

const CSS = `
.pad{position:absolute;inset:0;pointer-events:none;z-index:50;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;font:700 13px ui-rounded,"SF Pro Rounded","Comic Neue",system-ui,sans-serif;color:#2b2536}
.pad>*{position:absolute;pointer-events:auto;touch-action:none}
.pad .stick{left:max(10px,env(safe-area-inset-left));bottom:max(10px,env(safe-area-inset-bottom));width:132px;height:132px;border-radius:50%;background:rgba(248,236,208,.5);border:2.5px solid rgba(43,37,54,.75)}
.pad .stick i{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px;border-radius:50%;background:#f8ecd0;border:2.5px solid #2b2536}
.pad button{width:58px;height:58px;border-radius:50%;padding:0;margin:0;font:inherit;color:inherit;background:rgba(248,236,208,.78);border:2.5px solid #2b2536}
.pad button.on{background:#f3bf4a}
.pad button[hidden]{display:none}
.pad .cut{right:84px;bottom:14px;width:70px;height:70px}
.pad .talk{right:12px;bottom:58px}
.pad .hook{right:76px;bottom:94px}
.pad .guard{right:164px;bottom:22px}
.pad .fire{right:146px;bottom:92px}
.pad .map{right:12px;bottom:128px;width:48px;height:48px}
.pad.talking .stick,.pad.talking .hook,.pad.talking .guard,.pad.talking .fire,.pad.talking .map{visibility:hidden}
.pad.talking .cut{visibility:hidden}
.pad.talking .talk{bottom:max(14px,calc(50% - 29px))}
.pad.asking .stick{visibility:visible;bottom:max(14px,calc(50% - 66px))}
@media (orientation:portrait){
.pad .stick{width:150px;height:150px;left:14px;bottom:calc(9vh + env(safe-area-inset-bottom))}
.pad .stick i{width:66px;height:66px;margin:-33px}
.pad{--b:calc(9vh + env(safe-area-inset-bottom))}
.pad .cut{bottom:var(--b);right:78px}.pad .talk{bottom:calc(var(--b) + 56px)}.pad .hook{bottom:calc(var(--b) + 86px)}.pad .guard{bottom:calc(var(--b) + 6px);right:154px}.pad .fire{bottom:calc(var(--b) + 76px);right:140px}.pad .map{bottom:calc(var(--b) + 130px)}
.pad.talking .stick,.pad.talking button{visibility:visible}
.pad.talking .talk{bottom:calc(var(--b) + 56px)}.pad.asking .stick{bottom:var(--b)}
body.touch #app{height:min(100%,calc(56.25vw + 12vh));padding-top:max(4vh,env(safe-area-inset-top));box-sizing:border-box}
}`;

/** What the hero can do just now, so there's no button for something you haven't found. */
export interface Able { hook: boolean; guard: boolean; fire: boolean; talking: boolean; asking: boolean }

export function touchPad(able: () => Able) {
    if (!matchMedia("(pointer: coarse)").matches) return;
    const style = document.createElement("style"), pad = document.createElement("div");
    style.textContent = CSS;
    document.head.append(style);
    document.body.classList.add("touch");
    pad.className = "pad";
    document.body.append(pad);

    const held = new Set<string>();
    const press = (code: string, on: boolean) => {
        if (on === held.has(code)) return;
        if (on) held.add(code); else held.delete(code);
        window.dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code }));
    };

    // A stick you can start anywhere on and wander off. Eight ways, like the arrow keys.
    const stick = document.createElement("div"), knob = document.createElement("i");
    stick.className = "stick";
    stick.append(knob);
    pad.append(stick);
    const WAYS: [string, number, number][] = [["KeyD", 1, 0], ["KeyA", -1, 0], ["KeyS", 0, 1], ["KeyW", 0, -1]];
    const steer = (x: number, y: number) => {
        const d = Math.hypot(x, y), l = Math.min(1, d) || 0;
        knob.style.transform = d ? `translate(${(x / d) * l * 34}px,${(y / d) * l * 34}px)` : "";
        for (const [code, a, b] of WAYS) press(code, d > 0.28 && (x * a + y * b) / d > 0.42);
    };
    let finger = -1;
    const move = (e: PointerEvent) => {
        if (e.pointerId !== finger) return;
        const r = stick.getBoundingClientRect();
        steer((e.clientX - r.left - r.width / 2) / (r.width * 0.42), (e.clientY - r.top - r.height / 2) / (r.height * 0.42));
    };
    stick.addEventListener("pointerdown", (e) => { e.preventDefault(); finger = e.pointerId; stick.setPointerCapture(finger); move(e); });
    stick.addEventListener("pointermove", move);
    const drop = (e: PointerEvent) => { if (e.pointerId === finger) { finger = -1; steer(0, 0); } };
    for (const n of ["pointerup", "pointercancel", "lostpointercapture"] as const) stick.addEventListener(n, drop);

    const button = (name: string, label: string, code: string) => {
        const b = document.createElement("button");
        b.className = name;
        b.textContent = label;
        b.setAttribute("aria-label", label);
        const set = (on: boolean) => { b.classList.toggle("on", on); press(code, on); };
        b.addEventListener("pointerdown", (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); set(true); });
        for (const n of ["pointerup", "pointercancel", "lostpointercapture"] as const) b.addEventListener(n, () => set(false));
        pad.append(b);
        return b;
    };
    button("cut", "Cut", "Space");
    button("talk", "Talk", "KeyE");
    button("map", "Map", "KeyM");
    const extra = { hook: button("hook", "Hook", "KeyK"), guard: button("guard", "Shield", "KeyL"), fire: button("fire", "Fire", "KeyI") };
    pad.addEventListener("contextmenu", (e) => e.preventDefault());

    // Nothing here changes often, so a slow look is plenty.
    setInterval(() => {
        const now = able();
        for (const n of ["hook", "guard", "fire"] as const) extra[n].hidden = !now[n];
        pad.classList.toggle("talking", now.talking);
        pad.classList.toggle("asking", now.asking);
    }, 150);
}
