import { music } from "@ujjwalvivek/tinyts/core";
import { Bramble } from "../actors/bramble";
import type { Sprite } from "../art/sheet";
import { CELLAR } from "../story/meadow";
import type { Room } from "../world/dungeon";
import { Under } from "./under";

/** Under the meadow: crabs in saucepans, an anchor on a rope, and Old Bramble. */
export class Cellar extends Under {
    protected readonly words = CELLAR;
    protected makeBoss(arena: Room) { return new Bramble(this.art.cellar, arena); }
    protected tune() { return music.dungeon({ volume: 0.24 }); }
    protected treasure(): [Sprite, boolean] { return [this.art.cellar.anchor, !!this.run.hook]; }
}
