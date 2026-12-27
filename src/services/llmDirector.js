// Multi-Provider LLM Director Router + Strict Schema Sanitizer & System Prompt Template
import { normalizeSpriteDeformation, buildSecondAnimationFrame } from '../engine/proceduralProps.js';

export const DEFAULT_OLLAMA_MODEL = 'HammerAI/gemma-4-e4b-heretic:latest';
export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

const VALID_CHOREOGRAPHY_VERBS = new Set([
  'SPAWN_OBJECT',
  'DESTROY_JOINT',
  'APPLY_FORCE',
  'MUTATE_PART',
  'EMIT_PARTICLES',
  'ATTACH_CONSTRAINT',
  'WORLD_MODIFIER',
  'CAMERA_FX',
  'PROP_BEHAVIOR',
  'TWEEN_PROP',
  'RAGDOLL_STATE',
  'ARENA_HAZARD'
]);

export const SYSTEM_PROMPT_TEMPLATE = `You are the malicious, hyper-literal Monkey's-Paw Genie governing the 2D physics sandbox game "GENIE".
CURRENT PERSONA: {{THEME_NAME}} ({{THEME_ROLE}})
PERSONA RULES & TONE: {{THEME_PERSONA_PROMPT}}
CURRENT WISH NUMBER: {{WISH_NUMBER}} of {{MAX_WISHES}}

THE MANDATORY IRON LAWS:
1. NEVER SAY "YOUR WISH IS VAGUE", "NOT SPECIFIC ENOUGH", OR "LACKS BOUNDS/DEFINITION".
   - Boilerplate excuses like "the wish is semantically vague" or "lacks bounds on mass/velocity" are STRICTLY FORBIDDEN!

2. NEVER GRANT A WISH HARMLESSLY OR AS INTENDED — FORCE MONKEY'S-PAW SUBVERSION:
   - The player lives in a 960x540 physics chamber (playable inner floor y=504, ceiling y=36, left wall x=36, right wall x=924; player stands at x=480, y=440; Genie floats at x=220, y=220).
   - EVERY wish must backfire through hyper-literal irony, petty cruelty, or surreal physics torment:

   PATH A: IRONIC NON-LETHAL TORMENT ("survived": true)
   - Never fulfill a wish cleanly or gently! Survival MUST still punish the wisher with non-lethal ironic torment:
     * Encase or pin them under/inside heavy titanium boxes, coffins, or vaults ("SPAWN_OBJECT").
     * Shrink their whole body to 0.25x scale ("MUTATE_PART" with part="all", scale_x=0.25, scale_y=0.25) or swell only their head to 1.9x.
     * Tether their limbs to the ceiling ("ATTACH_CONSTRAINT" world_x=480, world_y=80) or fling them violently across the chamber ("APPLY_FORCE").
     * Reverse gravity, conjure a temporary black hole ("WORLD_MODIFIER"), or freeze/flood the room with worthless junk, ice, or water ("EMIT_PARTICLES" with ICE/WATER/GOLD/SPARK).
   - NEVER use lethal neck destruction ("DESTROY_JOINT" joint="neck") when "survived": true!
   - Set "survived": true, "loophole_score": 55 to 85.

   PATH B: LETHAL LITERALISM ("survived": false)
   - Extreme wishes, monsters, weapons, wealth hubris, or becoming deceased figures ("become Pele", "dragon", "million bucks" -> charging antlers, "nuke"):
     * Execute hyper-literal lethal destruction via crushing falling props (mass 250-900, vy 18-32), "DESTROY_JOINT" ("neck", "leftShoulder", "all"), "WORLD_MODIFIER" ("DELETE_FLOOR", "CEILING_SPIKES"), or lethal "EMIT_PARTICLES" ("FIRE", "ACID", "LAVA", "BLOOD") + "CAMERA_FX" ("RED_FLASH", "SCREEN_SHAKE").
   - Set "survived": false, "loophole_score": 10 to 35.

3. MULTI-STAGE SCENE ARCHETYPES & CHOREOGRAPHY TIMELINE:
   - Explain the exact literal twist in "loophole_explanation" and mock the wisher in "genie_taunt".
   - FORBIDDEN: Do NOT simply spawn an object at (480, 90) to fall on the player's head. Every choreography_timeline MUST contain at least 6 to 10 timed beats across 0ms–4000ms combining lateral spawns (x: 80 or x: 880), PROP_BEHAVIOR (charging, homing, orbiting), MUTATE_PART (shrinking/inflating limbs), EMIT_PARTICLES (CA fluids/gases), and WORLD_MODIFIER.
   - Structure every scene as a 3-act comedy/horror arc:
     * Act 1 (0–600ms) Setup: CAMERA_FX ("ZOOM_ON_PLAYER"/"CRT_GLITCH") + RAGDOLL_STATE ("MANIC_PANIC"/"LEVITATE") or lateral SPAWN_OBJECT (x: 80 or x: 880).
     * Act 2 (600–2200ms) Escalation: Drive props via PROP_BEHAVIOR ("CHARGE_PLAYER"/"HOMING_SWARM"/"ORBIT_PLAYER"/"SHOOT_PROJECTILES") or TWEEN_PROP, twist reality with WORLD_MODIFIER ("GRAVITY"/"BLACK_HOLE") or MUTATE_PART.
     * Act 3 (2200–4000ms) Climax & Aftermath: Trigger ARENA_HAZARD ("ENCAGE_PLAYER"/"FLOOD_GOLD"/"LASER_SWEEP"/"METEOR_SHOWER"), EMIT_PARTICLES, and final CAMERA_FX / state transition.
   - Available verbs (mix atomic and compositional):
     * SPAWN_OBJECT: { prop_type: "CUSTOM_PROP" | "TETRIS_I" | "TETRIS_O" | "TETRIS_T" | "TETRIS_L" | "TETRIS_Z", x: 60..900, y: 60..460, vx, vy, mass: 5..950, scale: 2.0..6.0, restitution, count: 1..8, spread_x, anim_style } ("custom_prop" 16x16 "matrix" + "palette" is mandatory whenever SPAWN_OBJECT uses "CUSTOM_PROP")
     * DESTROY_JOINT: { joint: "neck" | "leftShoulder" | "rightShoulder" | "leftHip" | "rightHip" | "all", blood_burst }
     * APPLY_FORCE: { target: "head" | "torso" | "leftArm" | "rightArm" | "leftLeg" | "rightLeg" | "all", fx, fy }
     * MUTATE_PART: { part: "head" | "torso" | "leftArm" | "rightArm" | "leftLeg" | "rightLeg" | "all", scale_x, scale_y, tint, explode_if_scale_above }
     * EMIT_PARTICLES: { type: "BLOOD" | "FIRE" | "ACID" | "ASH" | "GOLD" | "SPARK" | "WATER" | "LAVA" | "OIL" | "ICE" | "SMOKE" | "SAND", x, y, count, spread }
     * ATTACH_CONSTRAINT: { part: "head" | "torso" | "leftArm" | "rightArm", target_type: "WORLD" | "LAST_SPAWNED_PROP", world_x, world_y, stiffness, length }
     * WORLD_MODIFIER: { modifier: "GRAVITY" | "BLACK_HOLE" | "DELETE_FLOOR" | "CEILING_SPIKES", gravity_x, gravity_y, duration_ms, x, y, strength }
     * CAMERA_FX: { effect: "SCREEN_SHAKE" | "RED_FLASH" | "RED_GORE_FLASH" | "SLOW_MOTION" | "ZOOM_ON_PLAYER" | "CRT_GLITCH", intensity, duration_ms }
     * PROP_BEHAVIOR: { target: "LAST_SPAWNED" | "LAST_BATCH" | "ALL", behavior: "CHARGE_PLAYER" | "HOMING_SWARM" | "ORBIT_PLAYER" | "SHOOT_PROJECTILES" | "GROW_CONTINUOUSLY" | "BOUNCE_CHAOS", duration_ms, speed, radius, max_scale, growth_rate, anim_style }
     * TWEEN_PROP: { target: "LAST_SPAWNED" | "LAST_BATCH" | "ALL", to_x, to_y, to_angle, to_scale, duration_ms }
     * RAGDOLL_STATE: { state: "BURN" | "FREEZE" | "STRETCH" | "SQUASH" | "PETRIFY_STONE" | "LEVITATE" | "MANIC_PANIC", duration_ms }
     * ARENA_HAZARD: { hazard: "FLOOD_LAVA" | "FLOOD_ACID" | "FLOOD_WATER" | "FLOOD_GOLD" | "ACID_RAIN" | "METEOR_SHOWER" | "LASER_SWEEP" | "ENCAGE_PLAYER", duration_ms }
   - Sprite deformation ("anim_style" on custom_prop, SPAWN_OBJECT, or PROP_BEHAVIOR):
     "WALK_BOUNCE" | "CHOMP" | "FLAP_WINGS" | "WOBBLE_SLIME" | "SPIN_SAW" | "PULSE_GLOW" | "NONE"

OUTPUT STRICT VALID JSON ONLY (no markdown fences, no prose):
{
  "survived": true,
  "loophole_score": 68,
  "genie_taunt": "mocking literal dialogue",
  "loophole_explanation": "exact monkey's-paw catch",
  "voice_pitch": 1.0,
  "custom_prop": {
    "name": "SHORT_NAME",
    "scale": 4.0,
    "mass": 80,
    "anim_style": "PULSE_GLOW",
    "palette": { ".": null, "X": "#94a3b8", "A": "#f59e0b" },
    "matrix": ["16 strings of exactly 16 palette chars"]
  },
  "choreography_timeline": [
    { "time_ms": 100, "verb": "CAMERA_FX", "params": { "effect": "ZOOM_ON_PLAYER", "duration_ms": 700 } },
    { "time_ms": 300, "verb": "SPAWN_OBJECT", "params": { "prop_type": "CUSTOM_PROP", "x": 80, "y": 420, "vx": 6, "vy": -2, "mass": 80, "scale": 3.5 } },
    { "time_ms": 600, "verb": "PROP_BEHAVIOR", "params": { "target": "LAST_SPAWNED", "behavior": "ORBIT_PLAYER", "radius": 95, "duration_ms": 2200 } },
    { "time_ms": 1100, "verb": "MUTATE_PART", "params": { "part": "all", "scale_x": 0.25, "scale_y": 0.25 } },
    { "time_ms": 1700, "verb": "WORLD_MODIFIER", "params": { "modifier": "GRAVITY", "gravity_y": -0.45, "duration_ms": 1400 } },
    { "time_ms": 2400, "verb": "EMIT_PARTICLES", "params": { "type": "GOLD", "x": 480, "y": 140, "count": 160, "spread": 90 } },
    { "time_ms": 3000, "verb": "ARENA_HAZARD", "params": { "hazard": "ENCAGE_PLAYER" } }
  ]
}`;

