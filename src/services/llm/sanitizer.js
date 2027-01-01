// Choreography timeline budget caps, non-lethal safety guards, custom_prop sanitizer, and schema validators
import { normalizeSpriteDeformation, buildSecondAnimationFrame } from '../../engine/proceduralProps.js';
import { sanitizeVisualSpec } from '../../engine/parametricSpriteEngine.js';
import { parseJsonResponse } from './httpUtils.js';
import {
  OUTCOME_MODES,
  VALID_CHOREOGRAPHY_VERBS,
  MAX_TIMELINE_STEPS,
  MAX_SPAWN_PER_STEP,
  MAX_SPAWN_TOTAL_PROPS,
  MAX_PARTICLE_COUNT,
  MAX_PARTICLE_SPREAD,
  MAX_DIALOGUE_TEXT_LENGTH,
  HEX_COLOR_RE
} from './constants.js';

export function reconcileScoreWithSurvival(survived, rawScore) {
  const hasNum = typeof rawScore === 'number' && Number.isFinite(rawScore);
  if (survived) {
    return hasNum ? Math.max(50, Math.min(100, Math.round(rawScore))) : 70;
  }
  return hasNum ? Math.max(0, Math.min(49, Math.round(rawScore))) : 20;
}

export function normalizeOutcomeMode(rawMode, survived) {
  const upper = typeof rawMode === 'string' ? rawMode.trim().toUpperCase() : '';
  if (upper === OUTCOME_MODES.CINEMATIC && survived) return OUTCOME_MODES.CINEMATIC;
  if (upper === OUTCOME_MODES.LITERAL) return OUTCOME_MODES.LITERAL;
  if (upper === OUTCOME_MODES.LETHAL && !survived) return OUTCOME_MODES.LETHAL;
  return survived ? OUTCOME_MODES.LITERAL : OUTCOME_MODES.LETHAL;
}

export function clampDialogueText(value, maxLen = MAX_DIALOGUE_TEXT_LENGTH) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
}

/**
 * Safety guard: strips instant-kill joints, lethal arena modifiers, and gore particles when survived === true.
 */
export function enforceNonLethalTimeline(rawTimeline = []) {
  const safeParticleMap = { BLOOD: 'SPARK', ACID: 'WATER', LAVA: 'GOLD' };
  const safeHazardMap = { FLOOD_LAVA: 'FLOOD_GOLD', FLOOD_ACID: 'FLOOD_WATER', ACID_RAIN: 'FLOOD_WATER' };
  const filtered = [];
  for (const step of rawTimeline) {
    if (step.verb === 'DESTROY_JOINT') {
      const targetJoint = String(step.params?.joint || step.params?.joint_name || 'neck').trim().toLowerCase();
      if (targetJoint === 'neck' || targetJoint === 'head' || targetJoint === 'all') {
        continue;
      }
      filtered.push(step);
      continue;
    }
    if (step.verb === 'WORLD_MODIFIER') {
      const mod = String(step.params?.modifier || step.params?.type || '').toUpperCase();
      if (mod === 'DELETE_FLOOR' || mod === 'CEILING_SPIKES') continue;
    }
    if (step.verb === 'CAMERA_FX') {
      const eff = String(step.params?.effect || '').toUpperCase();
      if (eff === 'RED_FLASH' || eff === 'RED_GORE_FLASH') continue;
    }
    if (step.verb === 'EMIT_PARTICLES') {
      const rawType = String(step.params?.type || 'SPARK').toUpperCase();
      filtered.push({
        ...step,
        params: {
          ...step.params,
          type: safeParticleMap[rawType] || rawType,
          count: Math.min(Number(step.params?.count) || 80, MAX_PARTICLE_COUNT)
        }
      });
      continue;
    }
    if (step.verb === 'MUTATE_PART') {
      const p = step.params || {};
      filtered.push({
        ...step,
        params: {
          ...p,
          explode_if_scale_above: Math.max(Number(p.explode_if_scale_above) || 2.4, 999)
        }
      });
      continue;
    }
    if (step.verb === 'RAGDOLL_STATE') {
      filtered.push({
        ...step,
        params: {
          ...(step.params || {}),
          nonLethal: true
        }
      });
      continue;
    }
    if (step.verb === 'ARENA_HAZARD') {
      const rawHazard = String(step.params?.hazard || step.params?.type || '').toUpperCase();
      const mappedHazard = safeHazardMap[rawHazard] || rawHazard;
      filtered.push({
        ...step,
        params: {
          ...(step.params || {}),
          hazard: mappedHazard,
          nonLethal: true
        }
      });
      continue;
    }
    filtered.push(step);
  }
  return filtered;
}

