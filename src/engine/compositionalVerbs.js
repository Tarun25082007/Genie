// Compositional Verb Runtime for Autonomous Props, Keyframe Tweens & Environmental Arena Hazards
import Matter from 'matter-js';
import { CELL_TYPES } from './cellularAutomata.js';
import {
  createPropFromVerb,
  normalizeSpriteDeformation,
  inferSpriteDeformation
} from './proceduralProps.js';
import { vfxSystem } from './vfxSystem.js';
import { random } from '../utils/prng.js';

const { Bodies, Body, World } = Matter;

export const VALID_PROP_BEHAVIORS = new Set([
  'CHARGE_PLAYER',
  'HOMING_SWARM',
  'ORBIT_PLAYER',
  'SHOOT_PROJECTILES',
  'GROW_CONTINUOUSLY',
  'BOUNCE_CHAOS'
]);

const MOVEMENT_PROP_BEHAVIORS = new Set([
  'CHARGE_PLAYER',
  'HOMING_SWARM',
  'ORBIT_PLAYER',
  'BOUNCE_CHAOS'
]);

export const VALID_RAGDOLL_STATES = new Set([
  'BURN',
  'FREEZE',
  'STRETCH',
  'SQUASH',
  'PETRIFY_STONE',
  'LEVITATE',
  'MANIC_PANIC'
]);

export const VALID_ARENA_HAZARDS = new Set([
  'FLOOD_LAVA',
  'FLOOD_ACID',
  'FLOOD_WATER',
  'FLOOD_GOLD',
  'ACID_RAIN',
  'METEOR_SHOWER',
  'LASER_SWEEP',
  'ENCAGE_PLAYER'
]);

const PROJECTILE_TYPE_STYLES = {
  FIRE: { cell: CELL_TYPES.FIRE, color: '#f97316' },
  LAVA: { cell: CELL_TYPES.LAVA, color: '#ef4444' },
  ACID: { cell: CELL_TYPES.ACID, color: '#10b981' },
  ICE: { cell: CELL_TYPES.ICE, color: '#67e8f9' },
  GOLD: { cell: CELL_TYPES.GOLD, color: '#ffd166' },
  OIL: { cell: CELL_TYPES.OIL, color: '#475569' },
  BLOOD: { cell: CELL_TYPES.BLOOD, color: '#dc2626' },
  WATER: { cell: CELL_TYPES.WATER, color: '#38bdf8' },
  SPARK: { cell: CELL_TYPES.SPARK, color: '#fde047' }
};

const ARENA_LEFT = 46;
const ARENA_RIGHT = 914;
const ARENA_TOP = 46;
const ARENA_BOTTOM = 496;
export const MAX_TOTAL_PROPS = 48;

let nextHandleId = 1;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function getPlayerAnchor(ragdoll) {
  const torso = ragdoll?.parts?.torso || ragdoll?.parts?.head;
  return {
    x: torso?.position?.x ?? 480,
    y: torso?.position?.y ?? 440
  };
}

function getBodyApproxSize(body) {
  const b = body?.bounds;
  if (b && b.max && b.min) {
    return {
      w: Math.max(10, b.max.x - b.min.x),
      h: Math.max(10, b.max.y - b.min.y)
    };
  }
  const cd = body?.customData || {};
  return {
    w: cd.width || (cd.radius ? cd.radius * 2 : 40),
    h: cd.height || (cd.radius ? cd.radius * 2 : 40)
  };
}

function scaleBodyUnsheared(body, factor) {
  if (!body || !Number.isFinite(factor) || factor <= 0 || Math.abs(factor - 1) < 1e-4) return;
  const savedAngle = body.angle;
  if (savedAngle !== 0) Body.setAngle(body, 0);
  Body.scale(body, factor, factor);
  if (savedAngle !== 0) Body.setAngle(body, savedAngle);

  if (!body.customData) body.customData = {};
  body.customData.growScale = (body.customData.growScale || 1) * factor;
  if (body.customData.width) body.customData.width *= factor;
  if (body.customData.height) body.customData.height *= factor;
  if (body.customData.radius) body.customData.radius *= factor;
}

