import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createRng,
  generateCaves,
  generateDungeon,
  generatePlatformer,
  tilemapFromGrid,
  noise2D,
  fractalNoise2D,
} from '../../index.ts';

type Level = ReturnType<typeof generateCaves>;

function reachable(level: Level, from: { x: number; y: number }) {
  const seen = new Set<string>([`${from.x},${from.y}`]);
  const q = [from];
  while (q.length) {
    const { x, y } = q.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (level.tiles[ny]?.[nx] === 0 && !seen.has(`${nx},${ny}`)) {
        seen.add(`${nx},${ny}`);
        q.push({ x: nx, y: ny });
      }
    }
  }
  return seen;
}

test('createRng repeats for a seed and stays in range', () => {
  const a = createRng(42), b = createRng(42), c = createRng(43);
  const sa = Array.from({ length: 5 }, () => a());
  assert.deepEqual(sa, Array.from({ length: 5 }, () => b()));
  assert.notDeepEqual(sa, Array.from({ length: 5 }, () => c()));
  const r = createRng(1);
  for (let i = 0; i < 500; i++) {
    const n = r.int(2, 5);
    assert.ok(n >= 2 && n <= 5 && Number.isInteger(n));
    const f = r.range(-1, 1);
    assert.ok(f >= -1 && f < 1);
  }
  assert.equal(r.seed, 1);
  assert.equal(typeof createRng().seed, 'number');
});

test('noise seed 0 matches the unseeded field, other seeds differ', () => {
  assert.equal(noise2D(3.3, 7.1), noise2D(3.3, 7.1, 0));
  assert.notEqual(noise2D(3.3, 7.1, 5), noise2D(3.3, 7.1, 6));
  assert.equal(fractalNoise2D(1.5, 2.5, 4, 2, 0.5, 9), fractalNoise2D(1.5, 2.5, 4, 2, 0.5, 9));
});

for (const [name, gen] of [
  ['caves', generateCaves],
  ['dungeon', generateDungeon],
] as const) {
  test(`${name}: same seed same level, exit and spots reachable from start`, () => {
    for (const seed of [1, 2, 3, 99, 12345]) {
      const lvl = gen(48, 32, { seed, spots: 6 });
      assert.deepEqual(lvl, gen(48, 32, { seed, spots: 6 }));
      assert.equal(lvl.tiles.length, 32);
      assert.equal(lvl.tiles[0].length, 48);
      assert.equal(lvl.seed, seed);
      const ok = reachable(lvl, lvl.start);
      assert.equal(lvl.tiles[lvl.start.y][lvl.start.x], 0);
      assert.ok(ok.has(`${lvl.exit.x},${lvl.exit.y}`), 'exit reachable');
      assert.notDeepEqual(lvl.start, lvl.exit);
      for (const s of lvl.spots) assert.ok(ok.has(`${s.x},${s.y}`), 'spot reachable');
      // Border is solid.
      for (let x = 0; x < 48; x++) assert.equal(lvl.tiles[0][x], 1);
    }
  });
}

test('caves: every open tile is connected', () => {
  const lvl = generateCaves(60, 40, { seed: 7 });
  let open = 0;
  for (const row of lvl.tiles) for (const v of row) if (v === 0) open++;
  assert.equal(reachable(lvl, lvl.start).size, open);
});

test('dungeon: rooms do not overlap and sit inside the map', () => {
  const lvl = generateDungeon(60, 40, { seed: 4, rooms: 10 });
  const rooms = lvl.rooms!;
  assert.ok(rooms.length > 3);
  for (const r of rooms) {
    assert.ok(r.x >= 1 && r.y >= 1 && r.x + r.w <= 59 && r.y + r.h <= 39);
    for (const o of rooms) {
      if (o === r) continue;
      const overlap = r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y;
      assert.equal(overlap, false);
    }
  }
});

test('platformer: start and exit stand on solid ground, gaps stay jumpable', () => {
  for (const seed of [1, 5, 8, 21, 77]) {
    const lvl = generatePlatformer(100, 20, { seed, maxGap: 3, spots: 10 });
    assert.deepEqual(lvl, generatePlatformer(100, 20, { seed, maxGap: 3, spots: 10 }));
    for (const p of [lvl.start, lvl.exit]) {
      assert.equal(lvl.tiles[p.y][p.x], 0);
      assert.equal(lvl.tiles[p.y + 1][p.x], 1);
    }
    assert.ok(lvl.start.x < 5 && lvl.exit.x > 94);
    // No run of ground-less columns wider than maxGap.
    let run = 0;
    for (let x = 1; x < 99; x++) {
      run = lvl.tiles[19][x] === 1 ? 0 : run + 1;
      assert.ok(run <= 3, `gap at ${x}`);
    }
    for (const s of lvl.spots) assert.equal(lvl.tiles[s.y][s.x], 0);
    assert.ok(lvl.spots.length > 0);
  }
});

test('tilemapFromGrid uses the grid and its defs', () => {
  const lvl = generateDungeon(30, 20, { seed: 2 });
  const map = tilemapFromGrid(lvl.tiles, 16, [{}, { solid: true }]);
  assert.equal(map.width, 30);
  assert.equal(map.height, 20);
  assert.equal(map.isSolid(0, 0), true);
  assert.equal(map.isSolid(lvl.start.x, lvl.start.y), false);
});
