import { HEART, KEY, type DungeonWords, type Told } from "./common";

// What people say in Parch, on the desert island.

export type Who = "ossie" | "tamsin" | "gerald" | "finn";
export const NAMES: Record<Who, string> = { ossie: "Mayor Ossie", tamsin: "Tamsin", gerald: "Gerald", finn: "Finn" };
/** What Tamsin wants for a glass heart. */
export const PRICE = 12;

export function talk(who: Who, { stage, mirror, turned }: Told): string[] {
    if (who === "ossie") {
        if (stage === 0) return [
            "A visitor! Welcome to Parch. I'm the mayor. There was a vote, and I was the only one who'd brought a hat.",
            "Our lighthouse went out too. It never had oil, you see. It ran on noon. We saved some up every day.",
            "The noon comes in through the great glass on the square and goes from mirror to mirror to the old temple. Or it did.",
            "Three mirrors out in the dunes have been turned the wrong way. On purpose, with a spanner. Face each one at the next and the temple will open.",
        ];
        if (stage === 1) return [turned ? `The light's past ${turned === 1 ? "the first mirror" : "two mirrors"} now. Follow it out and turn the next one.` : "Follow the light out from the square until it stops. Whatever it's pointing at, or not pointing at, that's your mirror."];
        if (stage === 2) return ["The temple's open. Nobody has been in for years. We have a sign up about it, but the sign's inside."];
        if (stage === 3) return ["You broke the scorpion? That was four hundred years old. Oh, it was trying to cook you. Well, then."];
        return ["Look at it go! Straight out over the water, right into that fog bank up north.", "There's an island in there somewhere. They send us ice. We send them sand. I don't think either of us ordered it."];
    }
    if (who === "tamsin") {
        if (stage < 2) return ["Mind your feet. I blow glass, and business has been terrible since the sun got loose.", "Things swim under the sand out there. When the ground moves, stand still, let it bite air, then hit it. Or fish it out, if you've got a hook."];
        if (stage === 2 && !mirror) return ["There's a mirror shield in that temple. My gran made it. If you find it, hold it up at anything bright."];
        if (stage < 4) return ["That's gran's shield! Hold it up with L. Light goes wherever you're facing, so do try not to face me."];
        return ["Every window in town has a rainbow in it now. It's giving everyone a headache. I'm thrilled."];
    }
    if (who === "gerald") {
        if (stage === 4) return ["The camel looks at the light. Then it looks at you. It is not going to say well done."];
        return [["The camel looks at you as if you owe it money."], ["The camel has thought about it, and no."], ["The camel chews. It has been chewing the same thing since you arrived."], ["The camel knows who put the lights out. The camel is a camel."]][stage % 4];
    }
    if (stage === 4) return ["That beam goes right through the fog. I wouldn't mind going through after it, once I've mended the bit we hit the reef with.", "We can go back to Harbour town any time."];
    return ["I'll stay with the boat. Someone has to. It's the only one with any shade.", "Say the word and I'll run us back to Harbour town."];
}

export const STONE_WRONG = ["You put your shoulder to it. The mirror grinds round and stops."];
export const STONE_DARK = ["A mirror taller than you, on a stone that turns. There's no light on it yet, so there's nothing to aim."];
export const STONE_DONE = ["It's facing the right way, and it's hot. Best leave it."];
export const GATE_OPENS = ["The last mirror throws the light right across the island. Something big slides open by the town."];
export const MIRAGE = [
    ["It was a mirage. It looked very sure of itself."],
    ["Another mirage. The sand here is having a lovely time."],
    ["No chest. Just warm air, and a feeling of being laughed at."],
    ["You knew it was a mirage. You went anyway. That's the spirit."],
];
export const LIGHTHOUSE = ["The door is locked. There's a drift of sand halfway up it, and a doormat on top of the drift.", "Whoever swept the step has stopped."];
export const GATE_SHUT = ["A stone door with a sun cut into it. The sun has a hole in the middle, about as wide as a sunbeam."];
export const LIGHT_IT = ["The second key turns. At the top there's no lamp at all, only a great glass bowl of leftover noon with a cloth over it.", "You take the cloth off."];
export const THE_END = ["The light goes north, over the water, and straight into a wall of fog. The fog thinks about it, and opens.", "Something in there is ringing, very slowly. A bell, maybe. That's as far as the chart goes for now."];

export const TEMPLE: DungeonWords = {
    name: ["Temple of", "leftover noon"],
    notes: [
        ["TEMPLE. Please wipe your feet. It's sand, I know it's all sand, please just try. K."],
        ["The statues turn if you ask them nicely with your shoulder. The light goes where they point. That's the whole religion. K."],
        ["Borrowed the big shield to shave in. Set fire to a towel. K."],
        ["The scorpion's glass, so light goes in and heats it up. It hates its own medicine. I only polish the back half. K."],
    ],
    prize: {
        key: KEY,
        heart: HEART,
        mirror: ["A shield, polished until you can see yourself in it. You look tired.", "Hold L to raise it. It stops what's in front of you, and light bounces off it the way you're facing."],
        bosskey: ["A key with a sting in its tail. Somebody thought that was funny."],
    },
    locked: ["Locked. There's sand in the keyhole, which is the least of its problems."],
    bossLocked: ["A door of thick glass. Something on the other side has just turned to look."],
    keeper: [
        "In the broken glass there's another key, and another page.",
        "\"It isn't only our light. The sea comes up for all of them. I've done two, and the water dropped a foot. If you've lit one again, I'm not angry. I'm wet. K.\"",
    ],
    door: ["You wake up outside its door, slightly toasted. It has cooled down again."],
};
export const GLASS = ["The great glass. It collects noon and lets it out slowly. Do not lick, says a small sign. Somebody has."];
export const POOR = [`I'm making a glass heart, if you're after one. ${PRICE} drops of oil. It's for the furnace, not for me.`];
export const GLASS_HEART = ["There. A glass heart. It'll take one more hit, and please don't drop it."];