export function resolvePropTargets(props = [], lastSpawnedProps = [], target = null) {
  if (!Array.isArray(props) || props.length === 0) return [];
  const dynamicProps = props.filter((b) => b && !b.customData?.isCage);
  if (dynamicProps.length === 0) return [];
  const activeSet = new Set(dynamicProps);
  const key = target ? String(target).toUpperCase() : '';

  if (key === 'ALL') {
    return [...dynamicProps];
  }
  if (key === 'LAST_BATCH' || (!key && Array.isArray(lastSpawnedProps) && lastSpawnedProps.length > 0)) {
    const aliveBatch = (lastSpawnedProps || []).filter((b) => activeSet.has(b));
    if (aliveBatch.length > 0) return aliveBatch;
  }

  return [dynamicProps[dynamicProps.length - 1]];
}

// =========================================================================
// 1. PROP_BEHAVIOR
// =========================================================================
export function registerPropBehavior(behaviorsState, params = {}, props = [], lastSpawnedProps = []) {
  if (!Array.isArray(behaviorsState)) return [];
  const behavior = String(params.behavior || params.type || 'CHARGE_PLAYER').toUpperCase();
  if (!VALID_PROP_BEHAVIORS.has(behavior)) return [];

  const targets = resolvePropTargets(props, lastSpawnedProps, params.target);
  if (targets.length === 0) return [];

  const durationMs = clamp(Number(params.duration_ms) || 3500, 200, 5000);
  const created = [];

  targets.forEach((body, idx) => {
    if (!body || body.isStatic) return;
    if (!body.customData) body.customData = {};

    const isMovement = MOVEMENT_PROP_BEHAVIORS.has(behavior);
    for (let i = behaviorsState.length - 1; i >= 0; i--) {
      const existing = behaviorsState[i];
      if (existing.body !== body) continue;
      if (existing.behavior === behavior || (isMovement && MOVEMENT_PROP_BEHAVIORS.has(existing.behavior))) {
        behaviorsState.splice(i, 1);
      }
    }

    const explicitAnimRaw = params.anim_style ?? params.deformation ?? params.sprite_anim;
    const explicitIsNone = typeof explicitAnimRaw === 'string' && /^(NONE|STATIC)$/i.test(explicitAnimRaw.trim());
    if (explicitIsNone) {
      body.customData.animStyle = null;
    } else if (explicitAnimRaw !== undefined) {
      body.customData.animStyle = normalizeSpriteDeformation(explicitAnimRaw) || body.customData.animStyle || null;
    } else if (!body.customData.animStyle) {
      body.customData.animStyle = inferSpriteDeformation(
        body.customData.customDef?.name || body.customData.propType || body.label,
        behavior
      );
    }

    if (behavior === 'BOUNCE_CHAOS') {
      body.restitution = 0.96;
      body.friction = 0.02;
      body.frictionAir = 0.002;
      const vx = (random() < 0.5 ? -1 : 1) * (10 + random() * 6);
      const vy = -8 - random() * 6;
      Body.setVelocity(body, { x: vx, y: vy });
      Body.setAngularVelocity(body, (random() - 0.5) * 0.35);
    }

    const entry = {
      id: nextHandleId++,
      body,
      behavior,
      remainingMs: durationMs,
      elapsedMs: 0,
      fireAccumulatorMs: 0,
      projectilesFired: 0,
      orbitAngle: (idx / Math.max(1, targets.length)) * Math.PI * 2,
      params: { ...params }
    };
    behaviorsState.push(entry);
    created.push(entry);
  });

  return created;
}

