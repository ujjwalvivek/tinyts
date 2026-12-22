import { GlassScorpion } from "../actors/glass";
import type { Sprite } from "../art/sheet";
import { temple } from "../songs";
import { TEMPLE } from "../story/desert";
import type { Room } from "../world/dungeon";
import { Under } from "./under";

/** Under the desert: rooms full of light, a shield to bend it with, and something made of glass. */
export class Temple extends Under {
    protected readonly words = TEMPLE;
    protected makeBoss(arena: Room) { return new GlassScorpion(this.art.desert.boss, arena); }
    protected tune() { return temple(); }
    protected treasure(): [Sprite, boolean] { return [this.art.desert.shield.down, !!this.run.mirror]; }
}
