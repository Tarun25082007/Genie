import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OUTCOME_MODES,
  rollOutcomeMode,
  detectMetaWishLoophole,
  buildOutcomeModeDirective,
  validateAndRepairChoreography,
  validateOllamaEndpoint,
  clampTimelineBudget,
  normalizeChoreographySteps,
  sanitizeDirectorSchema,
  sanitizeGeminiModelId,
  formatUpstreamError,
  testProviderConnection,
  interpretWishWithDirector
} from '../src/services/llmDirector.js';
import {
  inferVisualSpecFromName,
  sanitizeVisualSpec,
  VALID_ARCHETYPES
} from '../src/engine/parametricSpriteEngine.js';
import { AudioSynth } from '../src/engine/audioSynth.js';
import { VFXSystem } from '../src/engine/vfxSystem.js';

test('rollOutcomeMode enforces 10% CINEMATIC / 80% LITERAL / 10% LETHAL and always forces LETHAL on Wish 3', () => {
  assert.equal(rollOutcomeMode(1, 3, () => 0.00), OUTCOME_MODES.CINEMATIC);
  assert.equal(rollOutcomeMode(1, 3, () => 0.099), OUTCOME_MODES.CINEMATIC);
  assert.equal(rollOutcomeMode(1, 3, () => 0.10), OUTCOME_MODES.LITERAL);
  assert.equal(rollOutcomeMode(2, 3, () => 0.899), OUTCOME_MODES.LITERAL);
  assert.equal(rollOutcomeMode(2, 3, () => 0.90), OUTCOME_MODES.LETHAL);
  assert.equal(rollOutcomeMode(2, 3, () => 0.999), OUTCOME_MODES.LETHAL);

  // Final wish (Wish 3 of 3) MUST always return LETHAL regardless of RNG
  assert.equal(rollOutcomeMode(3, 3, () => 0.0), OUTCOME_MODES.LETHAL);
  assert.equal(rollOutcomeMode(3, 3, () => 0.5), OUTCOME_MODES.LETHAL);
  assert.equal(rollOutcomeMode(3, 3, () => 0.99), OUTCOME_MODES.LETHAL);
});

test('detectMetaWishLoophole catches meta-wish escapes on Wish 3 and ignores ordinary wishes', () => {
  assert.equal(detectMetaWishLoophole('I wish to cancel the third wish and nullify this curse'), true);
  assert.equal(detectMetaWishLoophole('cancel this wish'), true);
  assert.equal(detectMetaWishLoophole('no more wishes'), true);
  assert.equal(detectMetaWishLoophole('I wish you cannot kill me'), true);
  assert.equal(detectMetaWishLoophole('Set me free from this pact'), true);
  assert.equal(detectMetaWishLoophole('stop the rain'), false);
  assert.equal(detectMetaWishLoophole('remove the anvil'), false);
  assert.equal(detectMetaWishLoophole('I wish for 1kg of gold'), false);
  assert.equal(detectMetaWishLoophole('Make me a sandwich'), false);
  assert.equal(detectMetaWishLoophole('I want a sports car'), false);

  const directive = buildOutcomeModeDirective(OUTCOME_MODES.LETHAL, 3, 3, true);
  assert.match(directive, /SECRET_META_LOOPHOLE/);
});

test('validateAndRepairChoreography guarantees lethal execution on LETHAL and celebratory particles on CINEMATIC', () => {
  const repairedLethal = validateAndRepairChoreography(
    [{ time_ms: 200, verb: 'EMIT_PARTICLES', params: { type: 'SPARK', x: 480, y: 240, count: 40 } }],
    { survived: false, outcomeMode: OUTCOME_MODES.LETHAL }
  );
  assert.ok(repairedLethal.some((s) => s.verb === 'DESTROY_JOINT' && s.params.joint === 'neck'));
  assert.ok(repairedLethal.some((s) => s.verb === 'CAMERA_FX'));

  const repairedCinematic = validateAndRepairChoreography(
    [{ time_ms: 300, verb: 'CAMERA_FX', params: { effect: 'ZOOM_ON_PLAYER', duration_ms: 600 } }],
    { survived: true, outcomeMode: OUTCOME_MODES.CINEMATIC }
  );
  assert.ok(repairedCinematic.some((s) => s.verb === 'EMIT_PARTICLES' && s.params.type === 'GOLD'));
});