export function stepPropBehaviors(behaviorsState, context = {}, dtMs = 1000 / 60) {
  if (!Array.isArray(behaviorsState) || behaviorsState.length === 0) return;
  const { engine, ragdoll, props = [], cellular = null, isHarmless = false, audioSynth = null } = context;
  const activeProps = new Set(props);
  const playerPos = getPlayerAnchor(ragdoll);
  const dtSec = dtMs / 1000;
  const gravityY = engine?.gravity?.y ?? 1.0;

  for (let i = behaviorsState.length - 1; i >= 0; i--) {
    const entry = behaviorsState[i];
    const body = entry.body;
    if (!body || body.isStatic || !activeProps.has(body) || entry.remainingMs <= 0) {
      behaviorsState.splice(i, 1);
      continue;
    }

    entry.remainingMs -= dtMs;
    entry.elapsedMs += dtMs;

    const mass = Math.max(1, body.mass || 10);
    const dx = playerPos.x - body.position.x;
    const dy = playerPos.y - body.position.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    switch (entry.behavior) {
      case 'CHARGE_PLAYER': {
        const speed = clamp(Number(entry.params.speed) || 16, 4, 30);
        const dirX = Math.abs(dx) > 6 ? Math.sign(dx) : (Math.sign(body.velocity.x) || -1);
        Body.applyForce(body, body.position, {
          x: dirX * 0.0018 * mass,
          y: ny * 0.0005 * mass
        });
        const maxVx = speed;
        if (Math.abs(body.velocity.x) > maxVx) {
          Body.setVelocity(body, { x: Math.sign(body.velocity.x) * maxVx, y: body.velocity.y });
        }
        break;
      }

      case 'HOMING_SWARM': {
        const speed = clamp(Number(entry.params.speed) || 12, 3, 24);
        const weaveAngle = entry.elapsedMs * 0.008 + entry.orbitAngle;
        const perpX = -ny * Math.sin(weaveAngle) * 0.45;
        const perpY = nx * Math.sin(weaveAngle) * 0.45;
        // Neutralize most gravity so swarms fly smoothly toward player
        Body.applyForce(body, body.position, {
          x: (nx + perpX) * 0.0016 * mass,
          y: (ny + perpY) * 0.0016 * mass - gravityY * 0.0009 * mass
        });
        const curSpeed = Math.hypot(body.velocity.x, body.velocity.y);
        if (curSpeed > speed) {
          Body.setVelocity(body, {
            x: (body.velocity.x / curSpeed) * speed,
            y: (body.velocity.y / curSpeed) * speed
          });
        }
        break;
      }

      case 'ORBIT_PLAYER': {
        const radius = clamp(Number(entry.params.radius) || 95, 45, 220);
        const angularSpeed = clamp(Number(entry.params.speed) || 3.4, 0.8, 10);
        entry.orbitAngle += angularSpeed * dtSec;
        const targetX = clamp(playerPos.x + Math.cos(entry.orbitAngle) * radius, ARENA_LEFT, ARENA_RIGHT);
        const targetY = clamp(playerPos.y - 20 + Math.sin(entry.orbitAngle) * (radius * 0.72), ARENA_TOP, ARENA_BOTTOM);
        const vx = clamp((targetX - body.position.x) * 0.25, -22, 22);
        const vy = clamp((targetY - body.position.y) * 0.25, -22, 22);
        Body.applyForce(body, body.position, { x: 0, y: -gravityY * 0.001 * mass });
        Body.setVelocity(body, { x: vx, y: vy });
        break;
      }

      case 'SHOOT_PROJECTILES': {
        const intervalMs = clamp(Number(entry.params.fire_interval_ms) || 450, 180, 1500);
        const maxShots = clamp(Number(entry.params.max_shots) || 8, 1, 16);
        entry.fireAccumulatorMs += dtMs;

        if (entry.fireAccumulatorMs >= intervalMs && entry.projectilesFired < maxShots && props.length < MAX_TOTAL_PROPS) {
          entry.fireAccumulatorMs = 0;
          entry.projectilesFired += 1;

          const shotSpeed = clamp(Number(entry.params.speed) || 14, 5, 24);
          const projKey = String(entry.params.projectile_type || '').toUpperCase();
          const projStyle = PROJECTILE_TYPE_STYLES[projKey] || null;
          const shooterSize = getBodyApproxSize(body);
          const spawnOffset = Math.max(26, Math.max(shooterSize.w, shooterSize.h) * 0.5 + 14);
          const spawnX = clamp(body.position.x + nx * spawnOffset, ARENA_LEFT, ARENA_RIGHT);
          const spawnY = clamp(body.position.y + ny * spawnOffset, ARENA_TOP, ARENA_BOTTOM);
          const shot = Bodies.circle(spawnX, spawnY, 9, {
            mass: isHarmless ? 8 : 35,
            restitution: 0.45,
            friction: 0.3,
            label: 'prop_projectile'
          });
          shot.customData = {
            propType: 'projectile',
            projectileType: projKey || 'SPARK',
            radius: 9,
            color: entry.params.color || projStyle?.color || '#f97316',
            isProjectile: true,
            lifeMs: 2200
          };
          Body.setVelocity(shot, { x: nx * shotSpeed, y: ny * shotSpeed });
          props.push(shot);
          activeProps.add(shot);
          if (engine?.world) World.add(engine.world, shot);
          if (cellular) cellular.spawnCircle(spawnX, spawnY, 10, projStyle?.cell || CELL_TYPES.SPARK, 10);
          audioSynth?.playLaser?.();
        }
        break;
      }

      case 'GROW_CONTINUOUSLY': {
        const ratePerSec = clamp(Number(entry.params.growth_rate) || 0.55, 0.1, 2.0);
        const maxScale = clamp(Number(entry.params.max_scale) || 3.0, 1.2, 4.5);
        const curGrow = body.customData?.growScale || 1;
        const size = getBodyApproxSize(body);

        if (curGrow < maxScale && size.w < 280 && size.h < 280) {
          const stepFactor = Math.min(1 + ratePerSec * dtSec, maxScale / curGrow);
          scaleBodyUnsheared(body, stepFactor);
        }
        break;
      }

      case 'BOUNCE_CHAOS': {
        const speed = Math.hypot(body.velocity.x, body.velocity.y);
        if (speed < 8.5) {
          const boostX = (Math.sign(body.velocity.x) || (random() < 0.5 ? -1 : 1)) * (10 + random() * 5);
          const boostY = -8 - random() * 6;
          Body.setVelocity(body, { x: boostX, y: boostY });
          Body.setAngularVelocity(body, (random() - 0.5) * 0.3);
        }
        break;
      }

      default:
        break;
    }
  }
}

