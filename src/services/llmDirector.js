// Multi-Provider LLM Director Router + Strict Schema Sanitizer & System Prompt Template
import { normalizeSpriteDeformation, buildSecondAnimationFrame } from '../engine/proceduralProps.js';
import { sanitizeVisualSpec } from '../engine/parametricSpriteEngine.js';

export const DEFAULT_OLLAMA_MODEL = 'HammerAI/gemma-4-e4b-heretic:latest';
export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

export const OUTCOME_MODES = Object.freeze({
  CINEMATIC: 'CINEMATIC',
  LITERAL: 'LITERAL',
  LETHAL: 'LETHAL'
});

/**
 * Rolls one of the 3 director-side outcome modes:
 * - Wish >= maxWishes (final wish): ALWAYS 'LETHAL' (guaranteed sure-hit kill).
 * - Earlier wishes: 10% CINEMATIC, 80% LITERAL, 10% LETHAL.
 */
export function rollOutcomeMode(wishNumber = 1, maxWishes = 3, rng = Math.random) {
  if (wishNumber >= maxWishes) return OUTCOME_MODES.LETHAL;
  const r = typeof rng === 'function' ? Number(rng()) : Math.random();
  const clamped = Number.isFinite(r) ? Math.max(0, Math.min(0.999999, r)) : Math.random();
  if (clamped < 0.10) return OUTCOME_MODES.CINEMATIC;
  if (clamped < 0.90) return OUTCOME_MODES.LITERAL;
  return OUTCOME_MODES.LETHAL;
}

