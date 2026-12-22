import type { End } from "../save";
import { HEART, KEY, type DungeonWords, type Told } from "./common";

// What people say in Ebb, on the last island. Mostly it's one person, and a heron.

export type Who = "kay" | "heron" | "finn";
export const NAMES: Record<Who, string> = { kay: "Kay", heron: "Heron", finn: "Finn" };

export function talk(who: Who, { stage, turned }: Told, end?: End, bottles = 0): string[] {
    if (who === "kay") {
        if (stage === 0) return [
            "Oh, no. You came. I left notes. I left so many notes.",
            "Fine. Yes. It was me. Hello. I put the lights out.",
            "The sea comes up to look at them, you see. Something under it does, and it brings the sea along. I've moved this chair eleven times. There used to be a downstairs.",
            "If you want to argue, argue with it. It lives under the Works, behind that hatch. Ring the three old bells out on the flats and the hatch lets go. Mind the tide. It comes in fast, and it isn't sorry.",
        ];
        if (stage === 1) return [turned ? `${turned === 1 ? "One bell" : "Two bells"}. I heard. It heard. ${turned === 1 ? "Two" : "One"} to go.` : "The bells are out on the mud, so go when the tide's out. One's fallen over, one's got weed on, and one's got neighbours."];
        if (stage === 2) return ["It's open. There are wheels down there that let the water in and out. I'd tell you which way to turn them, but I've never been sure.", "It isn't wicked. It's been looking up at us for four hundred years, and nobody has ever once looked back."];
        if (stage === 3) return ["So you've met. Then you know.", "Light the last lamp and it'll keep on coming up. Leave it dark and it goes home, and so do the ships, the hard way. I picked. I'm not saying I picked right.", bottles >= 4 ? "You read all four bottles? Then you know there's a third thing to try. I never dared." : "There's a third way. I wrote it down, cut it into four, and posted it. In bottles. I was very tired."];
        if (end === "dark") return ["Quiet, isn't it? I thought I'd like it more.", "You can still change your mind. That's the trouble with a lamp."];
        if (end === "wink") return ["It blinked back! Did you see? Three short, one long. I've got a pad. I'm writing it all down.", "It's asking what a downstairs is."];
        return ["There it goes, round and round. And there's the tide, at the bottom step, right on time.", "I'll get some taller legs for the chair."];
    }
    if (who === "heron") {
        if (end === "wink") return ["The heron puts its other foot down. This is the most anybody has ever seen it do."];
        return [["The heron is standing on one leg. It gives the impression that the other one is a secret."], ["The heron looks at the water. The water looks away first."], ["The heron has eaten something and is not going to say what."]][stage % 3];
    }
    if (stage === 4) return ["Well, that's all four. I should say something, but I've got something in my eye. It's the sea. It's always the sea.", "Where to?"];
    if (stage === 3) return ["Nobody warned me it would be a nice monster. I had a whole speech."];
    return ["So that's the Keeper. I thought they'd be taller. And drier.", "I'll stay by the boat. When the tide's in, everything here is by the boat."];
}

