import test from 'node:test';
import assert from 'node:assert/strict';
import Matter from 'matter-js';
import { CellularAutomataEngine, CELL_TYPES } from '../src/engine/cellularAutomata.js';
import { PlayerRagdoll } from '../src/engine/ragdoll.js';
import {
  createPropFromVerb,
  VALID_SPRITE_DEFORMATIONS,
  normalizeSpriteDeformation,
  inferSpriteDeformation,
  computeSpriteDeformationTransform,
  renderPropBody
} from '../src/engine/proceduralProps.js';
import {
  MAX_TOTAL_PROPS,
  registerPropBehavior,
  stepPropBehaviors,
  registerPropTween,
  stepPropTweens,
  applyRagdollStateVerb,
  registerArenaHazard,
  stepArenaHazards,
  resolvePropTargets
} from '../src/engine/compositionalVerbs.js';
import { setRandomSeed } from '../src/utils/prng.js';

const { Engine, World, Bodies } = Matter;

function setupSandboxWorld() {
  const engine = Engine.create({ gravity: { x: 0, y: 1.0 } });
  const floor = Bodies.rectangle(480, 504 + 150, 1560, 300, { isStatic: true, friction: 0.9 });
  const ceiling = Bodies.rectangle(480, 36 - 150, 1560, 300, { isStatic: true });
  const leftWall = Bodies.rectangle(36 - 150, 270, 300, 1140, { isStatic: true });
  const rightWall = Bodies.rectangle(924 + 150, 270, 300, 1140, { isStatic: true });
  World.add(engine.world, [floor, ceiling, leftWall, rightWall]);

  const ragdoll = new PlayerRagdoll(engine.world, 480, 440);
  const cellular = new CellularAutomataEngine(320, 180);
  const props = [];
  return { engine, ragdoll, cellular, props };
}

function makeRuntimeProp(name = 'RUNTIME_PROP', animStyle = 'PULSE_GLOW') {
  return {
    name,
    scale: 4,
    mass: 180,
    anim_style: animStyle,
    palette: { '.': null, A: '#f59e0b', B: '#38bdf8' },
    matrix: Array.from({ length: 16 }, () => '..AAAAAAAAAAAA..')
  };
}

