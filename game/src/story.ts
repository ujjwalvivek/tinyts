// What people say on the meadow island. Text and nothing else.

export const NEED = 8;
/** 0 just woke up, 1 looking for oil, 2 the lamps are lit. */
export type Stage = 0 | 1 | 2;
export type Who = "maren" | "finn" | "odile";
export const NAMES: Record<Who, string> = { maren: "Old Maren", finn: "Finn", odile: "Odile" };

export function talk(who: Who, stage: Stage, oil: number): string[] {
    if (who === "maren") {
        if (stage === 0) return [
            "You're up. Good. Someone put the lights out last night. The lighthouse, our lamps, all of it.",
            "Before you ask, I was asleep. Everyone was asleep. It's a very well rested town.",
            "The slimes got into the oil. You can see it glowing in their bellies. They look pleased about it.",
            `Bring me ${NEED} drops and I'll light the town again. Mind the big ones, they split.`,
        ];
        if (stage === 1 && oil < NEED) return [oil ? `${oil} so far. I need ${NEED}. Try further along the trail.` : `Still dark. I need ${NEED} drops, and the slimes past the houses have plenty.`];
        if (stage === 1) return [
            "That's enough. Stand back, this lamp spits.",
            "There. And look, the old gate has opened. It does that when someone is about to need it.",
            "The big light won't come back by itself. Whatever took it is down there.",
        ];
        return ["Get some rest first. The gate won't close on you."];
    }
    if (who === "finn") {
        if (stage === 2) return ["Lamps! I can see my own feet again. I'd pictured them bigger.", "The boat's ready when you are, but there's a reef out there and we'd need to be pulled over it."];
        return ["I'd take you out, but there's a reef past the point and no light to see it by.", "My father buried four chests on this island. Then he forgot where, which is just like him."];
    }
    if (stage === 2) return ["Light! I can count the till again.", "Ah. I preferred the dark."];
    return ["Every map in my shop went blank when the light did. I'm selling them as minimalist.", "You'll have to walk yours back in. Press M to look at it."];
}

export const sign = (way: string) => [`Old gate: up the path. Lighthouse: ${way}, follow the trail.`];
export const LIGHTHOUSE = ["The door is locked and the glass is cold. Knocking achieves nothing, twice.", "Someone has scratched the keeper's name off the plate."];
export const GATE_SHUT = ["Iron bars, and no keyhole."];
export const GATE_OPEN = ["Steps go down into the dark. This is as far as the story goes for now."];
export const WELL = ["Cold, clean water. You feel better."];
export const FOUND_HEART = ["A heart, wrapped in sailcloth. You can take one more hit."];
export const FOUND_INK = ["A bottle of ink. The chart fills in all around you."];
export const WAKE = ["You wake up by the well. Someone carried you back."];