// =========================================================================
// 2. TWEEN_PROP
// =========================================================================
export function registerPropTween(tweensState, params = {}, props = [], lastSpawnedProps = []) {
  if (!Array.isArray(tweensState)) return [];
  const targets = resolvePropTargets(props, lastSpawnedProps, params.target || 'LAST_SPAWNED');
  if (targets.length === 0) return [];

  const durationMs = clamp(Number(params.duration_ms) || 1000, 50, 4500);
  const created = [];

  targets.forEach((body) => {
    if (!body) return;
    // Remove older overlapping tween on the same body
    for (let i = tweensState.length - 1; i >= 0; i--) {
      if (tweensState[i].body === body) tweensState.splice(i, 1);
    }

    const numOrNull = (val) => {
      if (val === null || val === undefined || val === '') return null;
      const n = Number(val);
      return Number.isFinite(n) ? n : null;
    };
    const toXRaw = numOrNull(params.to_x);
    const toYRaw = numOrNull(params.to_y);
    const toAngleRaw = numOrNull(params.to_angle);
    const toScaleRaw = numOrNull(params.to_scale);

    const startScale = body.customData?.growScale || 1;
    const tween = {
      id: nextHandleId++,
      body,
      startX: body.position.x,
      startY: body.position.y,
      startAngle: body.angle || 0,
      startScale,
      toX: toXRaw !== null ? clamp(toXRaw, ARENA_LEFT, ARENA_RIGHT) : null,
      toY: toYRaw !== null ? clamp(toYRaw, ARENA_TOP, ARENA_BOTTOM) : null,
      toAngle: toAngleRaw !== null ? clamp(toAngleRaw, -Math.PI * 8, Math.PI * 8) : null,
      toScale: toScaleRaw !== null && toScaleRaw > 0 ? clamp(toScaleRaw, 0.25, 4.0) : null,
      elapsedMs: 0,
      durationMs,
      ease: params.ease || 'easeInOut'
    };
    tweensState.push(tween);
    created.push(tween);
  });

  return created;
}

