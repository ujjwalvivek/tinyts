import test from 'node:test';
import assert from 'node:assert/strict';

import { fx, vec2 } from '../../index.ts';

test('every particle preset returns a config that keeps the given position and overrides', () => {
  const names = Object.keys(fx);
  assert.ok(names.length >= 13, names.join(', '));
  for (const name of names) {
    const pos = vec2(10, 20);
    const cfg = fx[name as keyof typeof fx]({ pos, startColor: '#123456' });
    assert.equal(cfg.pos, pos, name);
    assert.equal(cfg.startColor, '#123456', name);
    // Either a burst (count) or a continuous emitter (rate), never neither.
    assert.ok(cfg.count !== undefined || (cfg.rate ?? 0) > 0, `${name} emits nothing`);
  }
});
