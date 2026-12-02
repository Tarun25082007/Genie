import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import * as themesModule from '../src/data/themes.js';
import { buildSecondAnimationFrame, getOffscreenPixelSprite } from '../src/engine/proceduralProps.js';

const {
  RELIC_METADATA,
  isValidRelicId,
  drawProceduralRelic,
  THEME_SETS,
  normalizeThemeDefinition,
  resolveDefaultGenieCustomization,
  saveCustomTheme,
  getAvailableThemes,
  deleteCustomTheme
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

test('All THEME_SETS and entityVariants reference valid RELIC_METADATA IDs and valid wish limits', () => {
  assert.equal(Object.keys(RELIC_METADATA).length, 13);
  for (const [themeId, theme] of Object.entries(THEME_SETS)) {
    assert.ok(theme.maxWishes >= 1 && theme.maxWishes <= 5, `${themeId}: invalid maxWishes`);
    const defaultRelic = theme.genieDefaults?.relic;
    assert.ok(isValidRelicId(defaultRelic), `${themeId}: invalid default relic ${defaultRelic}`);

    if (Array.isArray(theme.entityVariants)) {
      for (const variant of theme.entityVariants) {
        assert.ok(variant.maxWishes >= 1 && variant.maxWishes <= 5, `${themeId}.${variant.id}: invalid maxWishes`);
        assert.ok(isValidRelicId(variant.relic), `${themeId}.${variant.id}: invalid relic ${variant.relic}`);
      }
    }
  }
});

test('drawProceduralRelic renders all 13 relic IDs and falls back cleanly on unknown keys via Canvas 2D geometry', () => {
  for (const relicId of [...Object.keys(RELIC_METADATA), 'UNKNOWN_KEY']) {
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

    drawProceduralRelic(mockCtx, relicId, 100, 450, 48, {
      secondaryColor: '#f59e0b',
      eyeColor: '#ef4444'
    });
    assert.ok(drawOps >= 2, `Expected Canvas 2D draw operations for relic ${relicId}, got ${drawOps}`);
  }
});

test('buildSecondAnimationFrame preserves exact 16x16 grids and transparent palette symbols', () => {
  const palette = { '.': null, A: '#10b981', B: '#f59e0b' };
  const frame1 = Array.from({ length: 16 }, (_, r) => (r % 2 === 0 ? '....AAAAAAAA....' : '....BBBBBBBB....'));
  const frame2 = buildSecondAnimationFrame(frame1);

  assertValid16x16Grid(frame2, palette, 'buildSecondAnimationFrame');
  assert.notDeepEqual(frame2, frame1);
  assert.equal(buildSecondAnimationFrame(['too-short']), null);
});

test('resolveDefaultGenieCustomization and normalizeThemeDefinition sanitize custom themes and protect built-ins', () => {
  const shenronGenie = resolveDefaultGenieCustomization(THEME_SETS.shenron_dragon);
  assert.equal(shenronGenie.variant, 'shenron');
  assert.equal(shenronGenie.maxWishes, 2);
  assert.ok(shenronGenie.name && shenronGenie.role && shenronGenie.introDialogue && shenronGenie.victoryDialogue);

  // Rejects prototype keys and built-in overwrites
  assert.equal(normalizeThemeDefinition({ id: '__proto__', name: 'Evil' }), null);
  assert.equal(saveCustomTheme({ id: 'djinn_classic', name: 'Hijacked' }), false);

  // Sanitizes invalid hex colors, unknown relics, and out-of-range maxWishes
  const sanitized = normalizeThemeDefinition({
    id: 'test_sanitized_realm',
    name: 'Sanitized Realm',
    maxWishes: 99,
    chamberColors: { bgTop: 'javascript:alert(1)', accentHex: '#123abc' },
    genieDefaults: { primaryColor: 'not-a-color', relic: 'NON_EXISTENT_RELIC' }
  });
  assert.equal(sanitized.maxWishes, 5);
  assert.match(sanitized.chamberColors.bgTop, /^#[0-9a-f]{6}$/i);
  assert.equal(sanitized.chamberColors.accentHex, '#123abc');
  assert.match(sanitized.genieDefaults.primaryColor, /^#[0-9a-f]{6}$/i);
  assert.equal(sanitized.genieDefaults.relic, 'MAGIC_LAMP');

  // Safe localStorage custom theme roundtrip under in-memory Node mock
  const origLS = globalThis.localStorage;
  try {
    const store = new Map();
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k)
    };
    assert.equal(saveCustomTheme(sanitized), true);
    const available = getAvailableThemes();
    assert.ok(available.test_sanitized_realm);
    assert.equal(deleteCustomTheme('test_sanitized_realm'), true);
    assert.equal(getAvailableThemes().test_sanitized_realm, undefined);
  } finally {
    globalThis.localStorage = origLS;
  }
});
