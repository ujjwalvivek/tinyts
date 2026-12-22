# Who Put the Lights Out?

A top-down adventure made with TinyTS. The lighthouse has gone out, every map has gone blank, and nobody is owning up. You ink your map back in by walking.

<img src="../media/game/play.webp" alt="Walking and fighting on the meadow island while the map fills in" width="100%">

The town, its people and the story are made by hand. The island around them comes from a seed, so every new game is a different place. Add `?sea=101` to the address to play a certain one.

The game loads no image, font or sound files. The hero, the houses, the ground, the lettering, the sounds and the music are all made in code, and the whole game with the engine is about 135 KB zipped.

## Run it

From the root of the repo:

```bash
npm install && npm run build   # the game uses the engine from dist/
cd game && npm install && cd ..
npm run game:dev               # http://localhost:3000/game/
```

| Do this | Keys | Gamepad |
| --- | --- | --- |
| Walk | Arrows or WASD | Stick or D-pad |
| Swing the sword | Space or J | X |
| Throw the hook, once you have it | K or X | B |
| Hold up the shield, once you have it | L, C or Shift | LB or RB |
| Breathe fire from the lantern, once you have it | I or V | LT or RT |
| Talk, open, drink | E or Enter | A |
| Unfold the map | M or Tab | Y |

On a touch screen a stick and buttons show up, a button for each thing once you have it. Hold the phone sideways for the bigger picture. The game saves by itself.

## What's there

There are four islands, and it takes a while to get round them all.

**The meadow.** Find the oil that the slimes drank, light the town's lamps, and look for the lighthouse and Finn's father's four chests. Then go down through the old gate, into the Keeper's cellar.

The rooms of the cellar are drawn by hand, and the seed decides which ones you get, how they join up and where the keys are. Somewhere down there is an anchor on a rope. It swings you across water, pulls crates and keys to you, and takes the saucepans off the crabs. You'll want it for Old Bramble.

<img src="../media/game/dungeon.webp" alt="Swinging across the water, then fighting Old Bramble" width="100%">

**The desert.** With the first lighthouse lit, Finn takes you to sea, over the reef, to a town called Parch. Its light runs on noon, passed from mirror to mirror across the dunes, and somebody has turned the mirrors. Things swim under the sand, and some of the chests aren't there. In the temple you turn statues to steer the light, then find a shield that bends it, which is also how you deal with a scorpion made of glass.

<img src="../media/game/temple.webp" alt="Bending light with the shield, then fighting the glass scorpion" width="100%">

**The snow.** The desert's light burns off the fog in the north, and there's a town in it called Hush, where everyone whispers because of the avalanches. You carry a burning stick from fire to fire before it goes out, over ponds you can't stop on, past snowmen that only move while your back is turned. Underneath it's dark. You find a lantern that breathes fire, and use it to light torches, melt doors and have a disagreement with a very large bell.

<img src="../media/game/halls.webp" alt="Lighting torches in the dark, then melting the Frozen Bell" width="100%">

**The Drowned Isle.** The last town is called Ebb, and half of it is only there half the time. The tide comes in and goes out while you play, and the sand it leaves behind is the way to the three bells. The paper in the corner says which way it's going. Below are the Keeper's waterworks, where you turn the wheels and the water goes up and down on your say, and everything you've picked up so far has a job to do. At the bottom is whoever put the lights out. What you do about that is up to you, and there are three ways it can end.

<img src="../media/game/works.webp" alt="Swinging across the waterworks, then meeting Old Low in the dark" width="100%">

| | |
| --- | --- |
| ![The title screen](../media/game/title.webp) | ![Old Maren talks as the gate opens](../media/game/talk.webp) |
| ![The town with its lamps lit](../media/game/town.webp) | ![The hero cuts a slime](../media/game/fight.webp) |
| ![The harbour and the old gate](../media/game/harbour.webp) | ![Swinging from post to post over the water](../media/game/swing.webp) |
| ![A crab loses its saucepan to the hook](../media/game/crabs.webp) | ![Pulling a crate onto a plate with the hook](../media/game/crate.webp) |
| ![Slimes in a locked room of the cellar](../media/game/cellar.webp) | ![The cellar, inked in room by room](../media/game/cellar-map.webp) |
| ![Old Bramble slams down three roots](../media/game/bramble.webp) | ![The lighthouse, lit again](../media/game/lit.webp) |
| ![The sea on the map, with the reef in the way](../media/game/sea-map.webp) | ![Hooking a mast to get the boat over the reef](../media/game/reef.webp) |
| ![The town of Parch, with its light collected on the square](../media/game/parch.webp) | ![Turning a mirror so the light goes on](../media/game/mirror.webp) |
| ![A room of statues, and a sun that wants the light](../media/game/statues.webp) | ![Sending the glass scorpion's light back at it](../media/game/scorpion.webp) |
| ![Hush, with the big fire on the square](../media/game/hush.webp) | ![Skating over a pond with a burning stick, snowmen behind](../media/game/pond.webp) |
| ![Lighting torches with the lantern](../media/game/torches.webp) | ![An ice room: once you slide, only a rock stops you](../media/game/slide.webp) |
| ![The Frozen Bell tolls, and the shield holds](../media/game/bell.webp) | ![The snow island on the map](../media/game/snow-map.webp) |
| ![Ebb, with its boat and its heron](../media/game/ebb.webp) | ![The tide coming in over the sand](../media/game/tide.webp) |
| ![Crossing a raft that only reaches when the water's up](../media/game/raft.webp) | ![Old Low, and the wave it sent](../media/game/low.webp) |
| ![Melting a way through the sea ice](../media/game/thaw.webp) | ![The Drowned Isle on the map](../media/game/ebb-map.webp) |
| ![The lighthouse at the end of the trail](../media/game/lighthouse.webp) | ![The island on the map screen](../media/game/map.webp) |

## Find your way around the code

| Where | What |
| --- | --- |
| `src/story/` | Everything people say, a file for each island |
| `src/songs.ts` | The songs written for this game |
| `src/world/town.ts` | The handmade towns, as lists of places |
| `src/world/land.ts` | The seeded islands: shore, hills, trail, trees, chests, slimes |
| `src/world/rooms.ts` | The handmade dungeon rooms, drawn with letters |
| `src/world/dungeon.ts` | A recipe for each dungeon, how rooms are joined with keys and locks, and a check that it can be finished |
| `src/world/light.ts` | Beams of light, statues and the shield |
| `src/world/dark.ts` | Darkness, with a hole in it for each light |
| `src/world/sea.ts` | The sea between the islands |
| `src/world/tide.ts` | The tide on the last island, and the line of foam it draws |
| `src/touch.ts` | The stick and buttons for touch screens |
| `src/world/ground.ts`, `cellar.ts` | Paint the island and the cellar, one square at a time |
| `src/world/explore.ts` | What you've inked in so far |
| `src/art/` | The pen, the people, the slimes, the props and the lettering |
| `src/actors/` | The hero, the hook, the slimes, everything that bites, and the bosses |
| `src/scenes/` | The title screen, `island.ts`, `under.ts` for dungeons, `sea.ts` and `ending.ts`. The rest are the islands and dungeons themselves, and `stage.ts` is what they all share |
| `src/save.ts` | Saving, in the browser's local storage |

`npm run check` in this folder makes 50 of each island and checks that you can walk to everything on each one, sails from one to the next, then makes 500 of each dungeon and checks that each can be finished, whatever order you use the keys in. Give `checks/worlds.ts` or `checks/dungeons.ts` a number to try more.
