import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import * as themesModule from '../src/data/themes.js';
import { buildSecondAnimationFrame, getOffscreenPixelSprite } from '../src/engine/proceduralProps.js';

const {
  CLASSIC_THEME,
  THEME_SETS,
  RELIC_METADATA,
  isValidRelicId,
  drawProceduralRelic,
  resolveDefaultGenieCustomization
} = themesModule;

function assertValid16x16Grid(grid, palette, label) {
  assert.ok(Array.isArray(grid), `${label}: matrix should be an array`);
  assert.equal(grid.length, 16, `${label}: expected 16 rows, got ${grid.length}`);

  for (let r = 0; r < grid.length; r++) {
    const row = grid[r];
    assert.equal(row.length, 16, `${label} row ${r}: expected length 16, got ${row.length} ("${row}")`);
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      assert.ok(
        Object.prototype.hasOwnProperty.call(palette, ch),
        `${label} row ${r} col ${c}: palette is missing symbol '${ch}'`
      );
    }
  }
}

test('Goal 1B enforcement: pre-built sprite/topic synthesizers and wish caches are completely removed', () => {
  assert.equal(existsSync(path.resolve('src/engine/topicPixelArtGenerator.js')), false);
  assert.equal(existsSync(path.resolve('src/services/wishCache.js')), false);
  assert.equal(Object.prototype.hasOwnProperty.call(themesModule, 'PIXEL_SPRITES'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(themesModule, 'drawPixelSprite'), false);
  assert.equal(getOffscreenPixelSprite('SAFE', 3), null);
  assert.equal(getOffscreenPixelSprite('ANVIL', 3), null);
});

test('Classic Djinn theme is the sole active realm with MAGIC_LAMP relic and no custom theme CRUD', () => {
  assert.deepEqual(Object.keys(THEME_SETS), ['djinn_classic']);
  assert.equal(CLASSIC_THEME.id, 'djinn_classic');
  assert.equal(CLASSIC_THEME.maxWishes, 3);
  assert.equal(isValidRelicId('MAGIC_LAMP'), true);
  assert.equal(isValidRelicId('DRAGON_BALL'), false);
  assert.equal(Object.keys(RELIC_METADATA).length, 1);
  assert.equal(Object.prototype.hasOwnProperty.call(themesModule, 'saveCustomTheme'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(themesModule, 'getAvailableThemes'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(themesModule, 'deleteCustomTheme'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(themesModule, 'normalizeThemeDefinition'), false);
});

test('drawProceduralRelic renders the classic brass MAGIC_LAMP via Canvas 2D geometry', () => {
  let drawOps = 0;
  const mockCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    save() {},
    restore() {},
    translate() {},
    scale() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    quadraticCurveTo() {},
    fill() { drawOps++; },
    stroke() { drawOps++; },
    fillRect() { drawOps++; },
    strokeRect() { drawOps++; }
  };

  drawProceduralRelic(mockCtx, 'MAGIC_LAMP', 100, 450, 48, {
    secondaryColor: '#f59e0b',
    eyeColor: '#ef4444'
  });
  assert.ok(drawOps >= 4, `Expected Canvas 2D draw operations for MAGIC_LAMP, got ${drawOps}`);
});

test('buildSecondAnimationFrame preserves exact 16x16 grids and transparent palette symbols', () => {
  const palette = { '.': null, A: '#10b981', B: '#f59e0b' };
  const frame1 = Array.from({ length: 16 }, (_, r) => (r % 2 === 0 ? '....AAAAAAAA....' : '....BBBBBBBB....'));
  const frame2 = buildSecondAnimationFrame(frame1);

  assertValid16x16Grid(frame2, palette, 'buildSecondAnimationFrame');
  assert.notDeepEqual(frame2, frame1);
  assert.equal(buildSecondAnimationFrame(['too-short']), null);
});

test('resolveDefaultGenieCustomization returns classic Djinn defaults cleanly', () => {
  const genie = resolveDefaultGenieCustomization(CLASSIC_THEME);
  assert.equal(genie.archetype, 'DJINN_CLASSIC');
  assert.equal(genie.relic, 'MAGIC_LAMP');
  assert.equal(genie.maxWishes, 3);
  assert.ok(genie.name && genie.role && genie.introDialogue && genie.victoryDialogue);
});