test('parametricSpriteEngine infers archetypes and sanitizes draw_ops safely', () => {
  const goldSpec = inferVisualSpecFromName('1kg gold block');
  assert.equal(goldSpec.archetype, 'gold_bar');
  assert.equal(goldSpec.material, 'gold');

  const dragonSpec = inferVisualSpecFromName('burning cursed dragon');
  assert.equal(dragonSpec.archetype, 'dragon');
  assert.ok(dragonSpec.modifiers.includes('burning'));
  assert.ok(dragonSpec.modifiers.includes('cursed'));
  assert.ok(VALID_ARCHETYPES.has(dragonSpec.archetype));

  const customOps = sanitizeVisualSpec({
    archetype: 'nonexistent_thing',
    material: 'invalid_mat',
    primary_color: 'not-a-color',
    draw_ops: [
      { kind: 'circle', cx: 32, cy: 32, r: 999, color: '#10b981' },
      { kind: 'script_injection', x: 0 }
    ]
  });
  assert.equal(customOps.material, 'gold');
  assert.equal(customOps.primary_color, undefined);
  assert.equal(customOps.draw_ops.length, 1);
  assert.equal(customOps.draw_ops[0].r, 32);
});

test('AudioSynth.playOutcomeCue runs safely without throwing across all outcome modes', () => {
  const synth = new AudioSynth();
  assert.doesNotThrow(() => synth.playOutcomeCue('CINEMATIC', true, false));
  assert.doesNotThrow(() => synth.playOutcomeCue('LITERAL', true, false));
  assert.doesNotThrow(() => synth.playOutcomeCue('LETHAL', false, false));
  assert.doesNotThrow(() => synth.playOutcomeCue('LETHAL', true, true));
});