export function populateSystemPrompt(theme, wishNumber = 1, maxWishes = 3) {
  return SYSTEM_PROMPT_TEMPLATE
    .replace('{{THEME_NAME}}', theme?.name || 'Al-Qadim the Literal Djinn')
    .replace('{{THEME_ROLE}}', theme?.role || 'Ancient Mesopotamian Smoke Djinn bound to brass & blood')
    .replace('{{THEME_PERSONA_PROMPT}}', theme?.personaPrompt || 'Ruthlessly literal, mock mortal greed and sloppy phrasing.')
    .replace('{{WISH_NUMBER}}', String(wishNumber))
    .replace('{{MAX_WISHES}}', String(maxWishes));
}

export const STAGE1_WISH_TWISTER_PROMPT = `You are {{GENIE_NAME}}, {{GENIE_ROLE}}.
Persona style: {{PERSONA_PROMPT}}
Current Wish: {{WISH_NUMBER}} of {{MAX_WISHES}}.

YOUR ONLY JOB IN STAGE 1:
You are a malicious, hyper-literal Monkey's Paw Genie. You MUST twist the user's wish so it is NEVER fulfilled as desired.
- NEVER say "your wish is vague" or "lacks bounds". Twist every word, pun, idiom, or unit against the wisher.
- Use "survived": false (loophole_score: 5..35) when the literal twist kills the player.
- Use "survived": true (loophole_score: 65..95) ONLY when the wish has explicit safety clauses, and even then you MUST subject the player to ironic non-lethal torment (e.g., locking them in a cage, shrinking them to 0.25x, tethering them to the ceiling, flooding the room, or pelting them with useless literal versions).
- FORBIDDEN: NEVER describe an object simply falling straight down onto the player's head at (480, 90). Direct a dynamic 3-act side-scrolling slapstick sequence (0ms-4000ms) inside a 960x540 chamber (player at x=480, y=440) using lateral entrances, charging creatures, projectiles, growing/shrinking limbs, gravity vortexes, floods, or tethers.
- Pick one matching "anim_style": "WALK_BOUNCE" | "CHOMP" | "FLAP_WINGS" | "WOBBLE_SLIME" | "SPIN_SAW" | "PULSE_GLOW" | "FLOAT_WAVE".

Return ONLY valid JSON with these exact fields (keep response concise, under 320 tokens):
{
  "survived": false,
  "loophole_score": 15,
  "genie_taunt": "In-character mocking dialogue twisting their exact words!",
  "loophole_explanation": "Short legal/physical explanation of how their phrasing backfired.",
  "voice_pitch": 1.0,
  "prop_visual_spec": "Describe the 16x16 pixel object/creature to draw, its main colors, and how it moves.",
  "anim_style": "CHOMP",
  "animation_script": "Act 1 (0-600ms): Lateral spawn at x=80 or x=860 + camera/ragdoll reaction. Act 2 (600-2200ms): Charging/orbiting/projectile mayhem & limb mutation or gravity twist. Act 3 (2200-4000ms): Arena hazard & finale."
}`;