/**
 * Enforces hard execution budgets on normalized choreography steps so no LLM
 * response can freeze the browser tab or exhaust physics bodies.
 */
export function clampTimelineBudget(steps = []) {
  if (!Array.isArray(steps)) return [];
  const budgeted = [];
  let remainingProps = MAX_SPAWN_TOTAL_PROPS;

  for (const step of steps) {
    if (budgeted.length >= MAX_TIMELINE_STEPS) break;
    if (!step || typeof step !== 'object') continue;
    const params = step.params && typeof step.params === 'object' ? { ...step.params } : {};

    if (step.verb === 'SPAWN_OBJECT') {
      if (remainingProps <= 0) continue;
      const rawCount = Number(params.count);
      const count = Number.isFinite(rawCount) ? Math.max(1, Math.min(MAX_SPAWN_PER_STEP, Math.round(rawCount))) : 1;
      const allowed = Math.min(count, remainingProps);
      remainingProps -= allowed;
      params.count = allowed;
    } else if (step.verb === 'EMIT_PARTICLES') {
      const rawCount = Number(params.count);
      params.count = Number.isFinite(rawCount)
        ? Math.max(1, Math.min(MAX_PARTICLE_COUNT, Math.round(rawCount)))
        : 80;
      if (params.spread !== undefined) {
        const rawSpread = Number(params.spread);
        params.spread = Number.isFinite(rawSpread)
          ? Math.max(1, Math.min(MAX_PARTICLE_SPREAD, rawSpread))
          : 24;
      }
    }

    budgeted.push({ ...step, params });
  }

  return budgeted;
}

export function sanitizeStage1Output(rawStage1, originalWish) {
  const parsed = parseJsonResponse(rawStage1);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

  const openingCandidate =
    typeof parsed.opening_line === 'string' && parsed.opening_line.trim()
      ? parsed.opening_line
      : typeof parsed.genie_taunt === 'string' && parsed.genie_taunt.trim()
      ? parsed.genie_taunt
      : '';
  const hasExplanation = typeof parsed.loophole_explanation === 'string' && parsed.loophole_explanation.trim().length > 0;
  const hasScript = typeof parsed.animation_script === 'string' && parsed.animation_script.trim().length > 0;
  const hasVerdict = (
    typeof parsed.survived === 'boolean' ||
    (typeof parsed.loophole_score === 'number' && Number.isFinite(parsed.loophole_score))
  );
  if (!hasVerdict || !openingCandidate) return null;

  let survived;
  let score;
  if (typeof parsed.survived === 'boolean') {
    survived = parsed.survived;
    score = reconcileScoreWithSurvival(survived, parsed.loophole_score);
  } else {
    score = Math.max(0, Math.min(100, Math.round(parsed.loophole_score)));
    survived = score >= 50;
  }

  const rawAnim = parsed.anim_style ?? parsed.deformation ?? parsed.sprite_anim;
  const normalizedAnim = normalizeSpriteDeformation(rawAnim);

  const openingLine = clampDialogueText(openingCandidate);
  const aftermathLine = clampDialogueText(
    typeof parsed.aftermath_line === 'string' && parsed.aftermath_line.trim()
      ? parsed.aftermath_line
      : ''
  );
  const clampedExplanation = clampDialogueText(
    hasExplanation ? parsed.loophole_explanation : openingLine
  );

  return {
    survived,
    outcome_mode: normalizeOutcomeMode(parsed.outcome_mode, survived),
    is_true_ending: Boolean(survived && parsed.is_true_ending),
    loophole_score: score,
    genie_taunt: openingLine,
    opening_line: openingLine,
    aftermath_line: aftermathLine,
    loophole_explanation: clampedExplanation,
    voice_pitch: typeof parsed.voice_pitch === 'number' ? Math.max(0.5, Math.min(1.8, parsed.voice_pitch)) : 1.0,
    prop_visual_spec: typeof parsed.prop_visual_spec === 'string' && parsed.prop_visual_spec.trim()
      ? parsed.prop_visual_spec.trim()
      : String(originalWish || '').trim(),
    anim_style: normalizedAnim || 'PULSE_GLOW',
    animation_script: hasScript ? parsed.animation_script.trim() : ''
  };
}

