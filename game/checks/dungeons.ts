// Makes many of each dungeon and plays each one on paper: every order of spending
// keys has to end at the boss. Run with `npm run check`.
import { check, makeDungeon, RECIPES } from "../src/world/dungeon";

declare const process: { argv: string[]; exit(code: number): never };

const count = Number(process.argv[2] ?? 2000);
let bad = 0;
for (let isle = 0; isle < RECIPES.length; isle++) {
    const shapes = new Set<string>(), t = performance.now();
    let fine = 0;
    for (let seed = 1; seed <= count; seed++) {
        const d = makeDungeon(seed, isle);
        shapes.add(d.rooms.map((r) => `${r.c}${r.r}`).join() + d.doors.map((q) => q.gate + q.a + q.b).join());
        const wrong = check(d);
        if (!wrong.length) fine++;
        else if (++bad <= 10) console.log(`dungeon ${isle + 1}, seed ${seed}: ${wrong.join(", ")}`);
    }
    console.log(`Dungeon ${isle + 1}: ${fine} of ${count} can be finished. ${shapes.size} different floor plans, ${((performance.now() - t) / count).toFixed(1)} ms each.`);
}
process.exit(bad ? 1 : 0);
