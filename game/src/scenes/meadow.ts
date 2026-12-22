import { music } from "@ujjwalvivek/tinyts/core";
import { Slime } from "../actors/slimes";
import * as words from "../story/meadow";
import type { Told } from "../story/common";
import { Island } from "./island";

/** The first island: slimes have drunk the lamp oil, and the town wants it back. */
export class Meadow extends Island {
    protected readonly words = words;
    protected talk(who: string, told: Told) { return words.talk(who as words.Who, told); }
    protected populate() { this.foes = this.land.slimes.map((s) => new Slime(this.art.slime, s.x, s.y, s.big)); }
    protected tune() { return music.adventure({ volume: 0.22, bpm: 88 }); }
    protected heard(who: string) {
        if (who === "finn" && this.stage === 4) this.sail();
        if (who !== "maren") return;
        if (this.stage === 0) this.stage = 1;
        else if (this.stage === 1 && this.oil >= words.NEED) { this.oil -= words.NEED; this.light(); }
    }
    protected panel() { if (this.stage) super.panel(this.stage === 1 ? words.NEED : 0); }
}