export function normalizeChoreographySteps(rawTimeline) {
  if (!Array.isArray(rawTimeline)) return [];
  const flattened = [];
  rawTimeline.forEach((step, idx) => {
    if (!step || typeof step !== 'object') return;
    const baseTime = typeof step.time_ms === 'number' && Number.isFinite(step.time_ms)
      ? step.time_ms
      : idx * 350;
    const nested = Array.isArray(step.actions)
      ? step.actions
      : (Array.isArray(step.events) ? step.events : null);
    if (nested && !(step.verb || step.action)) {
      nested.forEach((sub) => {
        if (sub && typeof sub === 'object') {
          flattened.push({
            ...sub,
            time_ms: typeof sub.time_ms === 'number' && Number.isFinite(sub.time_ms) ? sub.time_ms : baseTime
          });
        }
      });
    } else {
      flattened.push({ ...step, time_ms: baseTime });
    }
  });

  const normalized = flattened
    .map((step, idx) => {
      const rawVerb = step?.verb ?? step?.action ?? step?.event;
      if (!step || typeof rawVerb !== 'string') return null;
      const verb = rawVerb.trim().toUpperCase();
      if (!VALID_CHOREOGRAPHY_VERBS.has(verb)) return null;
      let params;
      if (step.params && typeof step.params === 'object') {
        params = { ...step.params };
      } else {
        params = {};
        for (const [k, v] of Object.entries(step)) {
          if (k !== 'verb' && k !== 'action' && k !== 'event' && k !== 'time_ms' && k !== 'params' && k !== 'actions' && k !== 'events') {
            params[k] = v;
          }
        }
      }
      if (verb === 'WORLD_MODIFIER' && !params.modifier && params.type) {
        params.modifier = params.type;
      }
      if (verb === 'EMIT_PARTICLES' && !params.type && params.particle_type) {
        params.type = params.particle_type;
      }
      const rawAnim = params.anim_style ?? params.deformation ?? params.sprite_anim;
      if (rawAnim !== undefined) {
        const isNone = typeof rawAnim === 'string' && /^(NONE|STATIC)$/i.test(rawAnim.trim());
        const cleanAnim = isNone ? 'NONE' : normalizeSpriteDeformation(rawAnim);
        if (cleanAnim) {
          params.anim_style = cleanAnim;
        } else {
          delete params.anim_style;
        }
      }
      const rawTime = typeof step.time_ms === 'number' && Number.isFinite(step.time_ms)
        ? step.time_ms
        : idx * 350;
      return {
        time_ms: Math.max(0, Math.min(4500, Math.round(rawTime))),
        verb,
        params
      };
    })
    .filter(Boolean);

  return clampTimelineBudget(normalized);
}

/**
 * Preserves the AI's choreography without injecting canned lethal/celebration beats.
 * Only enforces non-lethal safety rules when survived === true and sorts chronologically.
 */
export function validateAndRepairChoreography(rawTimeline = [], options = {}) {
  const { survived = true } = options;
  let timeline = Array.isArray(rawTimeline) ? [...rawTimeline] : [];

  if (survived) {
    timeline = enforceNonLethalTimeline(timeline);
  }

  return timeline.sort((a, b) => (Number(a.time_ms) || 0) - (Number(b.time_ms) || 0));
}

function hasExplicitVisualSpec(rawSpec) {
  if (!rawSpec || typeof rawSpec !== 'object') return false;
  return Boolean(rawSpec.archetype || (Array.isArray(rawSpec.draw_ops) && rawSpec.draw_ops.length > 0));
}

function hasRenderableCustomProp(cp) {
  if (!cp || typeof cp !== 'object') return false;
  return Boolean((Array.isArray(cp.matrix) && cp.matrix.length > 0) || hasExplicitVisualSpec(cp.visual_spec));
}

