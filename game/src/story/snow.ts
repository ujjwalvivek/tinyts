import { HEART, KEY, type DungeonWords, type Told } from "./common";

// What people say in Hush, on the snow island. Mostly quietly.

export type Who = "nell" | "pike" | "bo" | "pim" | "finn";
export const NAMES: Record<Who, string> = { nell: "Nell", pike: "Professor Pike", bo: "Bo", pim: "Pim", finn: "Finn" };
/** What Nell wants for a mug of the good stuff. */
export const PRICE = 14;

export function talk(who: Who, { stage, lantern, turned }: Told): string[] {
    if (who === "nell") {
        if (stage === 0) return [
            "Shh! Welcome to Hush. We whisper. One good shout and the whole hill comes down for a visit.",
            "Our bell used to say when the lighthouse was lit. Then somebody froze it solid. Very quiet work. I'd have admired it, if it weren't for the cold.",
            "There are four old braziers out in the snow. Light all four and the ice on the bell house goes. Take a stick to the big fire here on the square.",
            "It won't burn long, mind. Each brazier will light it again for you. And if anything knocks you over, you're coming back for a new one.",
        ];
        if (stage === 1) return [turned ? `That's ${["", "one", "two", "three"][turned]} lit. I can see ${turned === 1 ? "it" : "them"} from the kitchen. Lovely. Quiet, though.` : "Take a light from the big fire, then run. Not loudly."];
        if (stage === 2 && !lantern) return ["The bell house is open. It's dark down there. There's a lantern somewhere at the bottom, which I've always thought was the wrong end."];
        if (stage < 4) return ["You found the lantern! Mind the curtains. Mind the thatch. Actually, just mind."];
        return ["Listen to that bell. We're allowed to talk now. Nobody can think of anything to say."];
    }
    if (who === "pike") {
        if (stage === 4) return ["Remarkable. The sea's gone up a hand's width since you lit it. I've measured twice, and the second time my ruler floated away.", "It isn't the moon. It's something under the last island, and it comes up to look at the lights."];
        if (stage < 2) return ["WHAT? Oh. Forgive me, it's the ear muffs. I study silence. It's going very well.", "The snowmen only move when nobody's looking. I've written nine papers on it. All of them have a bite taken out."];
        return ["Your Keeper was here in the spring, measuring the tide against the light. Same mark, four nights running. They went very pale and asked me for a pencil."];
    }
    if (who === "bo") {
        if (stage === 4) return ["I'm going to be a lighthouse when I grow up."];
        return [["I made all the snowmen. I didn't make them do THAT."], ["If you hook their noses off they can't find you. I tried it with my scarf. It was my best scarf."], ["On the ice you can't stop. That's not a warning, that's the good bit."]][stage % 3];
    }
    if (who === "pim") {
        if (stage === 4) return ["The penguin straightens its tie. It salutes. You find that you've saluted back."];
        return [["The penguin looks you up and down, writes nothing on a clipboard it does not have, and lets you through."], ["The penguin has concerns about your boat."], ["The penguin nods slowly. It has seen your paperwork."]][stage % 3];
    }
    if (stage === 4) return ["See that glow out west, on the pack ice? No? Nor me. That's because it's as thick as a house.", "You'd want a fire on the front of the boat to get through that. And someone braver than me on the back of it."];
    return ["I'm staying aboard. The penguin's got my name on a list and I don't know what the list is for.", "Say the word and we'll be off."];
}

export const TAKE_LIGHT = ["You hold a stick in the fire until it catches. Run!"];
export const HEARTH = ["The big fire. It's been going since before the town. The town was built around it by people who didn't want to move."];
export const NO_LIGHT = ["A stone brazier, cold, with dry sticks in it. It only wants a light."];
export const LIT_ONE = ["It's burning nicely. Somebody will be glad of that."];
export const WENT_OUT = ["Your stick has burned out. The big fire on the square will do you another."];
export const DROPPED = ["Pssst. Your stick went out in the snow."];
export const GATE_OPENS = ["The fourth fire catches. Back by the town there's a long crack, then a splash, then an enormous amount of shushing."];
export const LUMP = ["A chest, frozen solid. You can see it's a good one, too. You'd need to carry a fire about with you."];
export const THAWED = [
    ["The ice runs off it. Inside: lamp oil, kept nicely chilled."],
    ["More oil, and a note: \"Do not freeze.\""],
    ["Oil again. Somebody was planning a long winter."],
];
export const THAWED_ALL = ["The last one's a heart, wrapped in somebody's mitten. You can take one more hit."];
export const LIGHTHOUSE = ["The door's frozen shut, and there's a scarf round the handle. It looks like it was meant kindly."];
export const GATE_SHUT = ["The bell house. The door is one solid block of ice, and there's a fish in it looking just as surprised as you are.", "A lot of heat would do it. More than you've got on you."];
export const LIGHT_IT = ["The third key's so cold it sticks to your glove. Up the stairs the lamp's full, trimmed and ready. All it ever needed was a light.", "You've brought one."];
export const THE_END = ["The light goes out over the ice, a long way, to the west. For a moment there's a shape under it. An island. Or the top of one.", "The bell rings once, on its own. Then the tide comes in, and it keeps on coming for longer than it should."];
export const COCOA_POOR = [`I do a cocoa that puts years on you. ${PRICE} drops of oil. It's for the stove.`];
export const COCOA = ["You drink it. Your toes come back. So does something else you'd forgotten about. You can take one more hit."];

export const HALLS: DungeonWords = {
    name: ["The Ringing", "Halls"],
    notes: [
        ["BELL HOUSE. No running. No shouting. No sliding, unless you're any good. K."],
        ["If you can't stop, plan ahead. If you can't plan ahead, enjoy it. K."],
        ["Leaving my lantern here. Where I'm going next I don't want a light. That's rather the point. K."],
        ["It froze over so it wouldn't have to ring. I know how it feels. It hates a fire. It hates four a great deal more. K."],
    ],
    prize: {
        key: KEY,
        heart: HEART,
        lantern: ["A lantern with a live ember in it. It's warm, and it seems pleased to see you.", "Press I to breathe out a tongue of flame. It lights things, melts things, and settles most arguments with snowmen."],
        bosskey: ["A key shaped like a small bell. It doesn't ring. It thinks about it."],
    },
    locked: ["Locked, and frozen. Mostly locked."],
    bossLocked: ["A bronze door. Behind it something very large is humming one note, and hoping nobody's noticed."],
    keeper: [
        "Under the bell there's a third key, and a page with the edges burnt.",
        "\"I've seen it now. It's old, and it's lonely, and it thinks the lights are talking to it. Every time we shine it comes up a bit further, and brings the sea along. So I've stopped talking. Please don't start again. K.\"",
    ],
    door: ["You wake up outside its door with your ears still ringing. It's having a rest too."],
};