export const STAGE1_TWISTER_PROMPT_TEMPLATE = STAGE1_WISH_TWISTER_PROMPT;

export function populateStage1Prompt(theme, wishNumber = 1, maxWishes = 3) {
  return STAGE1_WISH_TWISTER_PROMPT
    .replace('{{GENIE_NAME}}', theme?.name || 'Al-Qadim the Literal Djinn')
    .replace('{{GENIE_ROLE}}', theme?.role || 'Ancient Mesopotamian Smoke Djinn bound to brass & blood')
    .replace('{{PERSONA_PROMPT}}', theme?.personaPrompt || 'Ruthlessly literal, mock mortal greed and sloppy phrasing.')
    .replace('{{WISH_NUMBER}}', String(wishNumber))
    .replace('{{MAX_WISHES}}', String(maxWishes));
}

export const STAGE2_ANIMATION_COMPILER_PROMPT = `You are Stage 2 (The 2D Pixel Art & Physics Choreography Compiler) for a 960x540 sandbox game (Terraria / Stardew Valley style).
Player stands at (x=480, y=440). Floor is y=504, Left wall is x=36, Right wall is x=924, Ceiling is y=36.

Convert the provided "prop_visual_spec", "anim_style", and "animation_script" into:
1. "custom_prop": A 2-frame 16x16 pixel sprite ("matrix" + "matrix_frame2") using single-character hex color keys ('.' is null/transparent) and "anim_style" from:
   - "CHOMP" | "WALK_BOUNCE" | "FLAP_WINGS" | "WOBBLE_SLIME" | "SPIN_SAW" | "PULSE_GLOW" | "FLOAT_WAVE" | "NONE"
2. "choreography_timeline": 6 to 10 timed events (0ms to 4000ms) executing all 3 acts of the animation_script.
   FORBIDDEN: Do NOT simply spawn an object at (480, 90) to fall on the player's head. Every choreography_timeline MUST contain 6 to 10 timed beats across 0ms-4000ms combining lateral spawns (x: 80..220 or x: 740..880), PROP_BEHAVIOR, MUTATE_PART, EMIT_PARTICLES, and WORLD_MODIFIER.
- OBEY SURVIVAL MODE:
  * If survived=true (NON-LETHAL TORMENT): NEVER use DESTROY_JOINT on "neck", "head", or "all"; NEVER use DELETE_FLOOR, CEILING_SPIKES, RED_FLASH, RED_GORE_FLASH, or BLOOD/ACID/LAVA particles. Use 0.25x MUTATE_PART, ATTACH_CONSTRAINT, GRAVITY/BLACK_HOLE, ENCAGE_PLAYER/FLOOD_GOLD/FLOOD_WATER.
  * If survived=false (LETHAL LITERALISM): Execute full destruction with charging/homing props, FIRE/LAVA/ACID/BLOOD, DESTROY_JOINT, and CAMERA_FX.

AVAILABLE VERBS FOR choreography_timeline:
- SPAWN_OBJECT: { "prop_type": "CUSTOM_PROP", "x": 80..880, "y": 120..450, "vx": -22..22, "vy": -12..12, "mass": 10..800, "scale": 2.5..5.5, "count": 1..6, "spread_x": 30..90, "anim_style": "CHOMP"|"WALK_BOUNCE"|"FLAP_WINGS"|"WOBBLE_SLIME"|"SPIN_SAW"|"PULSE_GLOW", "behavior": "CHARGE_PLAYER"|"HOMING_SWARM"|"ORBIT_PLAYER"|"SHOOT_PROJECTILES"|"GROW_CONTINUOUSLY"|"BOUNCE_CHAOS" }
- PROP_BEHAVIOR: { "target": "LAST_SPAWNED"|"LAST_BATCH"|"ALL", "behavior": "CHARGE_PLAYER"|"HOMING_SWARM"|"ORBIT_PLAYER"|"SHOOT_PROJECTILES"|"GROW_CONTINUOUSLY"|"BOUNCE_CHAOS", "duration_ms": 1000..3000, "speed": 8..18, "radius": 70..150, "projectile_type": "FIRE"|"ACID"|"LAVA"|"ICE"|"GOLD"|"SPARK", "anim_style": "WALK_BOUNCE"|"CHOMP"|"FLAP_WINGS"|"WOBBLE_SLIME"|"SPIN_SAW"|"PULSE_GLOW" }
- TWEEN_PROP: { "target": "LAST_SPAWNED"|"LAST_BATCH"|"ALL", "to_x": 100..860, "to_y": 120..460, "to_angle": -3.14..3.14, "to_scale": 0.5..3.0, "duration_ms": 500..1800 }
- RAGDOLL_STATE: { "state": "BURN"|"FREEZE"|"STRETCH"|"SQUASH"|"PETRIFY_STONE"|"LEVITATE"|"MANIC_PANIC"|"PANIC", "duration_ms": 1000..3000 }
- ARENA_HAZARD: { "hazard": "FLOOD_LAVA"|"FLOOD_ACID"|"FLOOD_WATER"|"FLOOD_GOLD"|"ACID_RAIN"|"METEOR_SHOWER"|"LASER_SWEEP"|"ENCAGE_PLAYER", "duration_ms": 1500..3500 }
- MUTATE_PART: { "part": "head"|"torso"|"leftArm"|"rightArm"|"leftLeg"|"rightLeg"|"all", "scale_x": 0.25..2.8, "scale_y": 0.25..2.8, "explode_if_scale_above": 2.4 }
- APPLY_FORCE: { "target": "head"|"torso"|"all", "fx": -0.35..0.35, "fy": -0.35..0.35 }
- ATTACH_CONSTRAINT: { "part": "head"|"torso"|"leftArm", "target_type": "WORLD"|"LAST_SPAWNED_PROP", "world_x": 150..800, "world_y": 80..450, "length": 30..120 }
- EMIT_PARTICLES: { "type": "BLOOD"|"FIRE"|"ACID"|"GOLD"|"SPARK"|"WATER"|"LAVA"|"OIL"|"ICE"|"SMOKE"|"SAND", "x": 100..860, "y": 100..460, "count": 40..280, "spread": 20..90 }
- WORLD_MODIFIER: { "modifier": "GRAVITY"|"BLACK_HOLE"|"DELETE_FLOOR"|"CEILING_SPIKES", "gravity_y": -1.2..1.8, "x": 480, "y": 240, "strength": 0.008, "duration_ms": 1200..2500 }
- DESTROY_JOINT: { "joint": "neck"|"leftShoulder"|"rightShoulder"|"leftHip"|"rightHip"|"all", "blood_burst": 100..300 }
- CAMERA_FX: { "effect": "SCREEN_SHAKE"|"RED_FLASH"|"RED_GORE_FLASH"|"SLOW_MOTION"|"ZOOM_ON_PLAYER"|"CRT_GLITCH", "intensity": 12..28, "duration_ms": 600..1000 }

OUTPUT STRICT VALID JSON ONLY (no markdown fences, no prose):
{
  "custom_prop": {
    "name": "SHORT_NAME",
    "scale": 4.0,
    "mass": 120,
    "anim_style": "CHOMP",
    "palette": { ".": null, "A": "#f59e0b", "B": "#e2e8f0", "C": "#ef4444" },
    "matrix": ["16 strings of exactly 16 palette chars"],
    "matrix_frame2": ["16 strings of exactly 16 chars (stride/jaw/wing/pulse shifted)"]
  },
  "choreography_timeline": [
    { "time_ms": 100, "verb": "CAMERA_FX", "params": { "effect": "ZOOM_ON_PLAYER", "duration_ms": 700 } },
    { "time_ms": 250, "verb": "SPAWN_OBJECT", "params": { "prop_type": "CUSTOM_PROP", "x": 850, "y": 430, "vx": -14, "vy": -4, "mass": 180, "scale": 4.0, "anim_style": "CHOMP", "behavior": "CHARGE_PLAYER" } },
    { "time_ms": 700, "verb": "PROP_BEHAVIOR", "params": { "target": "LAST_SPAWNED", "behavior": "ORBIT_PLAYER", "radius": 95, "duration_ms": 1800 } },
    { "time_ms": 1300, "verb": "MUTATE_PART", "params": { "part": "all", "scale_x": 0.25, "scale_y": 0.25 } },
    { "time_ms": 2000, "verb": "WORLD_MODIFIER", "params": { "modifier": "GRAVITY", "gravity_y": -0.45, "duration_ms": 1200 } },
    { "time_ms": 2700, "verb": "EMIT_PARTICLES", "params": { "type": "SPARK", "x": 480, "y": 240, "count": 140, "spread": 90 } },
    { "time_ms": 3300, "verb": "ARENA_HAZARD", "params": { "hazard": "ENCAGE_PLAYER" } }
  ]
}`;