function sanitizeCustomPropDef(cp, survived) {
  if (!cp || typeof cp !== 'object') return null;
  const hasMatrixInput = Array.isArray(cp.matrix) && cp.matrix.length > 0;
  const explicitSpec = hasExplicitVisualSpec(cp.visual_spec);
  if (!hasMatrixInput && !explicitSpec) return null;

  const rawScale = typeof cp.scale === 'number' ? Math.max(1.5, Math.min(6, cp.scale)) : 4.0;
  const rawMass = typeof cp.mass === 'number' ? Math.max(1, Math.min(999, cp.mass)) : (survived ? 45 : 380);
  const rawAnim = cp.anim_style ?? cp.deformation ?? cp.sprite_anim;
  const isExplicitNone = typeof rawAnim === 'string' && /^(NONE|STATIC)$/i.test(rawAnim.trim());
  const sanitizedAnimStyle = isExplicitNone ? 'NONE' : normalizeSpriteDeformation(rawAnim);
  const sanitizedVisualSpec = sanitizeVisualSpec(cp.visual_spec, cp.name || '');

  if (!hasMatrixInput) {
    if (!sanitizedVisualSpec) return null;
    return {
      name: String(cp.name || 'CUSTOM_PROP').toUpperCase(),
      width: 16,
      height: 16,
      scale: rawScale,
      mass: rawMass,
      restitution: typeof cp.restitution === 'number' ? Math.max(0, Math.min(0.95, cp.restitution)) : 0.2,
      ...(sanitizedAnimStyle ? { anim_style: sanitizedAnimStyle } : {}),
      visual_spec: sanitizedVisualSpec
    };
  }

  const palette = { '.': null };
  if (cp.palette && typeof cp.palette === 'object') {
    for (const [key, val] of Object.entries(cp.palette)) {
      if (!key || key === '.') continue;
      const trimmedKey = String(key).trim();
      if (trimmedKey === '.') continue;
      const ch = Array.from(trimmedKey || String(key))[0];
      if (!ch || ch === '.') continue;
      if (val === null) {
        palette[ch] = null;
      } else {
        const colorStr = typeof val === 'string' ? val.trim() : '';
        palette[ch] = HEX_COLOR_RE.test(colorStr) ? colorStr : '#ffd166';
      }
    }
  }

  const allowedChars = new Set(Object.keys(palette));
  const hasVisibleColor = Object.values(palette).some((v) => v !== null);
  if (!hasVisibleColor) {
    if (explicitSpec && sanitizedVisualSpec) {
      return {
        name: String(cp.name || 'CUSTOM_PROP').toUpperCase(),
        width: 16,
        height: 16,
        scale: rawScale,
        mass: rawMass,
        restitution: typeof cp.restitution === 'number' ? Math.max(0, Math.min(0.95, cp.restitution)) : 0.2,
        ...(sanitizedAnimStyle ? { anim_style: sanitizedAnimStyle } : {}),
        visual_spec: sanitizedVisualSpec
      };
    }
    return null;
  }

  const sanitizeMatrixRows = (rawRows) => {
    const rows = rawRows.slice(0, 16).map((row) => {
      const sanitizedRow = Array.from(String(row || ''))
        .slice(0, 16)
        .map((ch) => (allowedChars.has(ch) ? ch : '.'))
        .join('');
      return sanitizedRow.padEnd(16, '.');
    });
    while (rows.length < 16) rows.push('................');
    return rows;
  };

  const fixedMatrix = sanitizeMatrixRows(cp.matrix);
  const visiblePixelCount = fixedMatrix.reduce(
    (acc, row) => acc + Array.from(row).filter((ch) => ch !== '.').length,
    0
  );
  if (visiblePixelCount < 4) {
    if (explicitSpec && sanitizedVisualSpec) {
      return {
        name: String(cp.name || 'CUSTOM_PROP').toUpperCase(),
        width: 16,
        height: 16,
        scale: rawScale,
        mass: rawMass,
        restitution: typeof cp.restitution === 'number' ? Math.max(0, Math.min(0.95, cp.restitution)) : 0.2,
        ...(sanitizedAnimStyle ? { anim_style: sanitizedAnimStyle } : {}),
        visual_spec: sanitizedVisualSpec
      };
    }
    return null;
  }

  const fixedMatrixFrame2 = Array.isArray(cp.matrix_frame2) && cp.matrix_frame2.length > 0
    ? sanitizeMatrixRows(cp.matrix_frame2)
    : null;

  const resolvedMatrixFrame2 = fixedMatrixFrame2 || (
    sanitizedAnimStyle !== 'NONE' ? buildSecondAnimationFrame(fixedMatrix) : null
  );

  return {
    name: String(cp.name || 'CUSTOM_PROP').toUpperCase(),
    width: 16,
    height: 16,
    scale: rawScale,
    mass: rawMass,
    restitution: typeof cp.restitution === 'number' ? Math.max(0, Math.min(0.95, cp.restitution)) : 0.2,
    ...(sanitizedAnimStyle ? { anim_style: sanitizedAnimStyle } : {}),
    ...(sanitizedVisualSpec ? { visual_spec: sanitizedVisualSpec } : {}),
    palette,
    matrix: fixedMatrix,
    ...(resolvedMatrixFrame2 ? { matrix_frame2: resolvedMatrixFrame2 } : {})
  };
}