export function stepPropTweens(tweensState, context = {}, dtMs = 1000 / 60) {
  if (!Array.isArray(tweensState) || tweensState.length === 0) return;
  const { engine, props = [] } = context;
  const activeProps = new Set(props);
  const gravityY = engine?.gravity?.y ?? 1.0;

  for (let i = tweensState.length - 1; i >= 0; i--) {
    const tw = tweensState[i];
    const body = tw.body;
    if (!body || !activeProps.has(body)) {
      tweensState.splice(i, 1);
      continue;
    }

    tw.elapsedMs += dtMs;
    const u = Math.min(1, tw.elapsedMs / tw.durationMs);
    const t = tw.ease === 'linear' ? u : (u * u * (3 - 2 * u));

    const nextX = tw.toX !== null ? tw.startX + (tw.toX - tw.startX) * t : body.position.x;
    const nextY = tw.toY !== null ? tw.startY + (tw.toY - tw.startY) * t : body.position.y;
    const nextAngle = tw.toAngle !== null ? tw.startAngle + (tw.toAngle - tw.startAngle) * t : (body.angle || 0);
    const velX = tw.toX !== null ? clamp(nextX - body.position.x, -25, 25) : body.velocity.x;
    const velY = tw.toY !== null ? clamp(nextY - body.position.y, -25, 25) : body.velocity.y;

    if (!body.isStatic && tw.toY !== null) {
      Body.applyForce(body, body.position, { x: 0, y: -gravityY * 0.001 * (body.mass || 1) });
    }
    if (tw.toX !== null || tw.toY !== null) {
      Body.setPosition(body, { x: nextX, y: nextY });
    }
    if (tw.toAngle !== null) {
      Body.setAngle(body, nextAngle);
    }
    if (!body.isStatic && (tw.toX !== null || tw.toY !== null)) {
      Body.setVelocity(body, { x: velX, y: velY });
    }

    if (tw.toScale !== null) {
      const targetGrow = tw.startScale + (tw.toScale - tw.startScale) * t;
      const prevGrow = body.customData?.growScale || 1;
      const ratio = targetGrow / Math.max(0.1, prevGrow);
      if (Math.abs(ratio - 1) > 1e-4) {
        scaleBodyUnsheared(body, ratio);
      }
    }

    if (u >= 1) {
      if (!body.isStatic && (tw.toX !== null || tw.toY !== null)) {
        Body.setVelocity(body, {
          x: tw.toX !== null ? velX * 0.25 : body.velocity.x,
          y: tw.toY !== null ? velY * 0.25 : body.velocity.y
        });
      }
      tweensState.splice(i, 1);
    }
  }
}

// =========================================================================
// 3. RAGDOLL_STATE helper
// =========================================================================
export function applyRagdollStateVerb(ragdoll, params = {}, caEngine = null, synth = null, isHarmless = false) {
  if (!ragdoll) return null;
  const requested = String(params.state || 'MANIC_PANIC').toUpperCase();
  const nonLethal = Boolean(params.nonLethal || isHarmless);

  if (typeof ragdoll.applyStateCommand === 'function') {
    return ragdoll.applyStateCommand({ ...params, state: requested, nonLethal }, caEngine, synth);
  }

  return null;
}

// =========================================================================
// 4. ARENA_HAZARD
// =========================================================================
export function registerArenaHazard(hazardsState, params = {}, context = {}) {
  if (!Array.isArray(hazardsState)) return null;
  const hazard = String(params.hazard || params.type || 'FLOOD_GOLD').toUpperCase();
  if (!VALID_ARENA_HAZARDS.has(hazard)) return null;

  const { engine, ragdoll, props = [], cellular = null, audioSynth = null } = context;
  const playerPos = getPlayerAnchor(ragdoll);

  if (hazard === 'ENCAGE_PLAYER') {
    const cx = clamp(params.x ?? playerPos.x, 120, 840);
    const barOpts = { isStatic: true, restitution: 0.1, friction: 0.9, label: 'prop_cage_bar' };

    const leftBar = Bodies.rectangle(cx - 58, 436, 14, 136, barOpts);
    leftBar.customData = { propType: 'cage_bar', width: 14, height: 136, color: '#64748b', isCage: true };

    const rightBar = Bodies.rectangle(cx + 58, 436, 14, 136, barOpts);
    rightBar.customData = { propType: 'cage_bar', width: 14, height: 136, color: '#64748b', isCage: true };

    const topBar = Bodies.rectangle(cx, 361, 130, 14, barOpts);
    topBar.customData = {
      propType: 'cage_bar',
      width: 130,
      height: 14,
      color: '#475569',
      isCage: true,
      cageGrateWidth: 102,
      cageGrateHeight: 136
    };

    const cageBodies = [leftBar, rightBar, topBar];
    cageBodies.forEach((b) => props.push(b));
    if (engine?.world) World.add(engine.world, cageBodies);
    if (cellular) cellular.spawnCircle(cx, 420, 48, CELL_TYPES.SPARK, 28);
    vfxSystem.spawnFloatingText(cx, 340, 'CAGED!', '#94a3b8', 18);
    audioSynth?.playThud?.(1.1);

    return { id: nextHandleId++, hazard, bodies: cageBodies, instant: true };
  }

  const durationMs = clamp(
    Number(params.duration_ms) || (hazard === 'LASER_SWEEP' ? 1800 : 2400),
    400,
    4500
  );

  const entry = {
    id: nextHandleId++,
    hazard,
    elapsedMs: 0,
    durationMs,
    tickAccumulatorMs: 0,
    nonLethal: Boolean(params.nonLethal),
    startX: clamp(params.start_x ?? 80, 60, 900),
    endX: clamp(params.end_x ?? 880, 60, 900),
    beamX: clamp(params.start_x ?? 80, 60, 900),
    params: { ...params }
  };

  if (hazard === 'LASER_SWEEP') {
    audioSynth?.playLaserDisintegrate?.();
  }

  hazardsState.push(entry);
  return entry;
}

