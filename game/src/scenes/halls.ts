import { FrozenBell } from "../actors/bell";
import type { Sprite } from "../art/sheet";
import { halls } from "../songs";
import { HALLS } from "../story/snow";
import type { Room } from "../world/dungeon";
import { Under } from "./under";

/** Under the snow: ice that won't let you stop, rooms with the light gone, and a bell with a grudge. */
export class Halls extends Under {
    protected readonly words = HALLS;
    protected makeBoss(arena: Room) { return new FrozenBell(this.art.snow, arena); }
    protected tune() { return halls(); }
    protected treasure(): [Sprite, boolean] { return [this.art.snow.lantern, !!this.run.lantern]; }
}
