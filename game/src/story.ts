// What people say on the meadow island. Text and nothing else.

export const NEED = 8;
/** 0 just woke up, 1 looking for oil, 2 the lamps are lit, 3 has the Keeper's key, 4 the lighthouse is lit. */
export type Stage = 0 | 1 | 2 | 3 | 4;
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
        if (stage === 2) return ["The cellar's under the old gate. The Keeper grew things down there. I told them not to name any."];
        if (stage === 3) return ["That's the Keeper's own key. So it was the Keeper who locked up.", "Go on up to the lighthouse. I'll be here, being well rested."];
        return ["Look at that. You can see all the dust in the whole town.", "But why would a Keeper put out their own light? Finn has a boat, if you want to go and ask."];
    }
    if (who === "finn") {
        if (stage >= 3) return [stage === 4 ? "Light on the water! I can see the reef now. It's a lot closer than I thought." : "Is that a hook on a rope? You could tow a boat with that. I'm only saying.", "Give me a while to patch her up, and we'll go."];
        if (stage === 2) return ["Lamps! I can see my own feet again. I'd pictured them bigger.", "The boat's ready when you are, but there's a reef out there and we'd need to be pulled over it."];
        return ["I'd take you out, but there's a reef past the point and no light to see it by.", "My father buried four chests on this island. Then he forgot where, which is just like him."];
    }
    if (stage === 4) return ["The big light is back! I've marked the maps down. They have things on them again."];
    if (stage === 3) return ["You smell of cellar. Is that a saucepan lid?"];
    if (stage === 2) return ["Light! I can count the till again.", "Ah. I preferred the dark."];
    return ["Every map in my shop went blank when the light did. I'm selling them as minimalist.", "You'll have to walk yours back in. Press M to look at it."];
}

export const sign = (way: string) => [`Old gate: up the path. Lighthouse: ${way}, follow the trail.`];
export const LIGHTHOUSE = ["The door is locked and the glass is cold. Knocking achieves nothing, twice.", "Someone has scratched the keeper's name off the plate."];
export const GATE_SHUT = ["Iron bars, and no keyhole."];
export const WELL = ["Cold, clean water. You feel better."];
export const FOUND_HEART = ["A heart, wrapped in sailcloth. You can take one more hit."];
export const FOUND_INK = ["A bottle of ink. The chart fills in all around you."];
export const WAKE = {
    well: ["You wake up by the well. Someone carried you back."],
    stairs: ["You wake up at the foot of the stairs, with a pan under your head."],
    door: ["You wake up outside its door. It has gone back to sleep."],
};

// ── The cellar ────────────────────────────────────────────────────────────

export const LIGHT_IT = ["The Keeper's key turns. It's a long way up, and somebody has left the lamp clean and full.", "You light it."];
export const LIT = ["It goes round. You could watch it all night, and that is the job."];
export const THE_END = ["Far out, past the reef, a second light should have answered. It doesn't.", "That's the end of the meadow island. The desert comes next."];
export const HOOK = ["An anchor on a rope. It's small for a ship and large for a pocket.", "Press K to throw it. It grips posts, and it pulls most things that aren't nailed down."];
export const KEY = ["A small key. It smells of oil."];
export const BOSSKEY = ["A key with thorns on it. Whatever it opens doesn't want to be opened."];
export const HEART = ["A heart in a jar, pickled. It still counts."];
export const LOCKED = ["Locked. The keyhole is small and smug."];
export const BOSS_LOCKED = ["Something has grown over this door. The keyhole has thorns."];
export const NOTES = [
    ["CELLAR. Staff only. That's me. K."],
    ["Moved the anchor down here so nobody trips on it. Tripped on it. K."],
    ["The crabs have been in the kitchen again. I've stopped asking for the pans back. K."],
    ["I water Bramble with lamp oil, a drop a day. It has got very big and it watches the door. Good.", "Its roots come right out if you pull them, so nobody pull them. K."],
];
export const KEEPER = [
    "Under the roots there's a key, and a page in the same hand as the notes.",
    "\"The light was calling the tide in. Every night, a little higher. So I put them out. All of them. Please don't be helpful. K.\"",
];
