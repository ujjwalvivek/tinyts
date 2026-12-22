# Who Put the Lights Out?

A top-down adventure made with TinyTS. The lighthouse has gone out, every map has gone blank, and nobody is owning up. You ink your map back in by walking.

![Walking and fighting on the meadow island while the map fills in](../media/game/play.webp)

The town, its people and the story are made by hand. The island around them comes from a seed, so every new game is a different place. Add `?sea=101` to the address to play a certain one.

The game loads no image, font or sound files. The hero, the houses, the ground, the lettering, the sounds and the music are all made in code, and the whole game with the engine is about 57 KB zipped.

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
| Talk, open, drink | E or Enter | A |
| Unfold the map | M or Tab | Y |

Touch screens get on-screen buttons. The game saves by itself.

## What's there

This is the first of five parts: the meadow island. Find the oil that the slimes drank, light the town's lamps, and look for the lighthouse and Finn's father's four chests. The dungeon behind the old gate comes next.

| | |
| --- | --- |
| ![The title screen](../media/game/title.webp) | ![Old Maren talks as the gate opens](../media/game/talk.webp) |
| ![The hero cuts a slime](../media/game/fight.webp) | ![The harbour and the old gate](../media/game/harbour.webp) |
| ![The lighthouse at the end of the trail](../media/game/lighthouse.webp) | ![The island on the map screen](../media/game/map.webp) |

## Find your way around the code

| Where | What |
| --- | --- |
| `src/story.ts` | Everything people say |
| `src/world/town.ts` | The handmade town, as a list of places |
| `src/world/land.ts` | The seeded island: shore, hills, trail, trees, chests, slimes |
| `src/world/ground.ts` | Paints the ground, one square at a time |
| `src/world/explore.ts` | What you've inked in so far |
| `src/art/` | The pen, the people, the slimes, the props and the lettering |
| `src/actors/` | The hero and the slimes |
| `src/scenes/` | The title screen and the game itself |
| `src/save.ts` | Saving, in the browser's local storage |

`npm run check` in this folder makes 200 islands and checks that you can walk to everything on each one.