const META_WISH_LOOPHOLE_RE = /\b(?:(?:cancel|nullify|void|revoke|undo|erase|delete|remove|block|disable|forbid|ban|prevent|stop|negate|skip|forfeit|break|end|free\s+(?:myself|me|us)|set\s+(?:myself|me|us)\s+free|release\s+(?:myself|me|us))\b[\s\S]{0,30}\b(?:wish(?:es)?|pact|contract|curse|deal|game)\b|no\s+more\s+wishes|never\s+(?:kill|harm|hurt|die)|can'?t\s+(?:kill|harm|hurt)|cannot\s+(?:kill|harm|hurt)|swap\s+places?|lose\s+(?:your|the)\s+power|unwish|anti-?wish|wish\s+paradox|paradox\s+wish)\b/i;

/**
 * Detects whether a Wish 3 submission explicitly attempts a meta-wish loophole
 * (e.g., nullifying the kill/wish itself, breaking the pact, or disarming the Genie).
 * True Ending requires BOTH this meta-wish AND surviving the resulting physics.
 */
export function detectMetaWishLoophole(wishText) {
  const clean = typeof wishText === 'string' ? wishText.trim() : '';
  if (!clean) return false;
  return META_WISH_LOOPHOLE_RE.test(clean);
}

/**
 * Builds the strict prompt directive for the rolled outcome mode.
 */
export function buildOutcomeModeDirective(outcomeMode, wishNumber = 1, maxWishes = 3, hasMetaLoophole = false) {
  const isFinalWish = wishNumber >= maxWishes;
  if (isFinalWish && hasMetaLoophole) {
    return `OUTCOME MODE: SECRET_META_LOOPHOLE (FINAL WISH ${wishNumber}/${maxWishes}). The mortal attempted a meta-wish to outsmart your guaranteed third-wish kill. React shocked, begrudgingly impressed, and test their pact with dramatic non-lethal spectacle (NO neck/head/all DESTROY_JOINT, NO DELETE_FLOOR). Set "survived": true, "loophole_score": 95..100.`;
  }
  if (outcomeMode === OUTCOME_MODES.CINEMATIC) {
    return `OUTCOME MODE: CINEMATIC (10% MOVIE MIRACLE). Grant this wish in a dramatic, awesome, movie-like way! Keep the player completely ALIVE and triumphant ("survived": true, "loophole_score": 90..100). Use dazzling GOLD/SPARK/ICE/WATER effects and dramatic camera zoom — NO lethal damage, NO neck/head/all DESTROY_JOINT, NO DELETE_FLOOR.`;
  }
  if (outcomeMode === OUTCOME_MODES.LETHAL) {
    return isFinalWish
      ? `OUTCOME MODE: LETHAL (GUARANTEED FINAL WISH ${wishNumber}/${maxWishes} KILL). No matter what they wished for, this third wish MUST be a sure-hit kill! Twist it into an unavoidable fatal execution ("survived": false, "loophole_score": 0..25).`
      : `OUTCOME MODE: LETHAL (10% FATAL PAW). Whatever they wished for, twist it so it kills them decisively ("survived": false, "loophole_score": 5..35).`;
  }
  return `OUTCOME MODE: LITERAL (80% HYPER-LITERAL TWIST). Give them LITERALLY what they asked for in a physical, comedic, inconvenient, or painfully funny way (e.g., "1kg of gold" drops a 1kg gold block onto their feet and hurts them). Default to "survived": true ("loophole_score": 50..79) with comedic pain/trolling unless the wish itself is inherently suicidal.`;
}

function buildFallbackAftermathLine(survived, outcomeMode, isTrueEnding) {
  if (isTrueEnding) {
    return 'Impossible... the pact is broken. Enjoy your fleeting freedom, mortal.';
  }
  if (outcomeMode === OUTCOME_MODES.CINEMATIC && survived) {
    return 'Huh. Even I have to admit... that looked pretty good.';
  }
  if (!survived) {
    return 'Signed, sealed, and thoroughly flattened. Next mortal, please.';
  }
  return 'Still breathing? Enjoy your technically accurate prize.';
}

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
     * APPLY_FORCE: { target: "head" | "torso" | "leftArm" | "rightArm" | "leftLeg" | "rightLeg" | "all", fx: -1.0..1.0, fy: -1.0..1.0 }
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

export const STAGE1_WISH_TWISTER_PROMPT = `You are {{GENIE_NAME}}, {{GENIE_ROLE}}. Tone: {{PERSONA_PROMPT}}. Wish {{WISH_NUMBER}} of {{MAX_WISHES}}.
Twist the wish literally — NEVER say "vague" or "lacks bounds".
- survived=false (score 5..35): literal twist kills the player.
- survived=true (score 65..95): non-lethal ironic torment (cage, 0.25x shrink, ceiling tether, flood).
- Never drop straight onto (480, 90); direct a 3-act sequence (0-4000ms) inside 960x540 (player x=480, y=440) with lateral spawns, behaviors, mutations, gravity, or hazards.
- anim_style: WALK_BOUNCE|CHOMP|FLAP_WINGS|WOBBLE_SLIME|SPIN_SAW|PULSE_GLOW|FLOAT_WAVE.
Return strict JSON only (<220 tokens, concise phrases):
{"survived":false,"loophole_score":15,"genie_taunt":"...","aftermath_line":"...","loophole_explanation":"...","voice_pitch":1.0,"prop_visual_spec":"16x16 pixel object, colors, motion","anim_style":"CHOMP","animation_script":"Act1(0-600ms):... Act2(600-2200ms):... Act3(2200-4000ms):..."}`;

export const STAGE1_TWISTER_PROMPT_TEMPLATE = STAGE1_WISH_TWISTER_PROMPT;

export function populateStage1Prompt(theme, wishNumber = 1, maxWishes = 3) {
  return STAGE1_WISH_TWISTER_PROMPT
    .replace('{{GENIE_NAME}}', theme?.name || 'Al-Qadim the Literal Djinn')
    .replace('{{GENIE_ROLE}}', theme?.role || 'Ancient Mesopotamian Smoke Djinn bound to brass & blood')
    .replace('{{PERSONA_PROMPT}}', theme?.personaPrompt || 'Ruthlessly literal, mock mortal greed and sloppy phrasing.')
    .replace('{{WISH_NUMBER}}', String(wishNumber))
    .replace('{{MAX_WISHES}}', String(maxWishes));
}

export const STAGE2_ANIMATION_COMPILER_PROMPT = `Stage 2: 2D Pixel Art & Physics Compiler (960x540; player 480,440; floor y=504; walls x=36/924; ceiling y=36).
From prop_visual_spec, anim_style, animation_script, output strict JSON only (no fences):
1. "custom_prop": 2-frame 16x16 sprite ("matrix" + "matrix_frame2"):
   - "palette": {".":null,"A":"#hex","B":"#hex",...} (single-char keys, '.' MUST be null).
   - "matrix": array of EXACTLY 16 strings, each string EXACTLY 16 characters using ONLY keys from "palette" (MUST draw a recognizable shaded sprite with >=20 non-'.' pixels!).
   - "matrix_frame2": array of EXACTLY 16 strings of 16 chars (shifted for animation).
   - "anim_style": CHOMP|WALK_BOUNCE|FLAP_WINGS|WOBBLE_SLIME|SPIN_SAW|PULSE_GLOW|FLOAT_WAVE|NONE.
2. "choreography_timeline": 6 to 10 timed events (0-4000ms). Do NOT just drop at (480,90); use lateral spawns (x:80..220/740..880), behaviors, mutations, particles, modifiers.
Rules:
- survived=true: NO DESTROY_JOINT on neck/head/all; NO DELETE_FLOOR, CEILING_SPIKES, RED_FLASH, RED_GORE_FLASH, BLOOD/ACID/LAVA.
- survived=false: full lethal chaos allowed.
Verbs:
SPAWN_OBJECT{prop_type:"CUSTOM_PROP",x,y,vx,vy,mass,scale,count,spread_x,anim_style,behavior}
PROP_BEHAVIOR{target:"LAST_SPAWNED"|"LAST_BATCH"|"ALL",behavior:"CHARGE_PLAYER"|"HOMING_SWARM"|"ORBIT_PLAYER"|"SHOOT_PROJECTILES"|"GROW_CONTINUOUSLY"|"BOUNCE_CHAOS",duration_ms,speed,radius,projectile_type}
TWEEN_PROP{target,to_x,to_y,to_angle,to_scale,duration_ms}
RAGDOLL_STATE{state:"BURN"|"FREEZE"|"STRETCH"|"SQUASH"|"PETRIFY_STONE"|"LEVITATE"|"MANIC_PANIC",duration_ms}
ARENA_HAZARD{hazard:"FLOOD_LAVA"|"FLOOD_ACID"|"FLOOD_WATER"|"FLOOD_GOLD"|"ACID_RAIN"|"METEOR_SHOWER"|"LASER_SWEEP"|"ENCAGE_PLAYER",duration_ms}
MUTATE_PART{part:"head"|"torso"|"leftArm"|"rightArm"|"leftLeg"|"rightLeg"|"all",scale_x:0.25..2.8,scale_y:0.25..2.8,explode_if_scale_above}
APPLY_FORCE{target,fx:-1.0..1.0,fy:-1.0..1.0}
ATTACH_CONSTRAINT{part,target_type:"WORLD"|"LAST_SPAWNED_PROP",world_x,world_y,length}
EMIT_PARTICLES{type:"BLOOD"|"FIRE"|"ACID"|"GOLD"|"SPARK"|"WATER"|"LAVA"|"OIL"|"ICE"|"SMOKE"|"SAND",x,y,count,spread}
WORLD_MODIFIER{modifier:"GRAVITY"|"BLACK_HOLE"|"DELETE_FLOOR"|"CEILING_SPIKES",gravity_y,x,y,strength,duration_ms}
DESTROY_JOINT{joint:"neck"|"leftShoulder"|"rightShoulder"|"leftHip"|"rightHip"|"all",blood_burst}
CAMERA_FX{effect:"SCREEN_SHAKE"|"RED_FLASH"|"RED_GORE_FLASH"|"SLOW_MOTION"|"ZOOM_ON_PLAYER"|"CRT_GLITCH",intensity,duration_ms}`;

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

const MODEL_ID_RE = /^[a-zA-Z0-9._-]+$/;

/**
 * Validates and normalizes an Ollama server endpoint URL.
 * Allows only http:/https: loopback origins (localhost or 127.0.0.1) without embedded credentials.
 */
export function validateOllamaEndpoint(rawEndpoint) {
  const candidate = String(rawEndpoint || 'http://localhost:11434').trim();
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error('Invalid Ollama endpoint URL. Use a valid http:// or https:// URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Unsupported Ollama endpoint scheme "${parsed.protocol}". Use http:// or https://.`);
  }
  if (parsed.username || parsed.password) {
    throw new Error('Ollama endpoint URL must not include embedded credentials.');
  }
  if (parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
    throw new Error('Ollama endpoint must use localhost or 127.0.0.1 (non-loopback hosts are blocked by CSP).');
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  return `${parsed.origin}${cleanPath}`;
}

/**
 * Validates and URL-encodes a Gemini model identifier for safe URL path interpolation.
 */
export function sanitizeGeminiModelId(rawModel) {
  const stripped = String(rawModel || DEFAULT_GEMINI_MODEL).trim().replace(/^models\//, '');
  if (!stripped || !MODEL_ID_RE.test(stripped)) {
    return DEFAULT_GEMINI_MODEL;
  }
  return encodeURIComponent(stripped);
}

/**
 * Redacts API-key-like tokens and extracts a concise upstream error message for UI/logs.
 */
export function formatUpstreamError(rawText, status = 0, statusText = '') {
  let message = '';
  const trimmed = String(rawText || '').trim();
  if (trimmed) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed?.error?.message === 'string') {
        message = parsed.error.message;
      } else if (typeof parsed?.error === 'string') {
        message = parsed.error;
      } else if (typeof parsed?.message === 'string') {
        message = parsed.message;
      }
    } catch {
      message = trimmed;
    }
  }
  if (!message) {
    message = statusText || (status ? `HTTP ${status}` : 'Unknown upstream error');
  }
  const redacted = message
    .replace(/\bgsk_[A-Za-z0-9_-]{8,}\b/g, '[REDACTED]')
    .replace(/\bAIza[0-9A-Za-z_-]{8,}\b/g, '[REDACTED]')
    .replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/\s+/g, ' ')
    .trim();
  return redacted.length > 180 ? `${redacted.slice(0, 177)}...` : redacted;
}