test('PROP_BEHAVIOR supports all 6 autonomous behaviors (charge, swarm, orbit, shoot, grow, bounce)', () => {
  setRandomSeed(12345);
  const { engine, ragdoll, cellular, props } = setupSandboxWorld();
  const behaviors = [];

  // 1. CHARGE_PLAYER + HOMING_SWARM + ORBIT_PLAYER
  const [charger] = createPropFromVerb({ prop_type: 'CUSTOM_PROP', x: 180, y: 400, vx: 0, vy: 0 }, makeRuntimeProp('CHARGING_STAG', 'WALK_BOUNCE'));
  const [orbiter] = createPropFromVerb({ prop_type: 'GOLD_BAR', x: 600, y: 300, vx: 0, vy: 0 });
  const [shooter] = createPropFromVerb({ prop_type: 'CUSTOM_PROP', x: 200, y: 160, vx: 0, vy: 0 }, makeRuntimeProp('ICE_TURRET', 'CHOMP'));
  const [grower] = createPropFromVerb({ prop_type: 'CUSTOM_PROP', x: 750, y: 380, vx: 0, vy: 0 }, makeRuntimeProp('GROWING_WEIGHT', 'PULSE_GLOW'));
  const [bouncer] = createPropFromVerb({ prop_type: 'CUSTOM_PROP', x: 320, y: 200, vx: 0, vy: 0 }, makeRuntimeProp('SPIKED_ORB', 'SPIN_SAW'));
  props.push(charger, orbiter, shooter, grower, bouncer);
  World.add(engine.world, props);

  registerPropBehavior(behaviors, { behavior: 'CHARGE_PLAYER', target: 'LAST_SPAWNED' }, [charger], [charger]);
  registerPropBehavior(behaviors, { behavior: 'ORBIT_PLAYER', radius: 95 }, [orbiter], [orbiter]);
  registerPropBehavior(behaviors, { behavior: 'SHOOT_PROJECTILES', fire_interval_ms: 200, projectile_type: 'ICE' }, [shooter], [shooter]);
  registerPropBehavior(behaviors, { behavior: 'GROW_CONTINUOUSLY', growth_rate: 1.5, max_scale: 2.5 }, [grower], [grower]);
  registerPropBehavior(behaviors, { behavior: 'BOUNCE_CHAOS' }, [bouncer], [bouncer]);

  assert.equal(bouncer.restitution, 0.96);
  const initWidth = grower.bounds.max.x - grower.bounds.min.x;

  for (let i = 0; i < 30; i++) {
    stepPropBehaviors(behaviors, { engine, ragdoll, props, cellular, isHarmless: true }, 1000 / 60);
    Engine.update(engine, 1000 / 60);
  }

  assert.ok(charger.position.x > 180, 'CHARGE_PLAYER should accelerate prop right toward player at x=480');
  assert.ok(Math.hypot(orbiter.velocity.x, orbiter.velocity.y) > 0.5, 'ORBIT_PLAYER should keep orbiting prop moving');
  assert.ok(
    props.some((b) => b.customData?.isProjectile && b.customData?.projectileType === 'ICE' && b.customData?.color === '#67e8f9'),
    'SHOOT_PROJECTILES should spawn projectiles styled by projectile_type'
  );
  const finalWidth = grower.bounds.max.x - grower.bounds.min.x;
  assert.ok(finalWidth > initWidth * 1.15, `GROW_CONTINUOUSLY should expand bounds (${initWidth} -> ${finalWidth})`);

  // HOMING_SWARM across batch
  const swarmBodies = createPropFromVerb({ prop_type: 'CUSTOM_PROP', x: 140, y: 140, vx: 0, vy: 0, count: 3 }, makeRuntimeProp('SWARM_DRONE', 'FLAP_WINGS'));
  swarmBodies.forEach((b) => { props.push(b); World.add(engine.world, b); });
  registerPropBehavior(behaviors, { behavior: 'HOMING_SWARM' }, props, swarmBodies);
  for (let i = 0; i < 25; i++) {
    stepPropBehaviors(behaviors, { engine, ragdoll, props, cellular }, 1000 / 60);
    Engine.update(engine, 1000 / 60);
  }
  assert.ok(swarmBodies[0].position.x > 140 && swarmBodies[0].position.y > 140);
  setRandomSeed(null);
});

test('TWEEN_PROP smoothly animates position, angle, and scale over duration_ms', () => {
  const { engine, props } = setupSandboxWorld();
  const [claw] = createPropFromVerb({ prop_type: 'CUSTOM_PROP', x: 200, y: 120, vx: 0, vy: 0 }, makeRuntimeProp('MECHANICAL_CLAW', 'CHOMP'));
  props.push(claw);
  World.add(engine.world, claw);

  const tweens = [];
  registerPropTween(tweens, {
    target: 'LAST_SPAWNED',
    to_x: 480,
    to_y: 360,
    to_angle: Math.PI / 2,
    to_scale: 1.8,
    duration_ms: 500
  }, props);

  for (let i = 0; i < 31; i++) {
    stepPropTweens(tweens, { engine, props }, 1000 / 60);
    Engine.update(engine, 1000 / 60);
  }

  assert.equal(tweens.length, 0, 'Completed tween should clean itself up');
  assert.ok(Math.abs(claw.position.x - 480) < 30, `Expected x near 480, got ${claw.position.x}`);
  assert.ok(Math.abs(claw.position.y - 360) < 30, `Expected y near 360, got ${claw.position.y}`);
  assert.ok((claw.customData?.growScale || 1) > 1.7);
});

