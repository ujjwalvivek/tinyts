import { OldLow } from "../actors/low";
import type { Sprite } from "../art/sheet";
import { works } from "../songs";
import { WORKS } from "../story/drowned";
import type { Room } from "../world/dungeon";
import { Under } from "./under";

/** Under the last island: wheels that move the water, everything you've learned, and somebody lonely. */
export class Works extends Under {
    protected readonly words = WORKS;
    protected makeBoss(arena: Room) { return new OldLow(this.art.drowned, this.art.snow, arena); }
    protected tune() { return works(); }
    protected treasure(): [Sprite, boolean] { return [this.art.drowned.icon, !this.deep.low]; }
}
