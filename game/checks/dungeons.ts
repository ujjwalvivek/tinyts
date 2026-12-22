// Makes many dungeons and plays each one on paper: every order of spending
// keys has to end at the boss. Run with `npm run check`.
import { check, makeDungeon } from "../src/world/dungeon";

declare const process: { argv: string[]; exit(code: number): never };

const count = Number(process.argv[2] ?? 2000);
let bad = 0;
const shapes = new Set<string>();
const t = performance.now();
for (let seed = 1; seed <= count; seed++) {
    const d = makeDungeon(seed);
    shapes.add(d.rooms.map((r) => `${r.c}${r.r}`).join() + d.doors.map((q) => q.gate + q.a + q.b).join());
    const wrong = check(d);
    if (wrong.length && ++bad <= 10) console.log(`seed ${seed}: ${wrong.join(", ")}`);
}
console.log(`${count - bad} of ${count} dungeons can be finished. ${shapes.size} different floor plans, ${((performance.now() - t) / count).toFixed(1)} ms each.`);
process.exit(bad ? 1 : 0);