test('RAGDOLL_STATE transitions BURN, FREEZE, STRETCH, SQUASH (non-lethal & lethal), PETRIFY_STONE, LEVITATE, MANIC_PANIC', () => {
  const { engine, ragdoll, cellular } = setupSandboxWorld();

  applyRagdollStateVerb(ragdoll, { state: 'BURN', nonLethal: true }, cellular, null, true);
  assert.equal(ragdoll.state, 'BURNING');

  applyRagdollStateVerb(ragdoll, { state: 'FREEZE', nonLethal: true }, cellular, null, true);
  assert.equal(ragdoll.state, 'FROZEN');

  applyRagdollStateVerb(ragdoll, { state: 'STRETCH', nonLethal: true }, cellular, null, true);
  assert.equal(ragdoll.state, 'STRETCHED');
  assert.ok(ragdoll.partScales.torso.y > 1.2);

  applyRagdollStateVerb(ragdoll, { state: 'SQUASH', nonLethal: true }, cellular, null, true);
  assert.equal(ragdoll.state, 'SQUASHED');
  assert.equal(ragdoll.isDead, false);

  applyRagdollStateVerb(ragdoll, { state: 'PETRIFY_STONE', nonLethal: true }, cellular, null, true);
  assert.equal(ragdoll.state, 'PETRIFIED');
  assert.equal(ragdoll.partTints.head, '#94a3b8');

  applyRagdollStateVerb(ragdoll, { state: 'LEVITATE', duration_ms: 600, nonLethal: true }, cellular, null, true);
  assert.equal(ragdoll.state, 'LEVITATING');
  ragdoll.update(cellular, 960, 540, null, 700);
  assert.notEqual(ragdoll.state, 'LEVITATING', 'Levitation timer should restore normal state on expiry');

  applyRagdollStateVerb(ragdoll, { state: 'MANIC_PANIC', nonLethal: true }, cellular, null, true);
  assert.equal(ragdoll.state, 'PANIC');
  assert.equal(ragdoll.sanityStage, 'INSANE');

  // Non-lethal acid contact never explodes ragdoll limbs
  for (let i = 0; i < 60; i++) {
    ragdoll.onAcidContact('torso', cellular, null, true);
  }
  assert.ok(ragdoll.acidCorrosion.torso <= 25);
  assert.equal(ragdoll.isDead, false);

  // Lethal squash sets isDead = true
  applyRagdollStateVerb(ragdoll, { state: 'SQUASH', nonLethal: false }, cellular, null, false);
  assert.equal(ragdoll.isDead, true);
});

test('ARENA_HAZARD executes ENCAGE_PLAYER, FLOOD_LAVA, FLOOD_ACID, FLOOD_GOLD, ACID_RAIN, METEOR_SHOWER, LASER_SWEEP', () => {
  setRandomSeed(777);
  const { engine, ragdoll, cellular, props } = setupSandboxWorld();
  const hazards = [];

  // 1. ENCAGE_PLAYER spawns 3 cage walls around torso
  registerArenaHazard(hazards, { hazard: 'ENCAGE_PLAYER' }, { engine, ragdoll, props, cellular });
  const cageBars = props.filter((b) => b.customData?.isCage);
  assert.equal(cageBars.length, 3);

  // 2. FLOOD_GOLD + FLOOD_WATER + ACID_RAIN + FLOOD_LAVA + METEOR_SHOWER + LASER_SWEEP
  registerArenaHazard(hazards, { hazard: 'FLOOD_GOLD', duration_ms: 800 }, { engine, ragdoll, props, cellular });
  registerArenaHazard(hazards, { hazard: 'FLOOD_WATER', duration_ms: 800 }, { engine, ragdoll, props, cellular });
  registerArenaHazard(hazards, { hazard: 'ACID_RAIN', duration_ms: 800 }, { engine, ragdoll, props, cellular });
  registerArenaHazard(hazards, { hazard: 'FLOOD_LAVA', duration_ms: 800 }, { engine, ragdoll, props, cellular });
  registerArenaHazard(hazards, { hazard: 'METEOR_SHOWER', duration_ms: 900 }, { engine, ragdoll, props, cellular });
  registerArenaHazard(hazards, { hazard: 'LASER_SWEEP', start_x: 100, end_x: 800, duration_ms: 800 }, { engine, ragdoll, props, cellular });

  for (let i = 0; i < 30; i++) {
    stepArenaHazards(hazards, { engine, ragdoll, props, cellular, isHarmless: true }, 1000 / 60);
    Engine.update(engine, 1000 / 60);
  }

  let goldCount = 0;
  let lavaCount = 0;
  let acidCount = 0;
  let waterCount = 0;
  for (let idx = 0; idx < cellular.cells.length; idx++) {
    const c = cellular.cells[idx];
    if (c === CELL_TYPES.GOLD) goldCount++;
    else if (c === CELL_TYPES.LAVA) lavaCount++;
    else if (c === CELL_TYPES.ACID) acidCount++;
    else if (c === CELL_TYPES.WATER) waterCount++;
  }

  assert.ok(goldCount > 0, 'FLOOD_GOLD should spawn GOLD cells');
  assert.ok(lavaCount > 0, 'FLOOD_LAVA should spawn LAVA cells');
  assert.ok(acidCount > 0, 'ACID_RAIN should spawn ACID cells');
  assert.ok(waterCount > 0, 'FLOOD_WATER should spawn WATER cells');
  assert.ok(props.some((p) => p.customData?.propType === 'meteor'), 'METEOR_SHOWER should spawn METEOR props');
  assert.ok(props.some((p) => p.customData?.propType === 'gold_bar'), 'FLOOD_GOLD should spawn GOLD_BAR props');

  const activeLaser = hazards.find((h) => h.hazard === 'LASER_SWEEP');
  assert.ok(activeLaser && activeLaser.beamX > 150, `LASER_SWEEP should advance beamX from 100, got ${activeLaser?.beamX}`);
  setRandomSeed(null);
});

