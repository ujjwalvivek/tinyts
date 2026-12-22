# Who Put the Lights Out?

A top-down adventure made with TinyTS. The lighthouse has gone out, every map has gone blank, and nobody is owning up. You ink your map back in by walking.

![Walking and fighting on the meadow island while the map fills in](../media/game/play.webp)

The town, its people and the story are made by hand. The island around them comes from a seed, so every new game is a different place. Add `?sea=101` to the address to play a certain one.

The game loads no image, font or sound files. The hero, the houses, the ground, the lettering, the sounds and the music are all made in code, and the whole game with the engine is about 75 KB zipped.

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
| Talk, open, drink | E or Enter | A |
| Unfold the map | M or Tab | Y |

Touch screens get on-screen buttons. The game saves by itself.

## What's there

This is the first of four islands. Find the oil that the slimes drank, light the town's lamps, and look for the lighthouse and Finn's father's four chests. Then go down through the old gate, into the Keeper's cellar.

The rooms of the cellar are drawn by hand, and the seed decides which ones you get, how they join up and where the keys are. Somewhere down there is an anchor on a rope. It swings you across water, pulls crates and keys to you, and takes the saucepans off the crabs. You'll want it for Old Bramble.

![Swinging across the water, then fighting Old Bramble](../media/game/dungeon.webp)

| | |
| --- | --- |
| ![The title screen](../media/game/title.webp) | ![Old Maren talks as the gate opens](../media/game/talk.webp) |
| ![The hero cuts a slime](../media/game/fight.webp) | ![The harbour and the old gate](../media/game/harbour.webp) |
| ![Swinging from post to post over the water](../media/game/swing.webp) | ![A crab loses its saucepan to the hook](../media/game/crabs.webp) |
| ![Old Bramble slams down three roots](../media/game/bramble.webp) | ![The lighthouse, lit again](../media/game/lit.webp) |
| ![The lighthouse at the end of the trail](../media/game/lighthouse.webp) | ![The island on the map screen](../media/game/map.webp) |

## Find your way around the code

| Where | What |
| --- | --- |
| `src/story.ts` | Everything people say |
| `src/world/town.ts` | The handmade town, as a list of places |
| `src/world/land.ts` | The seeded island: shore, hills, trail, trees, chests, slimes |
| `src/world/rooms.ts` | The handmade cellar rooms, drawn with letters |
| `src/world/dungeon.ts` | Joins rooms into a cellar with keys and locks, and checks that it can be finished |
| `src/world/ground.ts`, `cellar.ts` | Paint the island and the cellar, one square at a time |
| `src/world/explore.ts` | What you've inked in so far |
| `src/art/` | The pen, the people, the slimes, the props and the lettering |
| `src/actors/` | The hero, the hook, the slimes, the cellar's creatures and Old Bramble |
| `src/scenes/` | The title screen, the island and the cellar. `stage.ts` holds what the last two share |
| `src/save.ts` | Saving, in the browser's local storage |

`npm run check` in this folder makes 200 islands and checks that you can walk to everything on each one, then makes 2000 cellars and checks that each can be finished, whatever order you use the keys in.
