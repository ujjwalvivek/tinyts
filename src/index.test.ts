// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

test('ESM bundle exposes expected public API', async () => {
  const mod = await import('../dist/tinyts.esm.js');

  for (const key of [
    'engineStart',
    'engineStop',
    'vec2',
    'drawRect',
    'getRendererStats',
    'keyDown',
    'addTouchControls',
    'playSound',
    'moveAABB',
    'tilemapFromString',
    'createSpatialGrid',
    'emitParticles',
    'createRng',
    'generateDungeon',
    'tilemapFromGrid',
  ]) {
    assert.equal(typeof mod[key], 'function', key);
  }
});

test('CJS bundle can be required', () => {
  const require = createRequire(import.meta.url);
  const mod = require('../dist/tinyts.cjs');

  assert.equal(typeof mod.engineStart, 'function');
  assert.equal(mod.vec2(1, 2).y, 2);
});

test('global bundle assigns browser-friendly globals', async () => {
  await import('../dist/tinyts.js');

  assert.equal(typeof globalThis.engineStart, 'function');
  assert.equal(typeof globalThis.vec2, 'function');
  assert.equal(globalThis.vec2(1, 2).x, 1);
});

test('ESM entry points share one engine and split the renderers', async () => {
  const full = await import('../dist/esm/index.js');
  const core = await import('../dist/esm/core.js');
  const gl = await import('../dist/esm/webgl2.js');
  const gpu = await import('../dist/esm/webgpu.js');

  assert.equal(typeof core.engineStart, 'function');
  assert.equal(core.webgl2Renderer, undefined);
  assert.equal(core.webgpuRenderer, undefined);
  assert.equal(gl.webgl2Renderer.name, 'webgl2');
  assert.equal(gpu.webgpuRenderer.name, 'webgpu');
  // Same module instances across entries, so engine state isn't duplicated.
  assert.equal(full.getActiveEngine, core.getActiveEngine);
  assert.equal(full.webgl2Renderer, gl.webgl2Renderer);
});