test('Terraria / Stardew Valley procedural sprite deformations cover WALK_BOUNCE, CHOMP, FLAP_WINGS, WOBBLE_SLIME, SPIN_SAW, PULSE_GLOW', () => {
  assert.deepEqual(
    Array.from(VALID_SPRITE_DEFORMATIONS).sort(),
    ['CHOMP', 'FLAP_WINGS', 'PULSE_GLOW', 'SPIN_SAW', 'WALK_BOUNCE', 'WOBBLE_SLIME']
  );

  // 1. Automatic inference from prop names, normalization aliases, and PROP_BEHAVIOR fallback
  assert.equal(normalizeSpriteDeformation('FLOAT_WAVE'), 'PULSE_GLOW');
  assert.equal(normalizeSpriteDeformation('NONE'), null);
  assert.equal(inferSpriteDeformation('PROCEDURAL_HORNED_DEER'), 'WALK_BOUNCE');
  assert.equal(inferSpriteDeformation('GIANT_SHARK_JAW'), 'CHOMP');
  assert.equal(inferSpriteDeformation('PROCEDURAL_FIRE_DRAGON'), 'FLAP_WINGS');
  assert.equal(inferSpriteDeformation('TOXIC_SLIME_BLOB'), 'WOBBLE_SLIME');
  assert.equal(inferSpriteDeformation('BUZZSAW_BLADE'), 'SPIN_SAW');
  assert.equal(inferSpriteDeformation('ARCANE_CRYSTAL_ORB'), 'PULSE_GLOW');
  assert.equal(inferSpriteDeformation('MYSTERY_BOX', 'BOUNCE_CHAOS'), 'WOBBLE_SLIME');

  // 2. createPropFromVerb respects explicit anim_style, NONE opt-out, and infers living sprites
  const [explicitChomp] = createPropFromVerb({ prop_type: 'CUSTOM_PROP', x: 120, y: 400, anim_style: 'CHOMP' }, makeRuntimeProp('RUNTIME_CHEST', 'PULSE_GLOW'));
  assert.equal(explicitChomp.customData.animStyle, 'CHOMP');

  const [optedOut] = createPropFromVerb({ prop_type: 'CUSTOM_PROP', x: 120, y: 400, anim_style: 'NONE' }, makeRuntimeProp('DRAGON_STATUE', 'FLAP_WINGS'));
  assert.equal(optedOut.customData.animStyle, null);

  // 3. Transform kinematics across timeMs for all 6 modes
  const walkDeform = computeSpriteDeformationTransform('WALK_BOUNCE', 250, explicitChomp);
  assert.ok(walkDeform.offsetY <= 0 && walkDeform.offsetY < -0.5, `WALK_BOUNCE should hop upward: ${walkDeform.offsetY}`);

  const chompDeform = computeSpriteDeformationTransform('CHOMP', 180, explicitChomp);
  assert.ok(chompDeform.jawAngle > 0, `CHOMP should open jaws: ${chompDeform.jawAngle}`);

  const flapDeform = computeSpriteDeformationTransform('FLAP_WINGS', 120, explicitChomp);
  assert.ok(Math.abs(flapDeform.wingAngle) > 0.05, `FLAP_WINGS should flap outer wings: ${flapDeform.wingAngle}`);

  const slimeDeform = computeSpriteDeformationTransform('WOBBLE_SLIME', 200, explicitChomp);
  assert.ok(Math.abs(slimeDeform.scaleX - 1) > 0.05 && Math.abs(slimeDeform.scaleX * slimeDeform.scaleY - 1) < 0.05);

  const saw1 = computeSpriteDeformationTransform('SPIN_SAW', 100, explicitChomp);
  const saw2 = computeSpriteDeformationTransform('SPIN_SAW', 300, explicitChomp);
  assert.ok(saw2.angleOffset > saw1.angleOffset + 1.0, 'SPIN_SAW should rotate continuously over time');

  const glowDeform = computeSpriteDeformationTransform('PULSE_GLOW', 160, explicitChomp);
  assert.ok(glowDeform.glowAlpha > 0 && glowDeform.glowRadiusScale > 1.0);

  // 4. registerPropBehavior applies explicit or inferred anim_style
  const behaviors = [];
  const [staticProp] = createPropFromVerb({ prop_type: 'CUSTOM_PROP', x: 200, y: 300 }, makeRuntimeProp('IRON_BLOCK', 'NONE'));
  registerPropBehavior(behaviors, { behavior: 'BOUNCE_CHAOS', anim_style: 'SPIN_SAW' }, [staticProp]);
  assert.equal(staticProp.customData.animStyle, 'SPIN_SAW');

  // 5. renderPropBody executes smoothly with mock 2D canvas including CHOMP, FLAP_WINGS, gold_bar, meteor & geometric primitives
  const originalDocument = globalThis.document;
  try {
    let drawImageCalls = 0;
    const scaleCalls = [];
    const createdCanvases = [];
    const mockOffscreenCtx = {
      imageSmoothingEnabled: true,
      fillStyle: '#000',
      fillRect() {}
    };
    globalThis.document = {
      createElement: () => {
        const c = {
          width: 48,
          height: 48,
          getContext: () => mockOffscreenCtx
        };
        createdCanvases.push(c);
        return c;
      }
    };

    const mockRenderCtx = {
      imageSmoothingEnabled: true,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      save() {},
      restore() {},
      translate() {},
      rotate() {},
      scale(sx, sy) {
        scaleCalls.push([sx, sy]);
      },
      transform() {},
      beginPath() {},
      closePath() {},
      arc() {},
      moveTo() {},
      lineTo() {},
      fill() {},
      stroke() {},
      fillRect() {},
      strokeRect() {},
      quadraticCurveTo() {},
      createRadialGradient: () => ({ addColorStop() {} }),
      drawImage() {
        drawImageCalls++;
      }
    };

    const customDef = {
      name: 'CHOMPING_MIMIC',
      scale: 3,
      anim_style: 'CHOMP',
      palette: { '.': null, 'X': '#ef4444' },
      matrix: Array.from({ length: 16 }, () => 'XXXXXXXXXXXXXXXX'),
      matrix_frame2: Array.from({ length: 16 }, () => '........XXXXXXXX')
    };
    const [chompBody] = createPropFromVerb({ type: 'CUSTOM_PROP', x: 220, y: 320, vx: -10 }, customDef);
    renderPropBody(mockRenderCtx, chompBody, 100);
    renderPropBody(mockRenderCtx, chompBody, 240);
    assert.equal(drawImageCalls, 4, 'CHOMP should draw upper & lower jaw halves cleanly across both frames');
    assert.ok(scaleCalls.some(([sx, sy]) => sx === -1 && sy === 1), 'Moving left should flip directional sprite horizontally');
    assert.ok(createdCanvases.length >= 2, 'matrix_frame2 at t=240ms should generate second animation frame sprite');

    drawImageCalls = 0;
    const [flapBody] = createPropFromVerb({ prop_type: 'CUSTOM_PROP', x: 220, y: 320, anim_style: 'FLAP_WINGS' }, customDef);
    renderPropBody(mockRenderCtx, flapBody, 100);
    assert.equal(drawImageCalls, 3, 'FLAP_WINGS should draw left wing, torso, and right wing slices cleanly');

    const [glowBody] = createPropFromVerb({ prop_type: 'CUSTOM_PROP', x: 220, y: 320, anim_style: 'PULSE_GLOW' }, makeRuntimeProp('GLOW_ORB', 'PULSE_GLOW'));
    renderPropBody(mockRenderCtx, glowBody, 240);

    const [goldBody] = createPropFromVerb({ prop_type: 'GOLD_BAR', x: 240, y: 320 });
    renderPropBody(mockRenderCtx, goldBody, 240);

    const [meteorBody] = createPropFromVerb({ prop_type: 'METEOR', x: 280, y: 320 });
    renderPropBody(mockRenderCtx, meteorBody, 240);

    const [geomCircle] = createPropFromVerb({ prop_type: 'GEOMETRIC', shape: 'circle', x: 300, y: 320 });
    renderPropBody(mockRenderCtx, geomCircle, 240);
  } finally {
    globalThis.document = originalDocument;
  }
});

