import { actionPressed, gamepadStick } from "@ujjwalvivek/tinyts/core";

let held = false;
/** One step through a list, from arrows, the pad or a flick of a stick: -1, 0 or 1. Call it every update that has a list up. */
export function step(): number {
    const s = gamepadStick(0), v = Math.abs(s.x) > Math.abs(s.y) ? s.x : s.y, flick = !held && Math.abs(v) > 0.6;
    held = Math.abs(v) > (held ? 0.35 : 0.6);
    return Math.sign(Number(actionPressed("right") || actionPressed("down")) - Number(actionPressed("left") || actionPressed("up")) + (flick ? Math.sign(v) : 0));
}