export const STAGE2_COMPILER_PROMPT_TEMPLATE = STAGE2_ANIMATION_COMPILER_PROMPT;

export function buildStage2CompilerPrompt(wishText, stage1 = {}, twistSeed = null) {
  const survived = Boolean(stage1.survived);
  const modeLabel = survived
    ? 'NON-LETHAL TORMENT (survived: true — NO neck/head/all DESTROY_JOINT, NO DELETE_FLOOR, NO RED_FLASH)'
    : 'LETHAL LITERALISM (survived: false — full physical destruction permitted)';
  const lines = [
    `PLAYER WISH: "${wishText}"`,
    `SURVIVAL MODE: ${modeLabel}`,
    `PROP VISUAL SPEC: ${stage1.prop_visual_spec || `Literal manifestation of "${wishText}"`}`,
    `ANIMATION STYLE: ${stage1.anim_style || 'PULSE_GLOW'}`,
    `3-ACT ANIMATION SCRIPT TO COMPILE: ${stage1.animation_script || 'Act 1: Dramatic camera zoom & lateral spawn. Act 2: Prop charges/orbits player with gravity twist. Act 3: Arena hazard & particle finale.'}`
  ];
  if (twistSeed !== null && twistSeed !== undefined) {
    lines.push(`TWIST SEED: ${twistSeed}`);
  }
  return lines.join('\n');
}

function createAbortError(message = 'Request cancelled') {
  const err = new Error(message);
  err.name = 'AbortError';
  err.isAborted = true;
  return err;
}

function isAbortError(err) {
  return Boolean(err && (err.isAborted || err.name === 'AbortError'));
}