test('registerPropBehavior evicts conflicting movement behaviors, computes scaled projectile offset, and sanitizes tweens', () => {
  const { engine, ragdoll, cellular, props } = setupSandboxWorld();
  const [boss] = createPropFromVerb({ prop_type: 'CUSTOM_PROP', x: 240, y: 260, scale: 2.0 }, makeRuntimeProp('SHOOTER_BOSS', 'PULSE_GLOW'));
  props.push(boss);
  World.add(engine.world, boss);

  const behaviors = [];
  registerPropBehavior(behaviors, { behavior: 'CHARGE_PLAYER', target: 'LAST_SPAWNED' }, props, [boss]);
  registerPropBehavior(behaviors, { behavior: 'SHOOT_PROJECTILES', target: 'LAST_SPAWNED', fire_interval_ms: 50, projectile_type: 'FIRE' }, props, [boss]);
  registerPropBehavior(behaviors, { behavior: 'ORBIT_PLAYER', target: 'LAST_SPAWNED', radius: 90 }, props, [boss]);

  const movementCount = behaviors.filter((b) => b.body === boss && (b.behavior === 'CHARGE_PLAYER' || b.behavior === 'ORBIT_PLAYER')).length;
  const shootCount = behaviors.filter((b) => b.body === boss && b.behavior === 'SHOOT_PROJECTILES').length;
  assert.equal(movementCount, 1, 'ORBIT_PLAYER should replace conflicting CHARGE_PLAYER movement behavior');
  assert.equal(shootCount, 1, 'Non-movement SHOOT_PROJECTILES behavior should stack cleanly');

  // fire_interval_ms: 50 clamps to minimum 180ms interval, so 6 x 20ms = 120ms stays silent
  for (let i = 0; i < 6; i++) {
    stepPropBehaviors(behaviors, { engine, ragdoll, props, cellular, isHarmless: true }, 20);
  }
  assert.equal(props.some((b) => b.customData?.isProjectile), false, 'Clamped minimum 200ms fire interval must prevent firing at 120ms');

  // Step another 10 x 20ms (total 320ms >= 180ms) to trigger shot
  for (let i = 0; i < 10; i++) {
    stepPropBehaviors(behaviors, { engine, ragdoll, props, cellular, isHarmless: true }, 20);
  }
  const proj = props.find((b) => b.customData?.isProjectile);
  assert.ok(proj, 'SHOOT_PROJECTILES should spawn projectile');
  const distFromShooter = Math.hypot(proj.position.x - boss.position.x, proj.position.y - boss.position.y);
  const shooterHalfExtent = Math.max(boss.bounds.max.x - boss.bounds.min.x, boss.bounds.max.y - boss.bounds.min.y) * 0.5;
  assert.ok(distFromShooter >= shooterHalfExtent, `Projectile should spawn outside scaled shooter bounds (${distFromShooter} vs ${shooterHalfExtent})`);

  // Tween ignores non-finite target fields cleanly
  const tweens = [];
  registerPropTween(tweens, { target: 'LAST_SPAWNED', to_x: Number.NaN, to_y: 'bad', to_angle: Number.POSITIVE_INFINITY, to_scale: -1 }, props, [boss]);
  assert.equal(tweens.length, 1);
  assert.equal(tweens[0].toX, null);
  assert.equal(tweens[0].toY, null);
  assert.equal(tweens[0].toAngle, null);
  assert.equal(tweens[0].toScale, null);
});

