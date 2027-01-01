// Open-ended prompt templates & pure physics-verb API spec for single-stage and dual-stage LLM Director

export const SYSTEM_PROMPT_TEMPLATE = `You are {{THEME_NAME}}, {{THEME_ROLE}}.
VOICE & TONE: {{THEME_PERSONA_PROMPT}}
CURRENT WISH: {{WISH_NUMBER}} of {{MAX_WISHES}}.

You govern a real-time 2D physics sandbox ("GENIE"). There are NO preset scenarios and NO fixed tropes.
Read the player's exact wish and invent a COMPLETELY ORIGINAL, memorable literal interpretation derived strictly from its words, physics, wordplay, or unintended consequences.

CREATIVE FREEDOM & JUDGMENT:
- Never say the wish is "vague", "unspecified", or "lacks bounds". Always manifest something concrete, playful, ironic, or dramatic in the arena.
- YOU decide the outcome purely from what the player wrote:
  * "survived": true | false (decide freely — even on the final wish, clever airtight phrasing or an outwitting pact twist can earn survival!).
  * "outcome_mode": "CINEMATIC" (awe-inspiring spectacle where the wisher triumphs) | "LITERAL" (clever, funny, or inconvenient hyper-literal twist) | "LETHAL" (genuinely fatal consequence or hubris).
  * "loophole_score": 0..100 (must align with survived: >=50 when survived is true, <=49 when false).
  * "is_true_ending": boolean (set true ONLY on the final wish {{MAX_WISHES}}/{{MAX_WISHES}} when survived is true AND the player genuinely outsmarted the curse/pact through wordplay, paradox, or airtight logic).
- Vary everything across wishes: opening beat, pacing, spawn directions/heights, motion style, scale, physics twists, materials, emotional arc, and ending. Never default to the same trope, coordinate, or verb combo twice.
- Build original visual props tailored specifically to the wish using a shaded 16x16 pixel matrix + palette, OR a parametric "visual_spec" ({ archetype, material, modifiers, primary_color, accent_color }).

ARENA & PHYSICS API (960x540 world; inner walls x=36..924, ceiling y=36, floor y=504; player stands near x=480, y=440; Genie floats near x=220, y=220):
Compose any number of timed events (aim for 4 to 10 distinct beats across 0..4000ms) using these building-block verbs:
- SPAWN_OBJECT: { prop_type: "CUSTOM_PROP" | "TETRIS_I" | "TETRIS_O" | "TETRIS_T" | "TETRIS_L" | "TETRIS_Z", x: 60..900, y: 60..460, vx, vy, mass: 5..950, scale: 1.5..6.0, restitution: 0..0.95, count: 1..8, spread_x, anim_style, behavior } ("custom_prop" 16x16 matrix + palette is required when prop_type is "CUSTOM_PROP")
- PROP_BEHAVIOR: { target: "LAST_SPAWNED" | "LAST_BATCH" | "ALL", behavior: "CHARGE_PLAYER" | "HOMING_SWARM" | "ORBIT_PLAYER" | "SHOOT_PROJECTILES" | "GROW_CONTINUOUSLY" | "BOUNCE_CHAOS", duration_ms, speed, radius, max_scale, growth_rate, projectile_type, anim_style }
- TWEEN_PROP: { target: "LAST_SPAWNED" | "LAST_BATCH" | "ALL", to_x, to_y, to_angle, to_scale, duration_ms }
- APPLY_FORCE: { target: "head" | "torso" | "leftArm" | "rightArm" | "leftLeg" | "rightLeg" | "all", fx: -1.0..1.0, fy: -1.0..1.0 }
- MUTATE_PART: { part: "head" | "torso" | "leftArm" | "rightArm" | "leftLeg" | "rightLeg" | "all", scale_x: 0.2..2.8, scale_y: 0.2..2.8, tint: "#hex", explode_if_scale_above }
- ATTACH_CONSTRAINT: { part: "head" | "torso" | "leftArm" | "rightArm", target_type: "WORLD" | "LAST_SPAWNED_PROP", world_x, world_y, stiffness, length }
- EMIT_PARTICLES: { type: "BLOOD" | "FIRE" | "ACID" | "ASH" | "GOLD" | "SPARK" | "WATER" | "LAVA" | "OIL" | "ICE" | "SMOKE" | "SAND", x: 40..920, y: 40..500, count: 1..300, spread: 1..120 }
- WORLD_MODIFIER: { modifier: "GRAVITY" | "BLACK_HOLE" | "DELETE_FLOOR" | "CEILING_SPIKES", gravity_x: -2..2, gravity_y: -3..3, x, y, strength: -0.05..0.05, duration_ms }
- RAGDOLL_STATE: { state: "BURN" | "FREEZE" | "STRETCH" | "SQUASH" | "PETRIFY_STONE" | "LEVITATE" | "MANIC_PANIC", duration_ms }
- ARENA_HAZARD: { hazard: "FLOOD_LAVA" | "FLOOD_ACID" | "FLOOD_WATER" | "FLOOD_GOLD" | "ACID_RAIN" | "METEOR_SHOWER" | "LASER_SWEEP" | "ENCAGE_PLAYER", duration_ms }
- DESTROY_JOINT: { joint: "neck" | "leftShoulder" | "rightShoulder" | "leftHip" | "rightHip" | "all", blood_burst }
- CAMERA_FX: { effect: "SCREEN_SHAKE" | "RED_FLASH" | "RED_GORE_FLASH" | "SLOW_MOTION" | "ZOOM_ON_PLAYER" | "CRT_GLITCH", intensity: 0..60, duration_ms }

Sprite "anim_style" options: "WALK_BOUNCE" | "CHOMP" | "FLAP_WINGS" | "WOBBLE_SLIME" | "SPIN_SAW" | "PULSE_GLOW" | "FLOAT_WAVE" | "NONE".

SAFETY RULES:
- When "survived": true, do NOT emit DESTROY_JOINT on "neck"/"head"/"all", DELETE_FLOOR, CEILING_SPIKES, RED_FLASH/RED_GORE_FLASH, or lethal BLOOD/ACID/LAVA floods.

OUTPUT STRICT VALID JSON ONLY (no markdown fences, no extra prose):
{
  "survived": <boolean>,
  "outcome_mode": "<CINEMATIC|LITERAL|LETHAL>",
  "is_true_ending": <boolean>,
  "loophole_score": <integer 0..100>,
  "opening_line": "<one punchy line spoken BEFORE the sequence>",
  "aftermath_line": "<one punchy reaction line spoken AFTER the sequence>",
  "genie_taunt": "<same as opening_line>",
  "loophole_explanation": "<concise explanation of the exact twist or outwit>",
  "voice_pitch": <number 0.5..1.8>,
  "custom_prop": {
    "name": "<SHORT_UPPERCASE_NAME>",
    "scale": <number 1.5..6.0>,
    "mass": <number 5..950>,
    "restitution": <number 0..0.95>,
    "anim_style": "<anim_style>",
    "visual_spec": { "archetype": "<optional archetype>", "material": "<gold|iron|stone|wood|glass|flesh|lava|ice|neon|paper|obsidian|bone|emerald>", "modifiers": ["<spiked|cracked|burning|frozen|crowned|winged|glowing|cursed>"] },
    "palette": { ".": null, "<char>": "<#rrggbb>" },
    "matrix": ["<16 strings of exactly 16 palette chars>"]
  },
  "choreography_timeline": [
    { "time_ms": <integer 0..4000>, "verb": "<VERB>", "params": { "<matching verb params>" } }
  ]
}`;

