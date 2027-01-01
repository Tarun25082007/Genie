// Shared constants for the Multi-Provider LLM Director

export const DEFAULT_OLLAMA_MODEL = 'HammerAI/gemma-4-e4b-heretic:latest';
export const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';
export const DEFAULT_GROQ_STAGE2_MODEL = 'llama-3.1-8b-instant';
export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

export const OUTCOME_MODES = Object.freeze({
  CINEMATIC: 'CINEMATIC',
  LITERAL: 'LITERAL',
  LETHAL: 'LETHAL'
});

export const VALID_CHOREOGRAPHY_VERBS = new Set([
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

export const MAX_TIMELINE_STEPS = 24;
export const MAX_SPAWN_PER_STEP = 8;
export const MAX_SPAWN_TOTAL_PROPS = 24;
export const MAX_PARTICLE_COUNT = 300;
export const MAX_PARTICLE_SPREAD = 120;
export const MAX_DIALOGUE_TEXT_LENGTH = 300;
export const MAX_WISH_LENGTH = 280;
export const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