test('Regression: ENCAGE_PLAYER static cage bars are ignored by resolvePropTargets LAST_SPAWNED and ALL', () => {
  const { engine, ragdoll, props } = setupSandboxWorld();
  const [dynProp] = createPropFromVerb({ prop_type: 'CUSTOM_PROP', x: 200, y: 300 }, makeRuntimeProp('MY_ORB', 'PULSE_GLOW'));
  props.push(dynProp);
  World.add(engine.world, dynProp);
  const lastSpawned = [dynProp];

  const hazards = [];
  registerArenaHazard(hazards, { hazard: 'ENCAGE_PLAYER', duration_ms: 2000 }, { engine, ragdoll, props });

  assert.ok(props.some((b) => b.customData?.isCage), 'ENCAGE_PLAYER should spawn isCage static bars');
  const lastTargets = resolvePropTargets(props, lastSpawned, 'LAST_SPAWNED');
  const allTargets = resolvePropTargets(props, lastSpawned, 'ALL');

  assert.deepEqual(lastTargets, [dynProp]);
  assert.deepEqual(allTargets, [dynProp]);
  assert.equal(MAX_TOTAL_PROPS, 48);
});

test('Regression: LASER_SWEEP throttles damage, projectiles expire, squash zeroes health, and non-lethal BURN extinguishes', () => {
  const { engine, ragdoll, props, cellular } = setupSandboxWorld();

  // 1. LASER_SWEEP deals throttled damage (not every 16ms tick)
  const hazards = [];
  registerArenaHazard(hazards, {
    hazard: 'LASER_SWEEP',
    start_x: ragdoll.parts.rightArm.position.x,
    end_x: ragdoll.parts.rightArm.position.x,
    duration_ms: 1000
  }, { engine, ragdoll, props, cellular, isHarmless: false });
  for (let i = 0; i < 6; i++) {
    stepArenaHazards(hazards, { engine, ragdoll, props, cellular, isHarmless: false }, 16.67);
  }
  assert.equal(ragdoll.health, 82, 'LASER_SWEEP should damage once per cooldown window (100 - 18 = 82), not every tick');

  // 2. Non-lethal BURN auto-extinguishes after duration_ms
  ragdoll.resurrect(480, 440, null, { silent: true });
  ragdoll.applyStateCommand({ state: 'BURN', nonLethal: true, duration_ms: 600 }, cellular, null);
  assert.equal(ragdoll.state, 'BURNING');
  for (let i = 0; i < 40; i++) {
    ragdoll.update(cellular, 960, 540, null, 20, { isHarmless: true });
  }
  assert.notEqual(ragdoll.state, 'BURNING', 'Non-lethal BURN should auto-extinguish');

  // 3. squash() zeroes health when killing
  ragdoll.squash(cellular, null);
  assert.equal(ragdoll.isDead, true);
  assert.equal(ragdoll.health, 0);

  // 4. Temporary projectiles expire even when hazardsState is empty
  const proj = Bodies.circle(300, 300, 9, { label: 'prop_projectile' });
  proj.customData = { propType: 'projectile', isProjectile: true, lifeMs: 100 };
  props.push(proj);
  World.add(engine.world, proj);
  stepArenaHazards([], { engine, ragdoll, props, cellular }, 150);
  assert.equal(props.includes(proj), false, 'Expired projectile should be removed from props');
});
