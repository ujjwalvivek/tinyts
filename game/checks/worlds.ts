// Makes many islands and checks that each one can be played: everything you
// need can be walked to from the town, and you can sail from each to the next. Run with `npm run check`.
import { TOWNS } from "../src/world/town";
import { aground, blocked, LOW, makeLand, NW, walk } from "../src/world/land";
import { checkSea, makeSea } from "../src/world/sea";

declare const process: { argv: string[]; exit(code: number): never };

const count = Number(process.argv[2] ?? 50);
let bad = 0, slowest = 0, sum = 0;
for (let seed = 1; seed <= count; seed++) for (const [isle, TOWN] of TOWNS.entries()) {
    const t = performance.now();
    const land = makeLand(seed, isle);
    const ms = performance.now() - t;
    slowest = Math.max(slowest, ms);
    sum += ms;
    const at = (p: { x: number; y: number }) => ({ x: p.x + land.town.x, y: p.y + land.town.y });
    const steps = walk(at(TOWN.hero), land.solid);
    const near = (p: { x: number; y: number }, r = 1.2) => {
        for (let y = -r; y <= r; y += 0.5) for (let x = -r; x <= r; x += 0.5)
            if (steps[Math.round((p.y + y) * 2) * NW + Math.round((p.x + x) * 2)] >= 0) return true;
        return false;
    };
    const wrong: string[] = [];
    if (blocked(at(TOWN.hero).x, at(TOWN.hero).y, land.solid)) wrong.push("the hero starts inside something");
    for (const [who, p] of Object.entries({ ...TOWN.folk, gate: TOWN.gate, sign: TOWN.sign })) if (!near(at(p))) wrong.push(`can't reach ${who}`);
    if (!near(land.lighthouse, 1.5)) wrong.push("can't reach the lighthouse");
    if (steps[Math.round(land.lighthouse.y * 2 + 1) * NW + Math.round(land.lighthouse.x * 2)] < 60) wrong.push("the lighthouse is too close");
    if (land.chests.length < 4 || land.chests.some((c) => !near(c, 0.5))) wrong.push(`chests: ${land.chests.length} of 4`);
    if (land.slimes.length < 12 || land.slimes.some((c) => !near(c, 0.5))) wrong.push(`slimes: ${land.slimes.length}`);
    if (isle === 1 && (land.stones.length < 3 || land.stones.some((c) => !near({ x: c.x, y: c.y + 0.8 }, 0.5)))) wrong.push("a mirror nobody can turn");
    if (isle === 2 && (land.stones.length < 4 || land.stones.some((c) => !near({ x: c.x, y: c.y + 0.8 }, 0.5)))) wrong.push("a brazier nobody can light");
    if (isle === 3 && (land.stones.length < 3 || land.stones.some((c) => !near({ x: c.x, y: c.y + 0.8 }, 0.5)))) wrong.push("a bell nobody can ring");
    if (!isle) wrong.push(...checkSea(makeSea(seed)));
    const sea = isle === 3 ? LOW : 0;
    if (aground((x, y) => land.height(x, y) - sea, at(TOWN.boat)).length) wrong.push("the boat can't get out to sea");
    if (land.height(at(TOWN.boat).x, at(TOWN.boat).y) > sea) wrong.push("the boat is on land");
    if (wrong.length) { bad++; console.log(`island ${isle + 1}, seed ${seed}: ${wrong.join(", ")}`); }
}
console.log(`${count * TOWNS.length - bad} of ${count * TOWNS.length} islands can be played and sailed between. ${(sum / count / TOWNS.length).toFixed(0)} ms each, slowest ${slowest.toFixed(0)} ms.`);
process.exit(bad ? 1 : 0);