/** What's wrong with each bell. */
export const STUCK = [
    ["The bell has fallen on its side in the mud. It's far too heavy to lift, but there's a good big ring on top. You could get a hook through that."],
    ["You can hardly see the bell for weed. It's dried hard, like old rope. It'd burn, though."],
    ["Barnacles all over it. The big ones round about are spitting, and they shut tight when you swing at them. They don't seem to like getting it back."],
];
export const FREED = [
    ["Up it comes, with a noise like a boot. It hangs there, dripping, and waits."],
    ["The weed goes up in one go. Underneath, the bell's not even warm."],
    ["The last of them lets go, and the rest fall off out of politeness."],
];
export const RUNG = [
    ["It rings low and long. Out past the flats, something very big stops moving to listen."],
    ["The second bell. The first one hums along. The mud is shaking, a little, in time."],
];
export const HUMMING = ["It's still humming. You can feel it in your teeth."];
export const GATE_OPENS = ["The third bell. All three ring together, and from under the town there's a long, slow knock, like somebody at the door who has been waiting to be asked."];
export const SWEPT = ["The tide got you. It puts you down on the last dry thing you stood on, which is more than most tides would do."];
export const TURNING = "The tide's coming in!";
export const LIGHTHOUSE = ["The last lighthouse. It's locked, and it's leaning, and somebody has been sweeping the step anyway."];
export const GATE_SHUT = ["A round iron hatch with a wheel on it. The wheel won't turn. There's a brass plate: RING FIRST."];
export const LIGHT_IT = ["The fourth key turns. All the way up the stairs there are chalk marks for the tide, and the last ones are as high as your chin.", "The lamp's full, and the matches are dry. Down in the dark water something's looking up at you. It's waiting to see what you do."];
export const AGAIN = ["You climb back up to the lamp. It's still your turn."];
export const CHOICES: Record<End, string> = { lit: "Light it", dark: "Leave it dark", wink: "Blink at it" };
export const THE_END = [""];

export const WORKS: DungeonWords = {
    name: ["The Water", "Works"],
    notes: [
        ["THE WORKS. Everything in here lets water in or lets water out. If it does neither, it's lunch. K."],
        ["The red wheels work the sluice, all at once, all over. In, out. What was a floor is a pond. What was a pond has a raft on it. K."],
        ["There's another wheel in here. I can hear it squeak. I haven't got a light with me, which is what I get for having principles. K."],
        ["It's called Low. Old Low. I looked it up, and then I realised I'd written the book. It only wants to see. K."],
    ],
    prize: {
        key: KEY,
        heart: HEART,
        bosskey: ["A key with a round glass handle. When you hold it up, something a long way down moves to get a better view."],
    },
    locked: ["Locked. A drip of water comes out of the keyhole and goes back in."],
    bossLocked: ["A round door, with a window in it. There's an eye in the window. It fills the window."],
    keeper: [
        "It puts its chin on the edge of the pool. It isn't angry. It's looking at your lantern the way you'd look at a fire when you'd been out in the rain for four hundred years.",
        "It nudges something towards you with its nose. The last key. It's been polished.",
        "There's a page under it, but it isn't in the Keeper's writing. It's one enormous thumbprint, or finprint, and next to it a very careful drawing of a lighthouse.",
    ],
    door: ["You wake up outside its door, damp all over. Something has put a blanket of weed on you. It smells, but it's a kind thought."],
};

/** Read out over the chart, once you've chosen. */
export const ENDINGS: Record<End, string[]> = {
    lit: [
        "You light it. All four go round, and the sea is full of roads again.",
        "And every night the tide comes in a little further to see. Harbour town has put its houses on legs. Parch has a beach. They've both decided it was their own idea.",
        "On the last step of the last lighthouse there are two chairs now. Somebody has to keep an eye on it. It keeps an eye on you.",
    ],
    dark: [
        "You leave it dark. One after another, the other three go out.",
        "The water goes down and stays down. In Ebb they've found the downstairs. The kettle was still on the hook.",
        "The ships go slowly now, with people at the front, listening. Some nights, a long way out, there's one small light under the water, going round. It's trying to help.",
    ],
    wink: [
        "You cover the lamp with your hat. You take the hat away. You do it again.",
        "For a while there's nothing. Then, far down in the black water, a light goes on, and off. And on.",
        "It didn't want the lights. It wanted somebody to talk to. By morning the tide has gone out further than anyone remembers, and four lighthouses are saying hello in four different accents.",
        "The hat's ruined. You can have the job, if you want it.",
    ],
};
export const CREDITS = [
    ["Who Put the Lights Out?", "It was Kay. But you can see why."],
    ["No image files, no sound files.", "Ink, paper, sea and songs, all made in code."],
    ["Made with tinyts by Ujjwal Vivek", "Thank you for playing. Mind the step."],
];