export function sanitizeDirectorSchema(rawText, originalWish) {
  const parsed = parseJsonResponse(rawText);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('LLM Director returned invalid or unparseable JSON.');
  }

  let score;
  let survived;
  if (typeof parsed.survived === 'boolean') {
    survived = parsed.survived;
    score = reconcileScoreWithSurvival(survived, parsed.loophole_score);
  } else if (typeof parsed.loophole_score === 'number' && Number.isFinite(parsed.loophole_score)) {
    score = Math.max(0, Math.min(100, Math.round(parsed.loophole_score)));
    survived = score >= 50;
  } else {
    throw new Error('LLM Director response is missing required "survived" or "loophole_score" verdict.');
  }

  const openingCandidate =
    typeof parsed.opening_line === 'string' && parsed.opening_line.trim()
      ? parsed.opening_line
      : parsed.genie_taunt;
  const genieTaunt = clampDialogueText(openingCandidate);
  if (!genieTaunt) {
    throw new Error('LLM Director response is missing required "genie_taunt" dialogue.');
  }
  const loopholeExplanation = clampDialogueText(
    typeof parsed.loophole_explanation === 'string' && parsed.loophole_explanation.trim()
      ? parsed.loophole_explanation
      : genieTaunt
  );

  const llmTimeline = normalizeChoreographySteps(parsed.choreography_timeline);
  if (llmTimeline.length === 0) {
    throw new Error('LLM Director returned an empty or invalid choreography_timeline.');
  }

  const customProp = sanitizeCustomPropDef(parsed.custom_prop, survived);

  let timeline = llmTimeline.map((step) => {
    if (step.verb === 'SPAWN_OBJECT' && step.params?.custom_prop !== undefined) {
      const sanitizedStepProp = sanitizeCustomPropDef(step.params.custom_prop, survived);
      const nextParams = { ...step.params };
      if (sanitizedStepProp) {
        nextParams.custom_prop = sanitizedStepProp;
      } else {
        delete nextParams.custom_prop;
      }
      return { ...step, params: nextParams };
    }
    return step;
  });

  if (survived) {
    const filtered = enforceNonLethalTimeline(timeline);
    if (filtered.length === 0) {
      throw new Error('LLM Director returned only forbidden lethal steps for a survived scenario.');
    }
    timeline = filtered;
  }

  const missingCustomProp = timeline.some((step) => {
    if (step.verb !== 'SPAWN_OBJECT') return false;
    const rawProp = String(step.params?.prop_type || step.params?.type || 'CUSTOM_PROP').toUpperCase();
    if (rawProp.startsWith('TETRIS_')) return false;
    return !hasRenderableCustomProp(customProp) && !hasRenderableCustomProp(step.params?.custom_prop);
  });
  if (missingCustomProp) {
    throw new Error('LLM Director used SPAWN_OBJECT without a valid 16x16 custom_prop matrix/palette or visual_spec.');
  }

  const aftermathLine = clampDialogueText(
    typeof parsed.aftermath_line === 'string' && parsed.aftermath_line.trim()
      ? parsed.aftermath_line
      : ''
  );

  return {
    wishText: originalWish,
    survived,
    outcome_mode: normalizeOutcomeMode(parsed.outcome_mode, survived),
    is_true_ending: Boolean(survived && parsed.is_true_ending),
    loophole_score: score,
    genie_taunt: genieTaunt,
    opening_line: genieTaunt,
    aftermath_line: aftermathLine,
    loophole_explanation: loopholeExplanation,
    voice_pitch: typeof parsed.voice_pitch === 'number' ? Math.max(0.5, Math.min(1.8, parsed.voice_pitch)) : 1.0,
    custom_prop: customProp,
    choreography_timeline: timeline
  };
}
