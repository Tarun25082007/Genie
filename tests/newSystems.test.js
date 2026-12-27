import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OUTCOME_MODES,
  rollOutcomeMode,
  detectMetaWishLoophole,
  buildOutcomeModeDirective,
  validateAndRepairChoreography,
  interpretWishWithDirector
} from '../src/services/llmDirector.js';
import {
  inferVisualSpecFromName,
  sanitizeVisualSpec,
  VALID_ARCHETYPES
} from '../src/engine/parametricSpriteEngine.js';
import { AudioSynth } from '../src/engine/audioSynth.js';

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
  assert.equal(detectMetaWishLoophole('I wish you cannot kill me'), true);
  assert.equal(detectMetaWishLoophole('Set me free from this pact'), true);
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