/**
 * Strips instant-kill joints, lethal arena modifiers, and gore particles when survived === true.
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
  return filtered;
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

async function fetchWithTimeout(url, options = {}, timeoutMs = 20000, readBody = null) {
  const externalSignal = options.signal || null;
  if (externalSignal?.aborted) {
    throw createAbortError();
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timer = null;
  let cancelledByCaller = false;
  let timedOut = false;
  let onExternalAbort = null;

  let guardPromise = null;
  if (controller || externalSignal) {
    guardPromise = new Promise((_, reject) => {
      if (controller) {
        timer = setTimeout(() => {
          timedOut = true;
          controller.abort();
          const timeoutErr = new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s`);
          timeoutErr.isTimeout = true;
          reject(timeoutErr);
        }, timeoutMs);
      }
      if (externalSignal && typeof externalSignal.addEventListener === 'function') {
        onExternalAbort = () => {
          cancelledByCaller = true;
          controller?.abort();
          reject(createAbortError());
        };
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    });
    guardPromise.catch(() => {});
  }

  try {
    const work = (async () => {
      const res = await fetch(url, {
        ...options,
        signal: controller ? controller.signal : externalSignal || undefined
      });
      if (typeof readBody === 'function') {
        return await readBody(res);
      }
      return res;
    })();
    work.catch(() => {});
    return guardPromise ? await Promise.race([work, guardPromise]) : await work;
  } catch (err) {
    if (cancelledByCaller || externalSignal?.aborted) {
      throw createAbortError();
    }
    if (timedOut || err?.name === 'AbortError' || err?.isTimeout) {
      const timeoutErr = new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s`);
      timeoutErr.isTimeout = true;
      throw timeoutErr;
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
    if (externalSignal && onExternalAbort && typeof externalSignal.removeEventListener === 'function') {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

const MAX_TIMELINE_STEPS = 24;
const MAX_SPAWN_PER_STEP = 8;
const MAX_SPAWN_TOTAL_PROPS = 24;
const MAX_PARTICLE_COUNT = 300;
const MAX_PARTICLE_SPREAD = 120;
const MAX_DIALOGUE_TEXT_LENGTH = 300;

function clampDialogueText(value, maxLen = MAX_DIALOGUE_TEXT_LENGTH) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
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

  const openingLine = clampDialogueText(
    typeof parsed.opening_line === 'string' && parsed.opening_line.trim()
      ? parsed.opening_line
      : parsed.genie_taunt
  );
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
    loophole_score: score,
    genie_taunt: openingLine,
    opening_line: openingLine,
    aftermath_line: aftermathLine,
    loophole_explanation: clampedExplanation,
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

export async function interpretWishWithDirector(
  wishText,
  provider = 'groq',
  credentials = {},
  themeContext = null,
  wishNumber = 1
) {
  const cleanWish = typeof wishText === 'string' ? wishText.trim() : '';
  if (!cleanWish) return null;

  const signal = credentials?.signal || null;
  const onProgress = typeof credentials?.onProgress === 'function' ? credentials.onProgress : null;
  if (signal?.aborted) {
    throw createAbortError();
  }

  const isOllama = provider === 'ollama' || provider === 'ollama_weak';
  const isCloud = provider === 'groq' || provider === 'gemini';
  const twistSeed = Math.floor(Math.random() * 1_000_000_000);

  if (!isOllama && !isCloud) {
    throw new Error(`Unsupported LLM provider "${provider}". Select Local Model, Groq Cloud, or Gemini 3.8 in Settings.`);
  }

  const resolvedApiKey = String(credentials?.apiKey || '').trim();

  if (isCloud && !resolvedApiKey) {
    throw new Error(`Missing ${provider === 'groq' ? 'Groq' : 'Gemini'} API key. Open Settings to configure your API key.`);
  }

  const maxWishes = themeContext?.maxWishes || 3;
  const hasExplicitOutcomeMode = Boolean(credentials?.outcomeMode && OUTCOME_MODES[credentials.outcomeMode]);
  const outcomeMode = hasExplicitOutcomeMode
    ? credentials.outcomeMode
    : rollOutcomeMode(wishNumber, maxWishes, credentials?.rng);
  const isFinalWish = wishNumber >= maxWishes;
  const hasMetaLoophole = isFinalWish && detectMetaWishLoophole(cleanWish);
  const shouldEnforceMode = hasExplicitOutcomeMode || isFinalWish;
  const modeDirective = buildOutcomeModeDirective(outcomeMode, wishNumber, maxWishes, hasMetaLoophole);

  const applyOutcomeModeRules = (result) => {
    let survived = Boolean(result.survived);
    let loophole_score = result.loophole_score;
    let is_true_ending = false;

    if (shouldEnforceMode) {
      if (isFinalWish && hasMetaLoophole) {
        survived = true;
        loophole_score = Math.max(92, Number(loophole_score) || 95);
        is_true_ending = true;
      } else if (outcomeMode === OUTCOME_MODES.CINEMATIC) {
        survived = true;
        loophole_score = Math.max(90, Number(loophole_score) || 92);
      } else if (outcomeMode === OUTCOME_MODES.LETHAL) {
        survived = false;
        loophole_score = Math.min(35, Number.isFinite(Number(loophole_score)) ? Number(loophole_score) : 15);
      } else if (outcomeMode === OUTCOME_MODES.LITERAL) {
        loophole_score = reconcileScoreWithSurvival(survived, loophole_score);
      }
    }

    const opening_line = String(result.opening_line || result.genie_taunt || 'Your wish is granted...').trim();
    const aftermath_line = String(result.aftermath_line || buildFallbackAftermathLine(survived, outcomeMode, is_true_ending)).trim();
    const repairedTimeline = shouldEnforceMode
      ? validateAndRepairChoreography(result.choreography_timeline, { survived, outcomeMode, isTrueEnding: is_true_ending })
      : result.choreography_timeline;

    return {
      ...result,
      survived,
      loophole_score,
      genie_taunt: opening_line,
      opening_line,
      aftermath_line,
      outcome_mode: outcomeMode,
      is_true_ending,
      meta_loophole: hasMetaLoophole,
      choreography_timeline: repairedTimeline
    };
  };

  if (isOllama) {
    const endpoint = validateOllamaEndpoint(
      credentials.endpoint || (typeof import.meta !== 'undefined' && import.meta.env?.VITE_OLLAMA_ENDPOINT) || 'http://localhost:11434'
    );
    const weakModel = credentials.ollamaWeakModel || (typeof import.meta !== 'undefined' && import.meta.env?.VITE_OLLAMA_WEAK_MODEL) || DEFAULT_OLLAMA_MODEL;
    const stage1Model = weakModel;

    let stage1 = null;
    try {
      const stage1Prompt = `${populateStage1Prompt(themeContext, wishNumber, maxWishes)}\n${modeDirective}`;
      onProgress?.('Weighing your words...');
      const stage1Raw = await queryOllama(cleanWish, endpoint, stage1Model, stage1Prompt, twistSeed, {
        numPredict: 450,
        temperature: 0.85,
        think: false,
        timeoutMs: 60000,
        signal
      });
      stage1 = sanitizeStage1Output(stage1Raw, cleanWish);
      if (!stage1) {
        throw new Error(`Stage 1 (${stage1Model}) returned empty, invalid, or unparseable JSON.`);
      }
      if (shouldEnforceMode) {
        if (isFinalWish && hasMetaLoophole) {
          stage1.survived = true;
          stage1.loophole_score = Math.max(92, stage1.loophole_score || 95);
        } else if (outcomeMode === OUTCOME_MODES.CINEMATIC) {
          stage1.survived = true;
          stage1.loophole_score = Math.max(90, stage1.loophole_score || 92);
        } else if (outcomeMode === OUTCOME_MODES.LETHAL) {
          stage1.survived = false;
          stage1.loophole_score = Math.min(35, stage1.loophole_score ?? 15);
        }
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
        opening_line: stage1.opening_line || stage1.genie_taunt,
        aftermath_line: stage1.aftermath_line || '',
        loophole_explanation: stage1.loophole_explanation,
        voice_pitch: stage1.voice_pitch,
        ...(rawCustomProp ? { custom_prop: rawCustomProp } : {}),
        choreography_timeline: compiledTimeline
      };

      return sanitizeDirectorSchema(mergedPayload, cleanWish);
    };

    let stage2UsedModel = weakModel;
    let usedHybridGroq = false;
    let usedHybridGemini = false;
    let sanitized = null;

    try {
      const stage2Prompt = buildStage2CompilerPrompt(cleanWish, stage1, twistSeed);
      const stage2Mode = (
        credentials.ollamaStage2Mode === 'hybrid_groq' ||
        credentials.ollamaStage2Mode === 'hybrid_gemini'
      ) ? credentials.ollamaStage2Mode : 'dual_local';
      const candidateHybridGroqKey = (
        credentials.groqApiKey ||
        (credentials.apiKey && !String(credentials.apiKey).trim().startsWith('AIza') ? credentials.apiKey : '') ||
        ''
      ).trim();
      const candidateHybridGeminiKey = (
        credentials.geminiApiKey ||
        (credentials.apiKey && String(credentials.apiKey).trim().startsWith('AIza') ? credentials.apiKey : '') ||
        ''
      ).trim();
      const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;

      if (stage2Mode === 'hybrid_groq' && isOnline && candidateHybridGroqKey) {
        try {
          onProgress?.('Conjuring your curse...');
          const groqRaw = await queryGroqStage2(candidateHybridGroqKey, stage2Prompt, credentials.groqHybridModel || 'llama-3.1-8b-instant', signal);
          const groqParsed = parseJsonResponse(groqRaw);
          sanitized = compileAndValidateStage2(groqParsed);
          stage2UsedModel = `groq:${credentials.groqHybridModel || 'llama-3.1-8b-instant'}`;
          usedHybridGroq = true;
        } catch (hybridErr) {
          if (isAbortError(hybridErr) || isCloudAuthError(hybridErr)) throw hybridErr;
          console.warn(`Hybrid Groq Stage 2 failed (${hybridErr?.message}); retrying on local LLM ${weakModel}`);
        }
      } else if (stage2Mode === 'hybrid_gemini' && isOnline && candidateHybridGeminiKey) {
        try {
          onProgress?.('Conjuring your curse...');
          const geminiModel = credentials.geminiHybridModel || DEFAULT_GEMINI_MODEL;
          const geminiRaw = await queryGeminiStage2(candidateHybridGeminiKey, stage2Prompt, geminiModel, signal, onProgress);
          const geminiParsed = parseJsonResponse(geminiRaw);
          sanitized = compileAndValidateStage2(geminiParsed);
          stage2UsedModel = `gemini:${geminiModel}`;
          usedHybridGemini = true;
        } catch (hybridErr) {
          if (isAbortError(hybridErr) || isCloudAuthError(hybridErr)) throw hybridErr;
          console.warn(`Hybrid Gemini Stage 2 failed (${hybridErr?.message}); retrying on local LLM ${weakModel}`);
        }
      }

      if (!usedHybridGroq && !usedHybridGemini) {
        onProgress?.('Conjuring your curse...');
        const stage2Raw = await queryOllama(cleanWish, endpoint, weakModel, STAGE2_ANIMATION_COMPILER_PROMPT, twistSeed + 1, {
          numPredict: 1400,
          temperature: 0.7,
          prompt: stage2Prompt,
          think: false,
          timeoutMs: 120000,
          signal
        });
        const weakParsed = parseJsonResponse(stage2Raw);
        sanitized = compileAndValidateStage2(weakParsed);
      }

      return {
        ...applyOutcomeModeRules(sanitized),
        generation_source: 'local_llm',
        pipeline: usedHybridGroq ? 'hybrid_groq' : usedHybridGemini ? 'hybrid_gemini' : 'dual_stage',
        stage1_model: stage1Model,
        stage2_model: stage2UsedModel,
        stage1_think: false,
        ...(usedHybridGroq || usedHybridGemini ? {} : { stage2_think: false })
      };
    } catch (stage2Err) {
      if (isAbortError(stage2Err)) throw stage2Err;
      throw new Error(`Ollama Stage 2 (${stage2UsedModel}) failed: ${stage2Err?.message || 'Failed to compile choreography'}.`);
    }
  }

  const explicitStage2 =
    credentials?.stage2Provider === 'ollama_weak' ||
    credentials?.stage2Provider === 'groq' ||
    credentials?.stage2Provider === 'gemini'
      ? credentials.stage2Provider
      : null;

  // Support mixed cloud Stage 1 -> different Stage 2 executor (e.g., Groq -> Local Model, Groq -> Gemini, Gemini -> Groq)
  if (isCloud && explicitStage2 && explicitStage2 !== provider) {
    const stage1Prompt = `${populateStage1Prompt(themeContext, wishNumber, maxWishes)}\n${modeDirective}`;
    const candidateGroqKey = (credentials.groqApiKey || (provider === 'groq' ? resolvedApiKey : '')).trim();
    const candidateGeminiKey = (credentials.geminiApiKey || (provider === 'gemini' ? resolvedApiKey : '')).trim();

    // Pre-validate Stage 2 credentials/endpoint before spending Stage 1 tokens
    let validatedOllamaEndpoint = '';
    if (explicitStage2 === 'groq' && !candidateGroqKey) {
      throw new Error('Missing Groq API key for Executing Model. Open Settings to configure your Groq API key.');
    }
    if (explicitStage2 === 'gemini' && !candidateGeminiKey) {
      throw new Error('Missing Gemini API key for Executing Model. Open Settings to configure your Gemini API key.');
    }
    if (explicitStage2 === 'ollama_weak') {
      validatedOllamaEndpoint = validateOllamaEndpoint(
        credentials.endpoint || (typeof import.meta !== 'undefined' && import.meta.env?.VITE_OLLAMA_ENDPOINT) || 'http://localhost:11434'
      );
    }

    onProgress?.('Reading the fine print...');
    let stage1Raw = '';
    if (provider === 'groq') {
      stage1Raw = await queryGroq(cleanWish, candidateGroqKey || resolvedApiKey, 'llama-3.3-70b-versatile', stage1Prompt, twistSeed, signal);
    } else {
      stage1Raw = await queryGemini(cleanWish, candidateGeminiKey || resolvedApiKey, DEFAULT_GEMINI_MODEL, stage1Prompt, twistSeed, signal, onProgress);
    }

    const stage1 = sanitizeStage1Output(stage1Raw, cleanWish);
    if (!stage1) {
      throw new Error(`Stage 1 (${provider}) returned empty, invalid, or unparseable JSON.`);
    }
    if (shouldEnforceMode) {
      if (isFinalWish && hasMetaLoophole) {
        stage1.survived = true;
        stage1.loophole_score = Math.max(92, stage1.loophole_score || 95);
      } else if (outcomeMode === OUTCOME_MODES.CINEMATIC) {
        stage1.survived = true;
        stage1.loophole_score = Math.max(90, stage1.loophole_score || 92);
      } else if (outcomeMode === OUTCOME_MODES.LETHAL) {
        stage1.survived = false;
        stage1.loophole_score = Math.min(35, stage1.loophole_score ?? 15);
      }
    }

    const stage2Prompt = buildStage2CompilerPrompt(cleanWish, stage1, twistSeed);
    let stage2Raw = '';
    let stage2UsedModel = explicitStage2;
    if (explicitStage2 === 'groq') {
      onProgress?.('Sealing the pact...');
      stage2UsedModel = `groq:${credentials.groqHybridModel || 'llama-3.1-8b-instant'}`;
      stage2Raw = await queryGroqStage2(candidateGroqKey, stage2Prompt, credentials.groqHybridModel || 'llama-3.1-8b-instant', signal);
    } else if (explicitStage2 === 'gemini') {
      onProgress?.('Sealing the pact...');
      const geminiModel = credentials.geminiHybridModel || DEFAULT_GEMINI_MODEL;
      stage2UsedModel = `gemini:${geminiModel}`;
      stage2Raw = await queryGeminiStage2(candidateGeminiKey, stage2Prompt, geminiModel, signal, onProgress);
    } else {
      const weakModel = credentials.ollamaWeakModel || (typeof import.meta !== 'undefined' && import.meta.env?.VITE_OLLAMA_WEAK_MODEL) || DEFAULT_OLLAMA_MODEL;
      onProgress?.('Sealing the pact...');
      stage2UsedModel = weakModel;
      stage2Raw = await queryOllama(cleanWish, validatedOllamaEndpoint, weakModel, STAGE2_ANIMATION_COMPILER_PROMPT, twistSeed + 1, {
        numPredict: 1400,
        temperature: 0.7,
        prompt: stage2Prompt,
        think: false,
        timeoutMs: 120000,
        signal
      });
    }

    const stage2Parsed = parseJsonResponse(stage2Raw);
    const compiledTimeline = normalizeChoreographySteps(stage2Parsed?.choreography_timeline);
    if (!stage2Parsed || typeof stage2Parsed !== 'object' || compiledTimeline.length === 0) {
      throw new Error(`Stage 2 (${stage2UsedModel}) returned empty or invalid choreography timeline.`);
    }
    const rawCustomProp = stage2Parsed.custom_prop && typeof stage2Parsed.custom_prop === 'object'
      ? {
          ...stage2Parsed.custom_prop,
          anim_style: stage2Parsed.custom_prop.anim_style || stage1.anim_style
        }
      : undefined;
    const sanitized = sanitizeDirectorSchema({
      survived: stage1.survived,
      loophole_score: stage1.loophole_score,
      genie_taunt: stage1.genie_taunt,
      opening_line: stage1.opening_line || stage1.genie_taunt,
      aftermath_line: stage1.aftermath_line || '',
      loophole_explanation: stage1.loophole_explanation,
      voice_pitch: stage1.voice_pitch,
      ...(rawCustomProp ? { custom_prop: rawCustomProp } : {}),
      choreography_timeline: compiledTimeline
    }, cleanWish);

    return {
      ...applyOutcomeModeRules(sanitized),
      generation_source: provider,
      pipeline: `hybrid_${explicitStage2}`,
      stage1_model: provider,
      stage2_model: stage2UsedModel
    };
  }

  const systemPrompt = `${populateSystemPrompt(
    themeContext,
    wishNumber,
    maxWishes
  )}\n\n${modeDirective}\nAlso include "opening_line" (1 punchy setup line BEFORE the chaos) and "aftermath_line" (1 punchy reaction line AFTER the chaos).`;

  let rawResponse = '';
  if (provider === 'groq') {
    onProgress?.('Weaving your wish...');
    rawResponse = await queryGroq(cleanWish, resolvedApiKey, 'llama-3.3-70b-versatile', systemPrompt, twistSeed, signal);
  } else if (provider === 'gemini') {
    onProgress?.('Weaving your wish...');
    rawResponse = await queryGemini(cleanWish, resolvedApiKey, DEFAULT_GEMINI_MODEL, systemPrompt, twistSeed, signal, onProgress);
  }

  if (!parseJsonResponse(rawResponse)) {
    throw new Error(`Provider "${provider}" returned empty or unparseable JSON.`);
  }

  const sanitized = sanitizeDirectorSchema(rawResponse, cleanWish);
  return {
    ...applyOutcomeModeRules(sanitized),
    generation_source: provider
  };
}

function isCloudAuthError(err) {
  return /\b(?:HTTP |failed \()(?:401|403)\b/i.test(String(err?.message || ''));
}

async function readResponseText(res) {
  return {
    ok: res.ok,
    status: res.status,
    statusText: res.statusText,
    bodyText: await res.text()
  };
}

function parseBodyJson(bodyText) {
  try {
    return JSON.parse(bodyText);
  } catch {
    return null;
  }
}

function isGroqReasoningModel(modelName = '') {
  return /gpt-oss|qwen|r1|reasoning/i.test(String(modelName));
}

function isGroqJsonValidationError(status, errText = '') {
  return status === 400 && /json_validate_failed|failed to validate json/i.test(String(errText));
}

function isGroqDecommissionedError(errText = '') {
  return /model_decommissioned/i.test(String(errText));
}

async function readGroqResponse(res) {
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      statusText: res.statusText,
      bodyText: await res.text()
    };
  }
  return {
    ok: true,
    status: res.status,
    statusText: res.statusText,
    data: await res.json()
  };
}

async function queryGroq(wishText, apiKey, model, systemPrompt, twistSeed = Date.now(), signal = null) {
  const candidateModels = [
    model,
    'openai/gpt-oss-120b',
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-20b',
    'llama-3.3-70b-versatile',
    'llama-3.1-8b-instant'
  ].filter((m, i, arr) => m && arr.indexOf(m) === i);

  const sendRequest = async (m, { useJsonFormat = true, maxTokens = 2048 } = {}) => {
    const payload = {
      model: m,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `PLAYER WISH: "${wishText}"\nTWIST SEED: ${twistSeed}` }
      ],
      temperature: 0.9,
      max_tokens: maxTokens
    };
    if (useJsonFormat) {
      payload.response_format = { type: 'json_object' };
    }
    if (/gpt-oss/i.test(String(m))) {
      payload.reasoning_effort = 'low';
    }
    return fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload)
    }, 20000, readGroqResponse);
  };

  let lastError = null;
  for (const m of candidateModels) {
    try {
      const initialMaxTokens = isGroqReasoningModel(m) ? 4096 : 2048;
      let res = await sendRequest(m, { useJsonFormat: true, maxTokens: initialMaxTokens });

      if (!res.ok) {
        let errText = res.bodyText ?? '';
        if (isGroqJsonValidationError(res.status, errText)) {
          // Retry once without strict json_object validation and with a larger budget
          // (reasoning models like openai/gpt-oss-120b can truncate or emit preamble under json_object).
          res = await sendRequest(m, { useJsonFormat: false, maxTokens: 4096 });
          if (!res.ok) {
            errText = res.bodyText ?? '';
          }
        }
        if (!res.ok) {
          const safeErr = formatUpstreamError(errText, res.status, res.statusText);
          lastError = new Error(`Groq model ${m} failed (${res.status}): ${safeErr}`);
          if (
            res.status !== 404 &&
            !/model_not_found/i.test(errText) &&
            !isGroqDecommissionedError(errText) &&
            !isGroqJsonValidationError(res.status, errText)
          ) {
            throw lastError;
          }
          continue;
        }
      }

      const data = res.data;
      const content = data?.choices?.[0]?.message?.content;
      if (content) return content;
      lastError = new Error(`Groq model ${m} returned empty content`);
    } catch (err) {
      if (isAbortError(err)) throw err;
      lastError = err;
      if (/failed \((?!404\))\d+\)/.test(String(err?.message || ''))) {
        throw err;
      }
    }
  }

  throw lastError || new Error('All Groq candidate models failed');
}

async function queryGroqStage2(apiKey, stage2UserPrompt, model = 'llama-3.1-8b-instant', signal = null) {
  const candidateModels = [
    model,
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-120b',
    'openai/gpt-oss-20b'
  ].filter((m, i, arr) => m && arr.indexOf(m) === i);

  const sendRequest = async (m, { useJsonFormat = true, maxTokens = 2400 } = {}) => {
    const payload = {
      model: m,
      messages: [
        { role: 'system', content: STAGE2_ANIMATION_COMPILER_PROMPT },
        { role: 'user', content: stage2UserPrompt }
      ],
      temperature: 0.7,
      max_tokens: maxTokens
    };
    if (useJsonFormat) {
      payload.response_format = { type: 'json_object' };
    }
    if (/gpt-oss/i.test(String(m))) {
      payload.reasoning_effort = 'low';
    }
    return fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload)
    }, 15000, readGroqResponse);
  };

  let lastError = null;
  for (const m of candidateModels) {
    try {
      const initialMaxTokens = isGroqReasoningModel(m) ? 4096 : 2400;
      let res = await sendRequest(m, { useJsonFormat: true, maxTokens: initialMaxTokens });

      if (!res.ok) {
        let errText = res.bodyText ?? '';
        if (isGroqJsonValidationError(res.status, errText)) {
          res = await sendRequest(m, { useJsonFormat: false, maxTokens: 4096 });
          if (!res.ok) {
            errText = res.bodyText ?? '';
          }
        }
        if (!res.ok) {
          const safeErr = formatUpstreamError(errText, res.status, res.statusText);
          lastError = new Error(`Groq Stage 2 (${m}) HTTP ${res.status}: ${safeErr}`);
          // Retry next live candidate model on 404/model_not_found or JSON validation failure; bail on 401/500
          if (
            res.status !== 404 &&
            !/model_not_found/i.test(errText) &&
            !isGroqDecommissionedError(errText) &&
            !isGroqJsonValidationError(res.status, errText)
          ) {
            throw lastError;
          }
          continue;
        }
      }

      const data = res.data;
      const content = data?.choices?.[0]?.message?.content;
      if (content) return content;
      lastError = new Error(`Groq Stage 2 (${m}) returned empty content`);
    } catch (err) {
      if (isAbortError(err)) throw err;
      lastError = err;
      if (/HTTP (?!404)\d+/.test(String(err?.message || ''))) {
        throw err;
      }
    }
  }
  throw lastError || new Error('All Groq Stage 2 candidate models failed');
}

function extractGeminiResponseText(data) {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .filter((part) => part && typeof part.text === 'string' && !part.thought)
    .map((part) => part.text)
    .join('');
}

function buildGeminiGenerationConfig(modelId, { temperature, maxOutputTokens, includeThinking = true }) {
  const config = {
    responseMimeType: 'application/json',
    temperature,
    maxOutputTokens
  };
  if (includeThinking) {
    const cleanId = String(modelId || '').replace(/^models\//, '');
    if (/^gemini-3/i.test(cleanId)) {
      config.thinkingConfig = { thinkingLevel: 'LOW' };
    } else if (/^gemini-2\.5/i.test(cleanId)) {
      config.thinkingConfig = { thinkingBudget: 0 };
    }
  }
  return config;
}

function describeGeminiInvalidResponse(data) {
  const details = [];
  const finishReason = data?.candidates?.[0]?.finishReason;
  const blockReason = data?.promptFeedback?.blockReason;
  const thoughtsTokens = data?.usageMetadata?.thoughtsTokenCount;
  if (blockReason) details.push(`blockReason=${blockReason}`);
  if (finishReason) details.push(`finishReason=${finishReason}`);
  if (typeof thoughtsTokens === 'number' && thoughtsTokens > 0) details.push(`thoughts=${thoughtsTokens}`);
  return details.length > 0 ? details.join(', ') : 'no text returned';
}

function isGeminiRetryableStatus(status, errText = '') {
  return (
    status === 404 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    /not_found|overloaded|high demand|try again later/i.test(String(errText || ''))
  );
}

async function queryGemini(wishText, apiKey, model, systemPrompt, twistSeed = Date.now(), signal = null, onProgress = null) {
  const candidateModels = [
    model,
    DEFAULT_GEMINI_MODEL,
    'gemini-3.5-flash',
    'gemini-3.5-flash-lite',
    'gemini-flash-latest',
    'gemini-2.5-flash'
  ].filter((m, i, arr) => m && arr.indexOf(m) === i);

  const sendRequest = async (targetModel, includeThinking) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent`;
    return fetchWithTimeout(url, {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [
          { role: 'user', parts: [{ text: `PLAYER WISH: "${wishText}"\nTWIST SEED: ${twistSeed}` }] }
        ],
        generationConfig: buildGeminiGenerationConfig(targetModel, {
          temperature: 0.9,
          maxOutputTokens: 8192,
          includeThinking
        })
      })
    }, 20000, readGroqResponse);
  };

  let lastError = null;
  for (let i = 0; i < candidateModels.length; i++) {
    const m = candidateModels[i];
    try {
      const targetModel = sanitizeGeminiModelId(m);
      if (i > 0) {
        onProgress?.(`Retrying on ${targetModel}...`);
      }
      let res = await sendRequest(targetModel, true);

      if (!res.ok) {
        let errText = res.bodyText ?? '';
        if (res.status === 400 && /thinking/i.test(errText)) {
          res = await sendRequest(targetModel, false);
          if (!res.ok) {
            errText = res.bodyText ?? '';
          }
        }
        if (!res.ok) {
          const safeErr = formatUpstreamError(errText, res.status, res.statusText);
          lastError = new Error(`Gemini model ${targetModel} failed (${res.status}): ${safeErr}`);
          if (!isGeminiRetryableStatus(res.status, errText)) {
            throw lastError;
          }
          continue;
        }
      }

      const data = res.data;
      const text = extractGeminiResponseText(data);
      if (text && parseJsonResponse(text)) {
        return text;
      }
      const diag = describeGeminiInvalidResponse(data);
      lastError = new Error(`Gemini model ${targetModel} returned empty or unparseable JSON (${diag}).`);
    } catch (err) {
      if (isAbortError(err)) throw err;
      lastError = err;
      const msg = String(err?.message || '');
      const statusMatch = msg.match(/failed \((\d+)\)/);
      if (statusMatch && !isGeminiRetryableStatus(Number(statusMatch[1]), msg)) {
        throw err;
      }
    }
  }

  throw lastError || new Error('All Gemini candidate models failed');
}

async function queryGeminiStage2(apiKey, stage2UserPrompt, model = DEFAULT_GEMINI_MODEL, signal = null, onProgress = null) {
  const candidateModels = [
    model,
    DEFAULT_GEMINI_MODEL,
    'gemini-3.5-flash',
    'gemini-3.5-flash-lite',
    'gemini-flash-latest',
    'gemini-2.5-flash'
  ].filter((m, i, arr) => m && arr.indexOf(m) === i);

  const sendRequest = async (targetModel, includeThinking) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent`;
    return fetchWithTimeout(url, {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: STAGE2_ANIMATION_COMPILER_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: stage2UserPrompt }] }],
        generationConfig: buildGeminiGenerationConfig(targetModel, {
          temperature: 0.7,
          maxOutputTokens: 8192,
          includeThinking
        })
      })
    }, 15000, readGroqResponse);
  };

  let lastError = null;
  for (let i = 0; i < candidateModels.length; i++) {
    const m = candidateModels[i];
    try {
      const targetModel = sanitizeGeminiModelId(m);
      if (i > 0) {
        onProgress?.(`Retrying on ${targetModel}...`);
      }
      let res = await sendRequest(targetModel, true);

      if (!res.ok) {
        let errText = res.bodyText ?? '';
        if (res.status === 400 && /thinking/i.test(errText)) {
          res = await sendRequest(targetModel, false);
          if (!res.ok) {
            errText = res.bodyText ?? '';
          }
        }
        if (!res.ok) {
          const safeErr = formatUpstreamError(errText, res.status, res.statusText);
          lastError = new Error(`Gemini Stage 2 (${targetModel}) HTTP ${res.status}: ${safeErr}`);
          if (!isGeminiRetryableStatus(res.status, errText)) {
            throw lastError;
          }
          continue;
        }
      }

      const data = res.data;
      const text = extractGeminiResponseText(data);
      if (text && parseJsonResponse(text)) {
        return text;
      }
      const diag = describeGeminiInvalidResponse(data);
      lastError = new Error(`Gemini Stage 2 (${targetModel}) returned empty or unparseable JSON (${diag}).`);
    } catch (err) {
      if (isAbortError(err)) throw err;
      lastError = err;
      const msg = String(err?.message || '');
      const statusMatch = msg.match(/HTTP (\d+)/);
      if (statusMatch && !isGeminiRetryableStatus(Number(statusMatch[1]), msg)) {
        throw err;
      }
    }
  }
  throw lastError || new Error('All Gemini Stage 2 candidate models failed');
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
    keep_alive: '30m',
    format: 'json',
    ...(typeof think === 'boolean' ? { think } : {}),
    options: {
      num_predict: numPredict,
      temperature,
      seed: twistSeed
    }
  };

  const cleanEndpoint = validateOllamaEndpoint(endpoint);
  const data = await fetchWithTimeout(`${cleanEndpoint}/api/generate`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }, timeoutMs, async (res) => {
    if (!res.ok) {
      const safeErr = formatUpstreamError(await res.text(), res.status, res.statusText);
      throw new Error(`Ollama HTTP ${res.status}: ${safeErr}`);
    }
    return res.json();
  });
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

export function validateAndRepairChoreography(rawTimeline = [], options = {}) {
  const { survived = true, outcomeMode = OUTCOME_MODES.LITERAL } = options;
  let timeline = Array.isArray(rawTimeline) ? [...rawTimeline] : [];

  if (survived) {
    // Re-enforce non-lethal guards whenever final outcome is survived=true
    // (protects CINEMATIC and Wish 3 SECRET_META_LOOPHOLE flips after sanitization).
    timeline = enforceNonLethalTimeline(timeline);
  }

  if (!survived) {
    // Guarantee every LETHAL wish actually executes a decisive fatal beat + climax FX
    const hasFatalBeat = timeline.some((step) => {
      if (step.verb === 'DESTROY_JOINT') {
        const j = String(step.params?.joint || step.params?.joint_name || '').toLowerCase();
        return j === 'neck' || j === 'head' || j === 'all';
      }
      if (step.verb === 'ARENA_HAZARD') {
        const h = String(step.params?.hazard || '').toUpperCase();
        return h === 'FLOOD_LAVA' || h === 'METEOR_SHOWER' || h === 'LASER_SWEEP' || h === 'FLOOD_ACID';
      }
      return false;
    });
    if (!hasFatalBeat) {
      timeline.push({
        time_ms: 2600,
        verb: 'DESTROY_JOINT',
        params: { joint: 'neck', blood_burst: 180 }
      });
    }
    const hasCameraImpact = timeline.some((step) => step.verb === 'CAMERA_FX');
    if (!hasCameraImpact) {
      timeline.push({
        time_ms: 2550,
        verb: 'CAMERA_FX',
        params: { effect: 'SCREEN_SHAKE', intensity: 22, duration_ms: 700 }
      });
    }
  } else if (outcomeMode === OUTCOME_MODES.CINEMATIC) {
    const hasCelebration = timeline.some(
      (step) => step.verb === 'EMIT_PARTICLES' && (step.params?.type === 'GOLD' || step.params?.type === 'SPARK')
    );
    if (!hasCelebration) {
      timeline.push({
        time_ms: 1400,
        verb: 'EMIT_PARTICLES',
        params: { type: 'GOLD', x: 480, y: 180, count: 160, spread: 90 }
      });
    }
  }

  // Always ensure at least one visible beat & chronological order
  if (timeline.length === 0) {
    timeline.push({
      time_ms: 400,
      verb: 'EMIT_PARTICLES',
      params: { type: survived ? 'SPARK' : 'FIRE', x: 480, y: 260, count: 140, spread: 80 }
    });
  }

  return timeline.sort((a, b) => (Number(a.time_ms) || 0) - (Number(b.time_ms) || 0));
}

function sanitizeCustomPropDef(cp, survived) {
  if (!cp || typeof cp !== 'object') return null;
  if (!Array.isArray(cp.matrix) || cp.matrix.length === 0) return null;

  const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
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

  const sanitizedVisualSpec = sanitizeVisualSpec(cp.visual_spec, cp.name || '');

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

  const genieTaunt = clampDialogueText(parsed.genie_taunt);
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
    const filtered = enforceNonLethalTimeline(timeline);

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

  const openingLine = clampDialogueText(
    typeof parsed.opening_line === 'string' && parsed.opening_line.trim()
      ? parsed.opening_line
      : genieTaunt
  );
  const aftermathLine = clampDialogueText(
    typeof parsed.aftermath_line === 'string' && parsed.aftermath_line.trim()
      ? parsed.aftermath_line
      : ''
  );

  return {
    wishText: originalWish,
    survived,
    loophole_score: score,
    genie_taunt: openingLine,
    opening_line: openingLine,
    aftermath_line: aftermathLine,
    loophole_explanation: loopholeExplanation,
    voice_pitch: typeof parsed.voice_pitch === 'number' ? Math.max(0.5, Math.min(1.8, parsed.voice_pitch)) : 1.0,
    custom_prop: customProp,
    choreography_timeline: timeline
  };
}

export async function testProviderConnection(
  provider,
  apiKey,
  endpoint = '',
  targetModel = '',
  hybridGroqKey = '',
  hybridGeminiKey = '',
  stage2Provider = null,
  stage2TargetModel = ''
) {
  const resolvedApiKey = String(apiKey || '').trim();
  const verifyStage2IfNeeded = async (stage1Label) => {
    if (!stage2Provider || stage2Provider === provider) return null;
    if (stage2Provider === 'groq') {
      const s2Key = String(hybridGroqKey || '').trim();
      if (!s2Key) return { success: false, message: `${stage1Label} ok, but Row 2 Groq API Key is required.` };
      const r = await testProviderConnection('groq', s2Key);
      return r.success
        ? { success: true, message: `${stage1Label} & Row 2 Groq Cloud verified!` }
        : { success: false, message: `${stage1Label} ok, but Row 2 failed: ${r.message}` };
    }
    if (stage2Provider === 'gemini') {
      const s2Key = String(hybridGeminiKey || '').trim();
      if (!s2Key) return { success: false, message: `${stage1Label} ok, but Row 2 Gemini API Key is required.` };
      const r = await testProviderConnection('gemini', s2Key);
      return r.success
        ? { success: true, message: `${stage1Label} & Row 2 Gemini Cloud verified!` }
        : { success: false, message: `${stage1Label} ok, but Row 2 failed: ${r.message}` };
    }
    if (stage2Provider === 'ollama_weak') {
      const r = await testProviderConnection('ollama_weak', '', endpoint, stage2TargetModel || targetModel);
      return r.success
        ? { success: true, message: `${stage1Label} & Row 2 Local Model verified!` }
        : { success: false, message: `${stage1Label} ok, but Row 2 Local Model failed: ${r.message}` };
    }
    return null;
  };

  if (provider === 'groq') {
    if (!resolvedApiKey) return { success: false, message: 'Groq API Key is required.' };
    try {
      const res = await fetchWithTimeout('https://api.groq.com/openai/v1/models', {
        headers: { 'Authorization': `Bearer ${resolvedApiKey}` }
      }, 6000);
      const label = targetModel ? ` (${targetModel})` : '';
      if (!res.ok) {
        return { success: false, message: `Groq error (${res.status}): ${res.statusText || 'Request failed'}` };
      }
      const s2Res = await verifyStage2IfNeeded('Groq Cloud');
      return s2Res || { success: true, message: `Groq API connection verified!${label}` };
    } catch (err) {
      return { success: false, message: `Failed to connect to Groq: ${formatUpstreamError(err.message)}` };
    }
  }

  if (provider === 'gemini') {
    if (!resolvedApiKey) return { success: false, message: 'Gemini API Key is required.' };
    try {
      const res = await fetchWithTimeout(
        'https://generativelanguage.googleapis.com/v1beta/models',
        { headers: { 'x-goog-api-key': resolvedApiKey } },
        6000
      );
      const label = targetModel ? ` (${targetModel})` : '';
      if (!res.ok) {
        return { success: false, message: `Gemini error (${res.status}): ${res.statusText || 'Request failed'}` };
      }
      const s2Res = await verifyStage2IfNeeded('Google Gemini');
      return s2Res || { success: true, message: `Google Gemini API connection verified!${label}` };
    } catch (err) {
      return { success: false, message: `Failed to connect to Gemini: ${formatUpstreamError(err.message)}` };
    }
  }

  if (provider === 'ollama' || provider === 'ollama_weak') {
    let ep;
    try {
      ep = validateOllamaEndpoint(endpoint || 'http://localhost:11434');
    } catch (urlErr) {
      return { success: false, message: urlErr.message };
    }
    try {
      const res = await fetchWithTimeout(`${ep}/api/tags`, {}, 6000);
      if (!res.ok) {
        return { success: false, message: `Ollama error (${res.status}): ${res.statusText || 'Request failed'}` };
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
          const cleanHybridGroqKey = typeof hybridGroqKey === 'string' ? hybridGroqKey.trim() : '';
          if (cleanHybridGroqKey) {
            try {
              const groqRes = await fetchWithTimeout('https://api.groq.com/openai/v1/models', {
                headers: { 'Authorization': `Bearer ${cleanHybridGroqKey}` }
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
                message: `Ollama Online ("${targetModel}" ready), but Hybrid Groq check failed: ${formatUpstreamError(groqErr.message)}`
              };
            }
          }
          const cleanHybridGeminiKey = typeof hybridGeminiKey === 'string' ? hybridGeminiKey.trim() : '';
          if (cleanHybridGeminiKey) {
            try {
              const gemRes = await fetchWithTimeout('https://generativelanguage.googleapis.com/v1beta/models', {
                headers: { 'x-goog-api-key': cleanHybridGeminiKey }
              }, 6000);
              if (!gemRes.ok) {
                return {
                  success: false,
                  message: `Ollama Online ("${targetModel}" ready), but Hybrid Gemini key failed: ${gemRes.statusText || gemRes.status}`
                };
              }
              return {
                success: true,
                message: `Ollama Online! Model "${targetModel}" & Hybrid Gemini Stage 2 verified.`
              };
            } catch (gemErr) {
              return {
                success: false,
                message: `Ollama Online ("${targetModel}" ready), but Hybrid Gemini check failed: ${formatUpstreamError(gemErr.message)}`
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
        message: `Could not reach Ollama at ${ep}. Make sure "ollama serve" is running (${formatUpstreamError(err.message)}).`
      };
    }
  }

  return { success: false, message: 'Unknown provider.' };
}