test('Ollama Stage 1 retries locally with think=false when think=true times out', async () => {
  const origFetch = globalThis.fetch;
  const calls = [];
  const sampleMatrix = Array.from({ length: 16 }, () => '....AAAAAAAA....');
  try {
    globalThis.fetch = async (url, opts) => {
      const body = JSON.parse(opts.body);
      calls.push({ url, body });
      if (calls.length === 1) {
        // First call: Stage 1 think=true times out
        throw new Error('Request timed out after 120s');
      }
      if (calls.length === 2) {
        // Second call: Stage 1 retry think=false succeeds
        return {
          ok: true,
          json: async () => ({
            response: JSON.stringify({
              survived: true,
              loophole_score: 70,
              genie_taunt: 'Fine, enjoy your literal brick!',
              opening_line: 'Fine, enjoy your literal brick!',
              aftermath_line: 'Ouch, right on the toes.',
              loophole_explanation: 'Heavy literalism.',
              prop_visual_spec: '1kg gold bar',
              anim_style: 'PULSE_GLOW',
              animation_script: 'Act 1 spawn -> Act 2 orbit -> Act 3 drop'
            })
          })
        };
      }
      // Third call: Stage 2 local compile
      return {
        ok: true,
        json: async () => ({
          response: JSON.stringify({
            custom_prop: {
              name: 'GOLD_BAR',
              scale: 3.5,
              mass: 80,
              anim_style: 'PULSE_GLOW',
              palette: { '.': null, A: '#f59e0b' },
              matrix: sampleMatrix
            },
            choreography_timeline: [
              { time_ms: 200, verb: 'SPAWN_OBJECT', params: { prop_type: 'CUSTOM_PROP', x: 120, y: 420 } }
            ]
          })
        })
      };
    };

    const res = await interpretWishWithDirector(
      'I wish for 1kg of gold',
      'ollama_strong',
      { endpoint: 'http://127.0.0.1:11434', outcomeMode: OUTCOME_MODES.LITERAL },
      { name: 'Al-Qadim', role: 'Djinn', maxWishes: 3 },
      1
    );
    assert.equal(calls.length, 3);
    assert.equal(calls[0].body.think, true);
    assert.equal(calls[1].body.think, false);
    assert.equal(res.stage1_think, false);
    assert.equal(res.outcome_mode, 'LITERAL');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('Hybrid Gemini mode runs local Stage 1 + Gemini Stage 2 preserving 16x16 pixel matrix', async () => {
  const origFetch = globalThis.fetch;
  const calls = [];
  const sampleMatrix = Array.from({ length: 16 }, () => '....AAAAAAAA....');
  try {
    globalThis.fetch = async (url, opts) => {
      const body = JSON.parse(opts.body);
      calls.push({ url, body });
      if (url.includes('/api/generate')) {
        return {
          ok: true,
          json: async () => ({
            response: JSON.stringify({
              survived: true,
              loophole_score: 65,
              genie_taunt: 'Granted literally!',
              opening_line: 'Granted literally!',
              aftermath_line: 'Hope your boots are steel-toed.',
              loophole_explanation: 'Exact literal weight.',
              prop_visual_spec: 'Glowing gold bar',
              anim_style: 'PULSE_GLOW',
              animation_script: 'Act 1 lateral -> Act 2 orbit -> Act 3 thud'
            })
          })
        };
      }
      if (url.includes('generativelanguage.googleapis.com')) {
        return {
          ok: true,
          json: async () => ({
            candidates: [{
              content: {
                parts: [{
                  text: JSON.stringify({
                    custom_prop: {
                      name: 'GEMINI_GOLD_BAR',
                      scale: 3.5,
                      mass: 100,
                      anim_style: 'PULSE_GLOW',
                      palette: { '.': null, A: '#f59e0b' },
                      matrix: sampleMatrix
                    },
                    choreography_timeline: [
                      { time_ms: 200, verb: 'SPAWN_OBJECT', params: { prop_type: 'CUSTOM_PROP', x: 100, y: 420 } }
                    ]
                  })
                }]
              }
            }]
          })
        };
      }
      throw new Error(`Unexpected URL: ${url}`);
    };

    const res = await interpretWishWithDirector(
      'I wish for 1kg of gold',
      'ollama_strong',
      {
        endpoint: 'http://127.0.0.1:11434',
        ollamaStage2Mode: 'hybrid_gemini',
        geminiApiKey: 'AIza_test_hybrid',
        outcomeMode: OUTCOME_MODES.LITERAL
      },
      { name: 'Al-Qadim', role: 'Djinn', maxWishes: 3 },
      1
    );
    assert.equal(calls.length, 2);
    assert.ok(calls[0].url.includes('/api/generate'));
    assert.ok(calls[1].url.includes('generativelanguage.googleapis.com'));
    assert.equal(res.pipeline, 'hybrid_gemini');
    assert.equal(res.custom_prop.name, 'GEMINI_GOLD_BAR');
    assert.equal(res.custom_prop.matrix.length, 16);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('Security & review regressions: CINEMATIC strips lethal flips, endpoint/model validation, error redaction, fail-fast cloud errors, hybrid Gemini tester, dt VFX', async () => {
  // 1. [BUG-1] validateAndRepairChoreography strips lethal beats when final outcome is survived=true
  const flipped = validateAndRepairChoreography(
    [
      { time_ms: 100, verb: 'DESTROY_JOINT', params: { joint: 'neck', blood_burst: 200 } },
      { time_ms: 200, verb: 'WORLD_MODIFIER', params: { modifier: 'DELETE_FLOOR' } },
      { time_ms: 300, verb: 'CAMERA_FX', params: { effect: 'RED_FLASH' } },
      { time_ms: 400, verb: 'EMIT_PARTICLES', params: { type: 'BLOOD', x: 480, y: 200, count: 100 } },
      { time_ms: 500, verb: 'ARENA_HAZARD', params: { hazard: 'FLOOD_LAVA', duration_ms: 1000 } }
    ],
    { survived: true, outcomeMode: OUTCOME_MODES.CINEMATIC }
  );
  assert.equal(flipped.some((s) => s.verb === 'DESTROY_JOINT' && s.params.joint === 'neck'), false);
  assert.equal(flipped.some((s) => s.verb === 'WORLD_MODIFIER' && s.params.modifier === 'DELETE_FLOOR'), false);
  assert.equal(flipped.some((s) => s.verb === 'CAMERA_FX' && s.params.effect === 'RED_FLASH'), false);
  assert.equal(flipped.some((s) => s.verb === 'EMIT_PARTICLES' && s.params.type === 'BLOOD'), false);
  assert.equal(flipped.some((s) => s.verb === 'ARENA_HAZARD' && s.params.hazard === 'FLOOD_GOLD' && s.params.nonLethal === true), true);

  // 2. [SEC-5] Endpoint & Gemini model sanitization
  assert.equal(validateOllamaEndpoint('http://127.0.0.1:11434///'), 'http://127.0.0.1:11434');
  assert.equal(validateOllamaEndpoint('http://localhost:11434/'), 'http://localhost:11434');
  assert.throws(() => validateOllamaEndpoint('http://192.168.1.50:11434'), /localhost or 127\.0\.0\.1/i);
  assert.throws(() => validateOllamaEndpoint('http://example.com:11434'), /localhost or 127\.0\.0\.1/i);
  assert.throws(() => validateOllamaEndpoint('file:///etc/passwd'), /Unsupported Ollama endpoint scheme/i);
  assert.throws(() => validateOllamaEndpoint('http://user:pass@localhost:11434'), /embedded credentials/i);
  assert.equal(sanitizeGeminiModelId('../evil?x=1'), 'gemini-3.8-flash');
  assert.equal(sanitizeGeminiModelId('models/gemini-2.5-flash'), 'gemini-2.5-flash');

  // 3. [SEC-6] Error redaction & truncation
  const redacted = formatUpstreamError(
    JSON.stringify({ error: { message: 'Bad key gsk_1234567890abcdef and AIzaSy1234567890abcd ?key=secret999 ' + 'x'.repeat(250) } }),
    401
  );
  assert.equal(redacted.includes('gsk_1234567890abcdef'), false);
  assert.equal(redacted.includes('AIzaSy1234567890abcd'), false);
  assert.equal(redacted.includes('secret999'), false);
  assert.ok(redacted.includes('[REDACTED]'));
  assert.ok(redacted.length <= 180);

  // 4. [BUG-3] Gemini fails fast on HTTP 401 instead of retrying every candidate model
  const origFetch = globalThis.fetch;
  try {
    let calls = 0;
    globalThis.fetch = async () => {
      calls++;
      return {
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        text: async () => JSON.stringify({ error: { message: 'Invalid API key AIzaSySecretKey12345' } })
      };
    };
    await assert.rejects(
      () => interpretWishWithDirector('I want tea', 'gemini', { apiKey: 'AIzaSySecretKey12345' }),
      (err) => err.message.includes('401') && !err.message.includes('AIzaSySecretKey12345')
    );
    assert.equal(calls, 1);

    // 5. [BUG-4] testProviderConnection validates hybridGeminiKey
    const checkedUrls = [];
    const checkedHeaders = [];
    globalThis.fetch = async (url, opts) => {
      checkedUrls.push(url);
      checkedHeaders.push(opts?.headers || {});
      if (url.includes('/api/tags')) {
        return {
          ok: true,
          json: async () => ({ models: [{ name: 'HammerAI/gemma-4-e4b-heretic:latest' }] })
        };
      }
      return { ok: true, json: async () => ({}) };
    };
    const hybridRes = await testProviderConnection(
      'ollama_strong',
      '',
      'http://127.0.0.1:11434',
      'HammerAI/gemma-4-e4b-heretic:latest',
      '',
      'AIza_hybrid_check'
    );
    assert.equal(hybridRes.success, true);
    assert.match(hybridRes.message, /Hybrid Gemini/i);
    assert.ok(checkedUrls.some((u) => u.includes('generativelanguage.googleapis.com')));
    assert.ok(checkedUrls.every((u) => !u.includes('key=')));
    assert.ok(checkedHeaders.some((h) => h['x-goog-api-key'] === 'AIza_hybrid_check'));
  } finally {
    globalThis.fetch = origFetch;
  }

  // 6. [BUG-5] VFXSystem.update(dt) produces equivalent decay at 60Hz vs 120Hz
  const vfx60 = new VFXSystem();
  const vfx120 = new VFXSystem();
  vfx60.spawnShockwave(480, 504, 1.0, '#ffffff');
  vfx120.spawnShockwave(480, 504, 1.0, '#ffffff');
  for (let i = 0; i < 6; i++) vfx60.update(1 / 60);
  for (let i = 0; i < 12; i++) vfx120.update(1 / 120);
  assert.ok(
    Math.abs(vfx60.shockwaves[0].radiusX - vfx120.shockwaves[0].radiusX) < 0.01,
    `Expected identical shockwave radius at 60Hz vs 120Hz (${vfx60.shockwaves[0].radiusX} vs ${vfx120.shockwaves[0].radiusX})`
  );
});

test('clampTimelineBudget & normalizeChoreographySteps cap steps, spawn counts, particle count: 1e9, spread, and dialogue length', () => {
  const giantTimeline = [
    { time_ms: 0, verb: 'EMIT_PARTICLES', params: { type: 'FIRE', x: 480, y: 200, count: 1e9, spread: 9999 } },
    ...Array.from({ length: 30 }, (_, i) => ({
      time_ms: i * 100,
      verb: 'SPAWN_OBJECT',
      params: { prop_type: 'TETRIS_O', x: 200, y: 120, count: 99 }
    }))
  ];

  const normalized = normalizeChoreographySteps(giantTimeline);
  assert.ok(normalized.length <= 24, `Expected <= 24 steps, got ${normalized.length}`);
  assert.equal(normalized[0].params.count, 300);
  assert.equal(normalized[0].params.spread, 120);

  const spawns = normalized.filter((s) => s.verb === 'SPAWN_OBJECT');
  assert.ok(spawns.every((s) => s.params.count >= 1 && s.params.count <= 8));
  const totalProps = spawns.reduce((sum, s) => sum + s.params.count, 0);
  assert.ok(totalProps <= 24, `Expected <= 24 total spawned props, got ${totalProps}`);

  const clampedDirect = clampTimelineBudget([
    { time_ms: 0, verb: 'EMIT_PARTICLES', params: { type: 'SPARK', count: 0, spread: 500 } }
  ]);
  assert.equal(clampedDirect[0].params.count, 1);
  assert.equal(clampedDirect[0].params.spread, 120);

  const sanitized = sanitizeDirectorSchema(
    {
      survived: true,
      loophole_score: 70,
      genie_taunt: 'A'.repeat(500),
      loophole_explanation: 'B'.repeat(500),
      choreography_timeline: [{ time_ms: 100, verb: 'EMIT_PARTICLES', params: { type: 'SPARK', count: 1e9, spread: 999 } }]
    },
    'long text test'
  );
  assert.equal(sanitized.genie_taunt.length, 300);
  assert.equal(sanitized.loophole_explanation.length, 300);
  assert.equal(sanitized.choreography_timeline[0].params.count, 300);
  assert.equal(sanitized.choreography_timeline[0].params.spread, 120);
});

test('Cloud calls ignore credentials.model and Groq retries next model on HTTP 400 model_decommissioned', async () => {
  const origFetch = globalThis.fetch;
  const groqModelsSeen = [];
  const geminiUrlsSeen = [];
  const validPayload = JSON.stringify({
    survived: true,
    loophole_score: 70,
    genie_taunt: 'Ok!',
    loophole_explanation: 'Literal.',
    choreography_timeline: [{ time_ms: 100, verb: 'EMIT_PARTICLES', params: { type: 'SPARK', count: 20 } }]
  });

  try {
    globalThis.fetch = async (url, opts) => {
      if (url.includes('api.groq.com')) {
        const body = JSON.parse(opts.body);
        groqModelsSeen.push(body.model);
        if (groqModelsSeen.length === 1) {
          return {
            ok: false,
            status: 400,
            statusText: 'Bad Request',
            text: async () => JSON.stringify({ error: { code: 'model_decommissioned', message: 'The model has been decommissioned' } })
          };
        }
        return {
          ok: true,
          json: async () => ({ choices: [{ message: { content: validPayload } }] })
        };
      }
      if (url.includes('generativelanguage.googleapis.com')) {
        geminiUrlsSeen.push(url);
        return {
          ok: true,
          json: async () => ({ candidates: [{ content: { parts: [{ text: validPayload }] } }] })
        };
      }
      throw new Error(`Unexpected URL: ${url}`);
    };

    const groqRes = await interpretWishWithDirector(
      'I want tea',
      'groq',
      { apiKey: 'gsk_test_123', model: 'HammerAI/gemma-4-e4b-heretic:latest' }
    );
    assert.equal(groqRes.generation_source, 'groq');
    assert.equal(groqModelsSeen.includes('HammerAI/gemma-4-e4b-heretic:latest'), false);
    assert.equal(groqModelsSeen.length, 2);

    const gemRes = await interpretWishWithDirector(
      'I want tea',
      'gemini',
      { apiKey: 'AIza_test_123', model: 'HammerAI/gemma-4-e4b-heretic:latest' }
    );
    assert.equal(gemRes.generation_source, 'gemini');
    assert.ok(geminiUrlsSeen.every((u) => !u.includes('gemma-4-e4b-heretic')));
  } finally {
    globalThis.fetch = origFetch;
  }
});