export function stepArenaHazards(hazardsState, context = {}, dtMs = 1000 / 60) {
  const { engine, ragdoll, props = [], cellular = null, isHarmless = false, audioSynth = null } = context;

  // Expire temporary projectiles so they never permanently saturate MAX_TOTAL_PROPS
  for (let pIdx = props.length - 1; pIdx >= 0; pIdx--) {
    const p = props[pIdx];
    if (p?.customData?.isProjectile && typeof p.customData.lifeMs === 'number') {
      p.customData.lifeMs -= dtMs;
      if (p.customData.lifeMs <= 0) {
        if (engine?.world) World.remove(engine.world, p);
        props.splice(pIdx, 1);
      }
    }
  }

  if (!Array.isArray(hazardsState) || hazardsState.length === 0) return;

  for (let i = hazardsState.length - 1; i >= 0; i--) {
    const hz = hazardsState[i];
    hz.elapsedMs += dtMs;
    hz.tickAccumulatorMs += dtMs;
    const progress = Math.min(1, hz.elapsedMs / hz.durationMs);
    const nonLethal = Boolean(hz.nonLethal || isHarmless);

    switch (hz.hazard) {
      case 'FLOOD_LAVA': {
        if (cellular) {
          const sx = 80 + Math.floor(random() * 800);
          cellular.spawnCircle(sx, 488, 22, CELL_TYPES.LAVA, 18, (random() - 0.5) * 2, -1);
          cellular.spawnCircle(64, 476, 14, CELL_TYPES.LAVA, 10, 2.5, -0.5);
          cellular.spawnCircle(896, 476, 14, CELL_TYPES.LAVA, 10, -2.5, -0.5);
        }
        break;
      }

      case 'FLOOD_ACID': {
        if (cellular) {
          const sx = 72 + Math.floor(random() * 816);
          cellular.spawnCircle(sx, 490, 20, CELL_TYPES.ACID, 18, (random() - 0.5) * 2, -0.5);
          cellular.spawnCircle(60, 480, 12, CELL_TYPES.ACID, 10, 2.5, 0);
          cellular.spawnCircle(900, 480, 12, CELL_TYPES.ACID, 10, -2.5, 0);
        }
        break;
      }

      case 'FLOOD_WATER': {
        if (cellular) {
          const sx = 72 + Math.floor(random() * 816);
          cellular.spawnCircle(sx, 490, 20, CELL_TYPES.WATER, 20, (random() - 0.5) * 2, -0.5);
          cellular.spawnCircle(60, 480, 12, CELL_TYPES.WATER, 12, 2.5, 0);
          cellular.spawnCircle(900, 480, 12, CELL_TYPES.WATER, 12, -2.5, 0);
        }
        break;
      }

      case 'FLOOD_GOLD': {
        if (cellular) {
          const gx = 90 + Math.floor(random() * 780);
          cellular.spawnCircle(gx, 68, 26, CELL_TYPES.GOLD, 18, (random() - 0.5) * 2, 2);
        }
        if (hz.tickAccumulatorMs >= 320 && props.length < MAX_TOTAL_PROPS) {
          hz.tickAccumulatorMs = 0;
          const spawnX = clamp(320 + random() * 320, ARENA_LEFT, ARENA_RIGHT);
          const goldProps = createPropFromVerb({
            prop_type: 'GOLD_BAR',
            x: spawnX,
            y: 78,
            vx: (random() - 0.5) * 3,
            vy: 8,
            mass: 45,
            scale: 2.5
          });
          goldProps.forEach((b) => {
            props.push(b);
            if (engine?.world) World.add(engine.world, b);
          });
          audioSynth?.playCoin?.();
        }
        break;
      }

      case 'ACID_RAIN': {
        if (cellular) {
          for (let d = 0; d < 4; d++) {
            const rx = 56 + Math.floor(random() * 848);
            cellular.spawnCircle(rx, 52, 8, CELL_TYPES.ACID, 6, (random() - 0.5) * 0.8, 3.2);
          }
        }
        break;
      }

      case 'METEOR_SHOWER': {
        if (hz.tickAccumulatorMs >= 360 && props.length < MAX_TOTAL_PROPS) {
          hz.tickAccumulatorMs = 0;
          const playerPos = getPlayerAnchor(ragdoll);
          const fromLeft = random() < 0.5;
          const mx = clamp(playerPos.x + (fromLeft ? -260 : 260) + (random() - 0.5) * 140, ARENA_LEFT, ARENA_RIGHT);
          const meteors = createPropFromVerb({
            prop_type: 'METEOR',
            x: mx,
            y: 66,
            vx: fromLeft ? 7 + random() * 5 : -(7 + random() * 5),
            vy: 14 + random() * 6,
            mass: nonLethal ? 90 : 320,
            scale: 3.2
          });
          meteors.forEach((m) => {
            props.push(m);
            if (engine?.world) World.add(engine.world, m);
          });
          if (cellular) cellular.spawnCircle(mx, 66, 18, CELL_TYPES.FIRE, 14);
          audioSynth?.playThud?.(0.9);
        }
        break;
      }

      case 'LASER_SWEEP': {
        hz.beamX = hz.startX + (hz.endX - hz.startX) * progress;
        if (cellular) {
          cellular.spawnCircle(hz.beamX, 496, 14, CELL_TYPES.SPARK, 12, (random() - 0.5) * 3, -2);
          cellular.spawnCircle(hz.beamX, 492, 10, CELL_TYPES.FIRE, 6, 0, -1.5);
        }

        if (hz.tickAccumulatorMs >= 260) {
          hz.tickAccumulatorMs = 0;
          audioSynth?.playLaserDisintegrate?.();
        }

        // Apply thermal knockback to ragdoll parts crossed by the vertical beam
        const canApplyBeamDamage = hz.beamDamageCooldownMs === undefined || hz.beamDamageCooldownMs <= 0;
        hz.beamDamageCooldownMs = Math.max(0, (hz.beamDamageCooldownMs || 0) - dtMs);
        let damagedThisTick = false;

        if (ragdoll?.parts) {
          Object.entries(ragdoll.parts).forEach(([partKey, partBody]) => {
            if (!partBody) return;
            if (Math.abs(partBody.position.x - hz.beamX) < 20) {
              Body.applyForce(partBody, partBody.position, {
                x: Math.sign(hz.endX - hz.startX || 1) * 0.004 * (partBody.mass || 2),
                y: -0.002 * (partBody.mass || 2)
              });
              if (!nonLethal && canApplyBeamDamage && !damagedThisTick && !ragdoll.isDead && partKey !== 'head' && partKey !== 'torso') {
                damagedThisTick = true;
                hz.beamDamageCooldownMs = 260;
                ragdoll.burn?.(audioSynth);
                ragdoll.takeDamage?.(18, partBody.position, audioSynth, cellular);
              }
            }
          });
        }

        // Scorch props in beam path
        props.forEach((p) => {
          if (p && !p.isStatic && Math.abs(p.position.x - hz.beamX) < 28) {
            Body.applyForce(p, p.position, { x: 0.0015 * (p.mass || 10), y: -0.002 * (p.mass || 10) });
          }
        });
        break;
      }

      default:
        break;
    }

    if (hz.elapsedMs >= hz.durationMs) {
      hazardsState.splice(i, 1);
    }
  }
}

export function renderArenaHazards(ctx, hazardsState = []) {
  if (!ctx || !Array.isArray(hazardsState) || hazardsState.length === 0) return;

  hazardsState.forEach((hz) => {
    if (hz.hazard === 'LASER_SWEEP') {
      const bx = hz.beamX ?? 480;
      ctx.save();

      // Outer crimson/magenta beam halo
      ctx.strokeStyle = 'rgba(239, 35, 60, 0.45)';
      ctx.lineWidth = 18;
      ctx.shadowColor = '#ef233c';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(bx, 38);
      ctx.lineTo(bx, 504);
      ctx.stroke();

      // Inner white-hot plasma core
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(bx, 38);
      ctx.lineTo(bx, 504);
      ctx.stroke();

      // Emitter lens & floor scorch flare
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bx, 42, 8, 0, Math.PI * 2);
      ctx.arc(bx, 502, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  });
}