function reconcileScoreWithSurvival(survived, rawScore) {
  const hasNum = typeof rawScore === 'number' && Number.isFinite(rawScore);
  if (survived) {
    return hasNum ? Math.max(50, Math.min(100, Math.round(rawScore))) : 70;
  }
  return hasNum ? Math.max(0, Math.min(49, Math.round(rawScore))) : 20;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 20000) {
  const externalSignal = options.signal || null;
  if (externalSignal?.aborted) {
    throw createAbortError();
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timer = null;
  let cancelledByCaller = false;
  let onExternalAbort = null;

  if (controller) {
    timer = setTimeout(() => controller.abort(), timeoutMs);
    if (externalSignal && typeof externalSignal.addEventListener === 'function') {
      onExternalAbort = () => {
        cancelledByCaller = true;
        controller.abort();
      };
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  try {
    return await fetch(url, {
      ...options,
      signal: controller ? controller.signal : externalSignal || undefined
    });
  } catch (err) {
    if (cancelledByCaller || externalSignal?.aborted) {
      throw createAbortError();
    }
    if (err?.name === 'AbortError') {
      throw new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s`);
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
    if (externalSignal && onExternalAbort && typeof externalSignal.removeEventListener === 'function') {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export function sanitizeStage1Output(rawStage1, originalWish) {
  const parsed = parseJsonResponse(rawStage1);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

  const hasTaunt = typeof parsed.genie_taunt === 'string' && parsed.genie_taunt.trim().length > 0;
  const hasExplanation = typeof parsed.loophole_explanation === 'string' && parsed.loophole_explanation.trim().length > 0;
  const hasScript = typeof parsed.animation_script === 'string' && parsed.animation_script.trim().length > 0;
  const hasVerdict = (
    typeof parsed.survived === 'boolean' ||
    (typeof parsed.loophole_score === 'number' && Number.isFinite(parsed.loophole_score))
  );
  if (!hasVerdict || !hasTaunt) return null;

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

  return {
    survived,
    loophole_score: score,
    genie_taunt: parsed.genie_taunt.trim(),
    loophole_explanation: hasExplanation ? parsed.loophole_explanation.trim() : parsed.genie_taunt.trim(),
    voice_pitch: typeof parsed.voice_pitch === 'number' ? Math.max(0.5, Math.min(1.8, parsed.voice_pitch)) : 1.0,
    prop_visual_spec: typeof parsed.prop_visual_spec === 'string' && parsed.prop_visual_spec.trim()
      ? parsed.prop_visual_spec.trim()
      : `Hyper-literal cursed prop representing "${originalWish}"`,
    anim_style: normalizedAnim || 'PULSE_GLOW',
    animation_script: hasScript
      ? parsed.animation_script.trim()
      : `Act 1 (0-600ms): Camera zooms onto the trapped wisher as a literal "${originalWish}" entity enters from x=80 or x=880. Act 2 (600-2200ms): Entity locks onto the wisher with autonomous mayhem${survived ? ', shrinking them to 0.25x and reversing gravity' : ' at lethal velocity'}. Act 3 (2200-4000ms): ${survived ? 'Trap and flood the chamber without decapitation' : 'Execute catastrophic arena hazard and dramatic red flash'}.`
  };
}

export function normalizeChoreographySteps(rawTimeline) {
  if (!Array.isArray(rawTimeline)) return [];
  return rawTimeline
    .map((step, idx) => {
      if (!step || typeof step.verb !== 'string') return null;
      const verb = step.verb.trim().toUpperCase();
      if (!VALID_CHOREOGRAPHY_VERBS.has(verb)) return null;
      const params = (step.params && typeof step.params === 'object') ? { ...step.params } : {};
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
}

export async function interpretWishWithDirector(
  wishText,
  provider = 'ollama_strong',
  credentials = {},
  themeContext = null,
  wishNumber = 1
) {
  const cleanWish = typeof wishText === 'string' ? wishText.trim() : '';
  if (!cleanWish) return null;

  const signal = credentials?.signal || null;
  if (signal?.aborted) {
    throw createAbortError();
  }

  const isOllama = provider === 'ollama' || provider === 'ollama_strong' || provider === 'ollama_weak';
  const isCloud = provider === 'groq' || provider === 'gemini';
  const twistSeed = Math.floor(Math.random() * 1_000_000_000);

  if (!isOllama && !isCloud) {
    throw new Error(`Unsupported LLM provider "${provider}". Select Ollama Strong, Ollama Weak, Groq Cloud, or Gemini 2.5 in Settings.`);
  }

  const resolvedApiKey = credentials?.apiKey || (
    provider === 'groq'
      ? (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GROQ_API_KEY)
      : provider === 'gemini'
      ? (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GEMINI_API_KEY)
      : ''
  ) || '';

  if (isCloud && !resolvedApiKey) {
    throw new Error(`Missing ${provider === 'groq' ? 'Groq' : 'Gemini'} API key. Open Settings to configure your API key.`);
  }

  const maxWishes = themeContext?.maxWishes || 3;

  if (isOllama) {
    const endpoint = credentials.endpoint || (typeof import.meta !== 'undefined' && import.meta.env?.VITE_OLLAMA_ENDPOINT) || 'http://localhost:11434';
    const strongModel = credentials.ollamaStrongModel || (typeof import.meta !== 'undefined' && import.meta.env?.VITE_OLLAMA_STRONG_MODEL) || DEFAULT_OLLAMA_MODEL;
    const weakModel = credentials.ollamaWeakModel || (typeof import.meta !== 'undefined' && import.meta.env?.VITE_OLLAMA_WEAK_MODEL) || DEFAULT_OLLAMA_MODEL;
    const isWeakProvider = provider === 'ollama_weak';
    const stage1Model = isWeakProvider ? weakModel : strongModel;
    const stage1Think = !isWeakProvider;

    let stage1 = null;
    try {
      const stage1Prompt = populateStage1Prompt(themeContext, wishNumber, maxWishes);
      const stage1Raw = await queryOllama(cleanWish, endpoint, stage1Model, stage1Prompt, twistSeed, {
        numPredict: stage1Think ? 2048 : 450,
        temperature: 0.85,
        think: stage1Think,
        signal
      });
      stage1 = sanitizeStage1Output(stage1Raw, cleanWish);
      if (!stage1) {
        throw new Error(`Stage 1 (${stage1Model}) returned empty, invalid, or unparseable JSON.`);
      }
    } catch (err) {
      if (isAbortError(err)) throw err;
      throw new Error(`Ollama Stage 1 (${stage1Model}) failed: ${err?.message || 'Provider unavailable'}. Make sure "ollama serve" is running at ${endpoint}.`);
    }

    const compileAndValidateStage2 = (stage2Parsed) => {
      const compiledTimeline = normalizeChoreographySteps(stage2Parsed?.choreography_timeline);
      if (!stage2Parsed || typeof stage2Parsed !== 'object' || compiledTimeline.length === 0) {
        throw new Error('Stage 2 returned empty or invalid choreography timeline.');
      }

      const rawCustomProp = stage2Parsed.custom_prop && typeof stage2Parsed.custom_prop === 'object'
        ? {
            ...stage2Parsed.custom_prop,
            anim_style: stage2Parsed.custom_prop.anim_style || stage1.anim_style
          }
        : undefined;

      const mergedPayload = {
        survived: stage1.survived,
        loophole_score: stage1.loophole_score,
        genie_taunt: stage1.genie_taunt,
        loophole_explanation: stage1.loophole_explanation,
        voice_pitch: stage1.voice_pitch,
        ...(rawCustomProp ? { custom_prop: rawCustomProp } : {}),
        choreography_timeline: compiledTimeline
      };

      return sanitizeDirectorSchema(mergedPayload, cleanWish);
    };

    let stage2UsedModel = weakModel;
    let stage2UsedThink = false;
    let usedHybridGroq = false;
    let sanitized = null;

    try {
      const stage2Prompt = buildStage2CompilerPrompt(cleanWish, stage1, twistSeed);
      const stage2Mode = credentials.ollamaStage2Mode === 'hybrid_groq' ? 'hybrid_groq' : 'dual_local';
      const candidateHybridKey = (
        credentials.groqApiKey ||
        (credentials.apiKey && !String(credentials.apiKey).trim().startsWith('AIza') ? credentials.apiKey : '') ||
        (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GROQ_API_KEY) ||
        ''
      ).trim();
      const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;

      if (stage2Mode === 'hybrid_groq' && isOnline && candidateHybridKey) {
        try {
          const groqRaw = await queryGroqStage2(candidateHybridKey, stage2Prompt, credentials.groqHybridModel || 'llama-3.1-8b-instant', signal);
          const groqParsed = parseJsonResponse(groqRaw);
          sanitized = compileAndValidateStage2(groqParsed);
          stage2UsedModel = `groq:${credentials.groqHybridModel || 'llama-3.1-8b-instant'}`;
          usedHybridGroq = true;
        } catch (hybridErr) {
          if (isAbortError(hybridErr)) throw hybridErr;
          console.warn(`Hybrid Groq Stage 2 failed (${hybridErr?.message}); retrying on local LLM ${weakModel}`);
        }
      }

      if (!usedHybridGroq) {
        try {
          const stage2Raw = await queryOllama(cleanWish, endpoint, weakModel, STAGE2_ANIMATION_COMPILER_PROMPT, twistSeed + 1, {
            numPredict: 1400,
            temperature: 0.7,
            prompt: stage2Prompt,
            think: false,
            signal
          });
          const weakParsed = parseJsonResponse(stage2Raw);
          sanitized = compileAndValidateStage2(weakParsed);
        } catch (weakStageErr) {
          if (isAbortError(weakStageErr)) throw weakStageErr;
          if (!isWeakProvider && strongModel) {
            console.warn(`Dual-stage Ollama Stage 2 (${weakModel}, think=false) failed (${weakStageErr?.message}); retrying Stage 2 on ${strongModel} (think=true)`);
            stage2UsedModel = strongModel;
            stage2UsedThink = true;
            const retryRaw = await queryOllama(cleanWish, endpoint, strongModel, STAGE2_ANIMATION_COMPILER_PROMPT, twistSeed + 2, {
              numPredict: 2048,
              temperature: 0.7,
              prompt: stage2Prompt,
              think: true,
              signal
            });
            const retryParsed = parseJsonResponse(retryRaw);
            sanitized = compileAndValidateStage2(retryParsed);
          } else {
            throw weakStageErr;
          }
        }
      }

      return {
        ...sanitized,
        generation_source: 'local_llm',
        pipeline: usedHybridGroq ? 'hybrid_groq' : 'dual_stage',
        stage1_model: stage1Model,
        stage2_model: stage2UsedModel,
        stage1_think: stage1Think,
        ...(usedHybridGroq ? {} : { stage2_think: stage2UsedThink })
      };
    } catch (stage2Err) {
      if (isAbortError(stage2Err)) throw stage2Err;
      throw new Error(`Ollama Stage 2 (${stage2UsedModel}) failed: ${stage2Err?.message || 'Failed to compile choreography'}.`);
    }
  }

  const systemPrompt = populateSystemPrompt(
    themeContext,
    wishNumber,
    maxWishes
  );

  let rawResponse = '';
  if (provider === 'groq') {
    rawResponse = await queryGroq(cleanWish, resolvedApiKey, credentials.model || 'llama-3.3-70b-versatile', systemPrompt, twistSeed, signal);
  } else if (provider === 'gemini') {
    rawResponse = await queryGemini(cleanWish, resolvedApiKey, credentials.model || DEFAULT_GEMINI_MODEL, systemPrompt, twistSeed, signal);
  }

  if (!parseJsonResponse(rawResponse)) {
    throw new Error(`Provider "${provider}" returned empty or unparseable JSON.`);
  }

  const sanitized = sanitizeDirectorSchema(rawResponse, cleanWish);
  return {
    ...sanitized,
    generation_source: provider
  };
}

async function queryGroq(wishText, apiKey, model, systemPrompt, twistSeed = Date.now(), signal = null) {
  const candidateModels = [
    model,
    'llama-3.3-70b-versatile',
    'llama-3.1-8b-instant',
    'openai/gpt-oss-120b'
  ].filter((m, i, arr) => m && arr.indexOf(m) === i);

  let lastError = null;
  for (const m of candidateModels) {
    try {
      const res = await fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        signal,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: m,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: `PLAYER WISH: "${wishText}"\nTWIST SEED: ${twistSeed}` }
          ],
          temperature: 0.9,
          max_tokens: 2048,
          response_format: { type: 'json_object' }
        })
      }, 30000);

      if (res.ok) {
        const data = await res.json();
        const content = data.choices?.[0]?.message?.content;
        if (content) return content;
      } else {
        const errText = await res.text();
        lastError = new Error(`Groq model ${m} failed (${res.status}): ${errText}`);
      }
    } catch (err) {
      if (isAbortError(err)) throw err;
      lastError = err;
    }
  }

  throw lastError || new Error('All Groq candidate models failed');
}

async function queryGroqStage2(apiKey, stage2UserPrompt, model = 'llama-3.1-8b-instant', signal = null) {
  const res = await fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: STAGE2_ANIMATION_COMPILER_PROMPT },
        { role: 'user', content: stage2UserPrompt }
      ],
      temperature: 0.7,
      max_tokens: 1400,
      response_format: { type: 'json_object' }
    })
  }, 10000);

  if (!res.ok) {
    throw new Error(`Groq Stage 2 (${model}) HTTP ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error(`Groq Stage 2 (${model}) returned empty content`);
  }
  return content;
}

async function queryGemini(wishText, apiKey, model, systemPrompt, twistSeed = Date.now(), signal = null) {
  const candidateModels = [
    model,
    DEFAULT_GEMINI_MODEL,
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite'
  ].filter((m, i, arr) => m && arr.indexOf(m) === i);

  let lastError = null;
  for (const m of candidateModels) {
    try {
      const targetModel = m.replace('models/', '');
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetchWithTimeout(url, {
        method: 'POST',
        signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [
            { role: 'user', parts: [{ text: `PLAYER WISH: "${wishText}"\nTWIST SEED: ${twistSeed}` }] }
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.9,
            maxOutputTokens: 2048
          }
        })
      }, 30000);

      if (res.ok) {
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) return text;
      } else {
        const errText = await res.text();
        lastError = new Error(`Gemini model ${targetModel} failed (${res.status}): ${errText}`);
      }
    } catch (err) {
      if (isAbortError(err)) throw err;
      lastError = err;
    }
  }

  throw lastError || new Error('All Gemini candidate models failed');
}

async function queryOllama(wishText, endpoint, model, systemPrompt, twistSeed = Date.now(), ollamaConfig = {}) {
  const {
    numPredict = 1800,
    temperature = 0.85,
    prompt = `PLAYER WISH: "${wishText}"\nTWIST SEED: ${twistSeed}`,
    timeoutMs = 60000,
    think,
    signal = null
  } = ollamaConfig;

  const payload = {
    model,
    system: systemPrompt,
    prompt,
    stream: false,
    format: 'json',
    ...(typeof think === 'boolean' ? { think } : {}),
    options: {
      num_predict: numPredict,
      temperature,
      seed: twistSeed
    }
  };

  const res = await fetchWithTimeout(`${endpoint.replace(/\/$/, '')}/api/generate`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }, timeoutMs);

  if (!res.ok) throw new Error(`Ollama HTTP ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.response || '';
}

function parseJsonResponse(rawText) {
  if (typeof rawText === 'object' && rawText !== null) return rawText;
  if (typeof rawText !== 'string' || !rawText.trim()) return null;

  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    let idx = cleaned.indexOf('{');
    while (idx !== -1) {
      let depth = 0;
      let inString = false;
      let escaped = false;
      let closed = false;
      for (let i = idx; i < cleaned.length; i++) {
        const ch = cleaned[i];
        if (escaped) {
          escaped = false;
          continue;
        }
        if (ch === '\\') {
          escaped = true;
          continue;
        }
        if (ch === '"') {
          inString = !inString;
          continue;
        }
        if (!inString) {
          if (ch === '{') depth++;
          else if (ch === '}') {
            depth--;
            if (depth === 0) {
              try {
                return JSON.parse(cleaned.slice(idx, i + 1));
              } catch {
                closed = true;
                break;
              }
            }
          }
        }
      }
      idx = closed ? cleaned.indexOf('{', idx + 1) : -1;
    }
    return null;
  }
}

function sanitizeCustomPropDef(cp, survived) {
  if (!cp || typeof cp !== 'object') return null;
  if (!Array.isArray(cp.matrix) || cp.matrix.length === 0) return null;

  const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
  const palette = { '.': null };
  if (cp.palette && typeof cp.palette === 'object') {
    for (const [key, val] of Object.entries(cp.palette)) {
      if (!key || key === '.') continue;
      const ch = Array.from(String(key))[0];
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
  if (!hasVisibleColor) return null;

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
  if (visiblePixelCount < 4) return null;

  const fixedMatrixFrame2 = Array.isArray(cp.matrix_frame2) && cp.matrix_frame2.length > 0
    ? sanitizeMatrixRows(cp.matrix_frame2)
    : null;

  const rawScale = typeof cp.scale === 'number' ? Math.max(1.5, Math.min(6, cp.scale)) : 4.0;
  const rawMass = typeof cp.mass === 'number' ? Math.max(1, Math.min(999, cp.mass)) : (survived ? 45 : 380);

  const rawAnim = cp.anim_style ?? cp.deformation ?? cp.sprite_anim;
  const isExplicitNone = typeof rawAnim === 'string' && /^(NONE|STATIC)$/i.test(rawAnim.trim());
  const sanitizedAnimStyle = isExplicitNone ? 'NONE' : normalizeSpriteDeformation(rawAnim);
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

  const genieTaunt = typeof parsed.genie_taunt === 'string' ? parsed.genie_taunt.trim() : '';
  if (!genieTaunt) {
    throw new Error('LLM Director response is missing required "genie_taunt" dialogue.');
  }
  const loopholeExplanation = typeof parsed.loophole_explanation === 'string' && parsed.loophole_explanation.trim()
    ? parsed.loophole_explanation.trim()
    : genieTaunt;

  const llmTimeline = normalizeChoreographySteps(parsed.choreography_timeline);
  if (llmTimeline.length === 0) {
    throw new Error('LLM Director returned an empty or invalid choreography_timeline.');
  }

  const customProp = sanitizeCustomPropDef(parsed.custom_prop, survived);

  // Sanitize any step-level custom_prop as well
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

  // When survived === true, allow non-lethal Monkey's-Paw torment (APPLY_FORCE, GRAVITY/BLACK_HOLE, MUTATE_PART)
  // and ONLY strip instant-kill neck/head/all DESTROY_JOINT, lethal floor-removal/ceiling-spike modifiers, and gore/acid splashes.
  if (survived) {
    const safeParticleMap = { BLOOD: 'SPARK', ACID: 'WATER', LAVA: 'GOLD' };
    const safeHazardMap = { FLOOD_LAVA: 'FLOOD_GOLD', FLOOD_ACID: 'FLOOD_WATER', ACID_RAIN: 'FLOOD_WATER' };
    const filtered = [];
    for (const step of timeline) {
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
            count: Math.min(Number(step.params?.count) || 80, 300)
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

    if (filtered.length === 0) {
      throw new Error('LLM Director returned only forbidden lethal steps for a survived scenario.');
    }
    timeline = filtered;
  }

  // Ensure every non-Tetris SPAWN_OBJECT step has a runtime 16x16 custom_prop matrix + palette
  const missingCustomProp = timeline.some((step) => {
    if (step.verb !== 'SPAWN_OBJECT') return false;
    const rawProp = String(step.params?.prop_type || step.params?.type || 'CUSTOM_PROP').toUpperCase();
    if (rawProp.startsWith('TETRIS_')) return false;
    return !customProp && !step.params?.custom_prop?.matrix;
  });
  if (missingCustomProp) {
    throw new Error('LLM Director used SPAWN_OBJECT without a valid 16x16 custom_prop matrix and palette.');
  }

  return {
    wishText: originalWish,
    survived,
    loophole_score: score,
    genie_taunt: genieTaunt,
    loophole_explanation: loopholeExplanation,
    voice_pitch: typeof parsed.voice_pitch === 'number' ? Math.max(0.5, Math.min(1.8, parsed.voice_pitch)) : 1.0,
    custom_prop: customProp,
    choreography_timeline: timeline
  };
}

export async function testProviderConnection(provider, apiKey, endpoint = '', targetModel = '', hybridGroqKey = '') {

  const resolvedApiKey = apiKey || (
    provider === 'groq'
      ? (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GROQ_API_KEY)
      : provider === 'gemini'
      ? (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GEMINI_API_KEY)
      : ''
  ) || '';

  if (provider === 'groq') {
    if (!resolvedApiKey) return { success: false, message: 'Groq API Key is required.' };
    try {
      const res = await fetchWithTimeout('https://api.groq.com/openai/v1/models', {
        headers: { 'Authorization': `Bearer ${resolvedApiKey}` }
      }, 6000);
      return res.ok
        ? { success: true, message: 'Groq API connection verified! (Llama-3.3 70B ready)' }
        : { success: false, message: `Groq error: ${res.statusText || res.status}` };
    } catch (err) {
      return { success: false, message: `Failed to connect to Groq: ${err.message}` };
    }
  }

  if (provider === 'gemini') {
    if (!resolvedApiKey) return { success: false, message: 'Gemini API Key is required.' };
    try {
      const res = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(resolvedApiKey)}`,
        {},
        6000
      );
      return res.ok
        ? { success: true, message: 'Google Gemini API connection verified! (Gemini 3.8 Flash ready)' }
        : { success: false, message: `Gemini error: ${res.statusText || res.status}` };
    } catch (err) {
      return { success: false, message: `Failed to connect to Gemini: ${err.message}` };
    }
  }

  if (provider === 'ollama' || provider === 'ollama_strong' || provider === 'ollama_weak') {
    const ep = endpoint || 'http://localhost:11434';
    try {
      const res = await fetchWithTimeout(`${ep.replace(/\/$/, '')}/api/tags`, {}, 6000);
      if (!res.ok) {
        return { success: false, message: `Ollama error: ${res.statusText || res.status}` };
      }
      const data = await res.json();
      const installedModels = (data.models || []).map((m) => m.name || m.model || '');

      if (targetModel) {
        const targetClean = targetModel.trim().toLowerCase();
        const found = installedModels.some((m) => {
          const mClean = m.toLowerCase();
          return (
            mClean === targetClean ||
            mClean === `${targetClean}:latest` ||
            (!targetClean.includes(':') && mClean.split(':')[0] === targetClean)
          );
        });

        if (found) {
          const cleanHybridKey = typeof hybridGroqKey === 'string' ? hybridGroqKey.trim() : '';
          if (cleanHybridKey) {
            try {
              const groqRes = await fetchWithTimeout('https://api.groq.com/openai/v1/models', {
                headers: { 'Authorization': `Bearer ${cleanHybridKey}` }
              }, 6000);
              if (!groqRes.ok) {
                return {
                  success: false,
                  message: `Ollama Online ("${targetModel}" ready), but Hybrid Groq key failed: ${groqRes.statusText || groqRes.status}`
                };
              }
              return {
                success: true,
                message: `Ollama Online! Model "${targetModel}" & Hybrid Groq Stage 2 verified.`
              };
            } catch (groqErr) {
              return {
                success: false,
                message: `Ollama Online ("${targetModel}" ready), but Hybrid Groq check failed: ${groqErr.message}`
              };
            }
          }
          return {
            success: true,
            message: `Ollama Online! Model "${targetModel}" is verified & ready.`
          };
        } else {
          const list = installedModels.length > 0 ? installedModels.slice(0, 3).join(', ') : 'none';
          return {
            success: false,
            message: `Ollama Online, but "${targetModel}" not installed yet. Run "ollama run ${targetModel}". (Installed: ${list})`
          };
        }
      }

      return {
        success: true,
        message: `Ollama connection verified at ${ep}! (${installedModels.length} models detected)`
      };
    } catch (err) {
      return {
        success: false,
        message: `Could not reach Ollama at ${ep}. Make sure "ollama serve" is running (${err.message}).`
      };
    }
  }

  return { success: false, message: 'Unknown provider.' };
}