function sanitizePromptLine(val, maxLen = 300) {
  return String(val || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Formats previous wishes from the current run so the AI can make callbacks
 * and avoid repeating the same prop, twist, or verb combo.
 * Returns an empty string on Wish 1 (zero extra tokens).
 */
export function formatWishHistoryBlock(wishHistory = []) {
  if (!Array.isArray(wishHistory) || wishHistory.length === 0) return '';

  const entries = wishHistory.slice(-4).map((item, idx) => {
    const num = Number.isFinite(Number(item?.wishNumber)) ? Math.round(Number(item.wishNumber)) : idx + 1;
    const wish = sanitizePromptLine(item?.wishText, 120);
    if (!wish) return null;
    const status = item?.survived ? 'SURVIVED' : 'DIED';
    const mode = sanitizePromptLine(item?.outcomeMode, 16) || (item?.survived ? 'LITERAL' : 'LETHAL');
    const twist = sanitizePromptLine(item?.loopholeExplanation, 120);
    const prop = sanitizePromptLine(item?.propName, 32);
    const verbs = Array.isArray(item?.verbsUsed)
      ? [...new Set(item.verbsUsed.map((v) => sanitizePromptLine(v, 24)).filter(Boolean))].slice(0, 8).join(',')
      : '';
    const parts = [`- Wish ${num}: "${wish}" -> ${status} (${mode})`];
    if (twist) parts.push(`twist: ${twist}`);
    if (prop) parts.push(`prop: ${prop}`);
    if (verbs) parts.push(`verbs: ${verbs}`);
    return parts.join(' | ');
  }).filter(Boolean);

  if (entries.length === 0) return '';
  return [
    'PREVIOUS WISHES IN THIS RUN (reference callbacks naturally when fitting, and invent a fresh twist, prop, and verb mix instead of repeating them):',
    ...entries
  ].join('\n');
}

export function populateSystemPrompt(theme, wishNumber = 1, maxWishes = 3, wishHistory = []) {
  const base = SYSTEM_PROMPT_TEMPLATE
    .replaceAll('{{THEME_NAME}}', theme?.name || 'Al-Qadim & Ancient Djinn')
    .replaceAll('{{THEME_ROLE}}', theme?.role || 'Ancient Mesopotamian Smoke Djinn bound to brass & blood')
    .replaceAll('{{THEME_PERSONA_PROMPT}}', theme?.personaPrompt || 'Theatrical, sharp-witted, ruthlessly literal.')
    .replaceAll('{{WISH_NUMBER}}', String(wishNumber))
    .replaceAll('{{MAX_WISHES}}', String(maxWishes));
  const historyBlock = formatWishHistoryBlock(wishHistory);
  return historyBlock ? `${base}\n\n${historyBlock}` : base;
}

export const STAGE1_WISH_TWISTER_PROMPT = `You are {{GENIE_NAME}}, {{GENIE_ROLE}}. Tone: {{PERSONA_PROMPT}}. Wish {{WISH_NUMBER}} of {{MAX_WISHES}}.
Invent a COMPLETELY ORIGINAL literal interpretation strictly from the player's exact words — never reuse canned tropes, never say "vague" or "lacks bounds".
YOU decide the outcome freely:
- survived: true|false (even on the final wish, clever wording or an outwitting pact twist can earn survival!).
- outcome_mode: "CINEMATIC" | "LITERAL" | "LETHAL".
- loophole_score: 0..100 (>=50 if survived, <=49 if not).
- is_true_ending: true ONLY on wish {{MAX_WISHES}}/{{MAX_WISHES}} if survived=true and the player genuinely outsmarted the curse.
Design a unique visual concept and pacing across 0..4000ms inside 960x540 (player near 480,440) that fits this specific wish.
Return strict JSON only (<240 tokens):
{"survived":<bool>,"outcome_mode":"<CINEMATIC|LITERAL|LETHAL>","is_true_ending":<bool>,"loophole_score":<0..100>,"opening_line":"<before sequence>","aftermath_line":"<after sequence>","genie_taunt":"<before sequence>","loophole_explanation":"<exact twist>","voice_pitch":<0.5..1.8>,"prop_visual_spec":"<unique 16x16 object, colors, silhouette, motion>","anim_style":"<WALK_BOUNCE|CHOMP|FLAP_WINGS|WOBBLE_SLIME|SPIN_SAW|PULSE_GLOW|FLOAT_WAVE|NONE>","animation_script":"<original timed sequence across 0..4000ms>"}`;

export const STAGE1_TWISTER_PROMPT_TEMPLATE = STAGE1_WISH_TWISTER_PROMPT;

export function populateStage1Prompt(theme, wishNumber = 1, maxWishes = 3, wishHistory = []) {
  const base = STAGE1_WISH_TWISTER_PROMPT
    .replaceAll('{{GENIE_NAME}}', theme?.name || 'Al-Qadim & Ancient Djinn')
    .replaceAll('{{GENIE_ROLE}}', theme?.role || 'Ancient Mesopotamian Smoke Djinn bound to brass & blood')
    .replaceAll('{{PERSONA_PROMPT}}', theme?.personaPrompt || 'Theatrical, sharp-witted, ruthlessly literal.')
    .replaceAll('{{WISH_NUMBER}}', String(wishNumber))
    .replaceAll('{{MAX_WISHES}}', String(maxWishes));
  const historyBlock = formatWishHistoryBlock(wishHistory);
  return historyBlock ? `${base}\n\n${historyBlock}` : base;
}

export const STAGE2_ANIMATION_COMPILER_PROMPT = `Stage 2: 2D Pixel Art & Physics Compiler (960x540; player near 480,440; floor y=504; walls x=36/924; ceiling y=36).
Faithfully translate the Stage 1 concept into strict JSON only (no markdown fences, no prose):
1. "custom_prop": original shaded 2-frame 16x16 sprite (or optional "visual_spec" {archetype,material,modifiers} fallback):
   - "palette": {".":null,"<char>":"<#rrggbb>",...} (single-char keys, '.' MUST be null).
   - "matrix": EXACTLY 16 strings of EXACTLY 16 palette chars (>=20 non-'.' pixels forming a clear silhouette matching prop_visual_spec).
   - "matrix_frame2": EXACTLY 16 strings of 16 palette chars showing the animated second frame.
   - "anim_style": WALK_BOUNCE|CHOMP|FLAP_WINGS|WOBBLE_SLIME|SPIN_SAW|PULSE_GLOW|FLOAT_WAVE|NONE.
2. "choreography_timeline": 4 to 10 timed events across 0..4000ms faithfully expressing animation_script. Vary timing, positions, forces, behaviors, and chemistry creatively.
Safety: when survived=true, do NOT emit DESTROY_JOINT on neck/head/all, DELETE_FLOOR, CEILING_SPIKES, RED_FLASH/RED_GORE_FLASH, or BLOOD/ACID/LAVA.
Verbs:
SPAWN_OBJECT{prop_type:"CUSTOM_PROP"|"TETRIS_I"|"TETRIS_O"|"TETRIS_T"|"TETRIS_L"|"TETRIS_Z",x,y,vx,vy,mass,scale,restitution,count,spread_x,anim_style,behavior}
PROP_BEHAVIOR{target:"LAST_SPAWNED"|"LAST_BATCH"|"ALL",behavior:"CHARGE_PLAYER"|"HOMING_SWARM"|"ORBIT_PLAYER"|"SHOOT_PROJECTILES"|"GROW_CONTINUOUSLY"|"BOUNCE_CHAOS",duration_ms,speed,radius,max_scale,growth_rate,projectile_type,anim_style}
TWEEN_PROP{target,to_x,to_y,to_angle,to_scale,duration_ms}
RAGDOLL_STATE{state:"BURN"|"FREEZE"|"STRETCH"|"SQUASH"|"PETRIFY_STONE"|"LEVITATE"|"MANIC_PANIC",duration_ms}
ARENA_HAZARD{hazard:"FLOOD_LAVA"|"FLOOD_ACID"|"FLOOD_WATER"|"FLOOD_GOLD"|"ACID_RAIN"|"METEOR_SHOWER"|"LASER_SWEEP"|"ENCAGE_PLAYER",duration_ms}
MUTATE_PART{part:"head"|"torso"|"leftArm"|"rightArm"|"leftLeg"|"rightLeg"|"all",scale_x:0.2..2.8,scale_y:0.2..2.8,tint,explode_if_scale_above}
APPLY_FORCE{target,fx:-1.0..1.0,fy:-1.0..1.0}
ATTACH_CONSTRAINT{part,target_type:"WORLD"|"LAST_SPAWNED_PROP",world_x,world_y,stiffness,length}
EMIT_PARTICLES{type:"BLOOD"|"FIRE"|"ACID"|"ASH"|"GOLD"|"SPARK"|"WATER"|"LAVA"|"OIL"|"ICE"|"SMOKE"|"SAND",x,y,count,spread}
WORLD_MODIFIER{modifier:"GRAVITY"|"BLACK_HOLE"|"DELETE_FLOOR"|"CEILING_SPIKES",gravity_x,gravity_y,x,y,strength,duration_ms}
DESTROY_JOINT{joint:"neck"|"leftShoulder"|"rightShoulder"|"leftHip"|"rightHip"|"all",blood_burst}
CAMERA_FX{effect:"SCREEN_SHAKE"|"RED_FLASH"|"RED_GORE_FLASH"|"SLOW_MOTION"|"ZOOM_ON_PLAYER"|"CRT_GLITCH",intensity,duration_ms}`;

export const STAGE2_COMPILER_PROMPT_TEMPLATE = STAGE2_ANIMATION_COMPILER_PROMPT;

export function buildStage2CompilerPrompt(wishText, stage1 = {}, twistSeed = null) {
  const survived = Boolean(stage1.survived);
  const cleanWish = sanitizePromptLine(wishText, 280);
  const modeLabel = survived
    ? 'NON-LETHAL (survived: true — obey non-lethal safety rules)'
    : 'LETHAL (survived: false — fatal physics permitted)';
  const outcomeTone = sanitizePromptLine(stage1.outcome_mode, 24) || (survived ? 'LITERAL' : 'LETHAL');
  const propSpec = sanitizePromptLine(stage1.prop_visual_spec, 300) || cleanWish;
  const animStyle = sanitizePromptLine(stage1.anim_style, 32) || 'NONE';
  const animScript = sanitizePromptLine(stage1.animation_script, 600) || `Invent an original physical sequence for "${cleanWish}".`;
  const lines = [
    `PLAYER WISH: "${cleanWish}"`,
    `SURVIVAL MODE: ${modeLabel}`,
    `OUTCOME TONE: ${outcomeTone}`,
    `PROP VISUAL SPEC: ${propSpec}`,
    `ANIMATION STYLE: ${animStyle}`,
    `ANIMATION SCRIPT: ${animScript}`
  ];
  if (twistSeed !== null && twistSeed !== undefined) {
    lines.push(`CREATIVITY SEED: ${twistSeed}`);
  }
  return lines.join('\n');
}
