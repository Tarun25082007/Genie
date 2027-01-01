import test from 'node:test';
import assert from 'node:assert/strict';
import Matter from 'matter-js';
import { PlayerRagdoll } from '../src/engine/ragdoll.js';
import { createPropFromVerb, getOffscreenPixelSprite } from '../src/engine/proceduralProps.js';
import { CellularGrid, CELL_TYPES } from '../src/engine/cellularAutomata.js';
import { vfxSystem } from '../src/engine/vfxSystem.js';

const { Engine, World, Bodies, Body } = Matter;

function createArenaWorld() {
  const engine = Engine.create({ gravity: { x: 0, y: 1.0 } });
  const wallOpts = { isStatic: true, restitution: 0.2, friction: 0.9 };
  const floor = Bodies.rectangle(480, 504 + 150, 1560, 300, wallOpts);
  const ceiling = Bodies.rectangle(480, 36 - 150, 1560, 300, wallOpts);
  const leftWall = Bodies.rectangle(36 - 150, 270, 300, 1140, wallOpts);
  const rightWall = Bodies.rectangle(924 + 150, 270, 300, 1140, wallOpts);
  World.add(engine.world, [floor, ceiling, leftWall, rightWall]);
  return engine;
}

test('PlayerRagdoll stays grounded and upright under 1G without floating or jumping randomly', () => {
  const engine = createArenaWorld();
  const ragdoll = new PlayerRagdoll(engine.world, 480, 440);

  for (let frame = 0; frame < 120; frame++) {
    Engine.update(engine, 1000 / 60);
    ragdoll.update(null, 960, 540, null);
  }

  assert.equal(ragdoll.isDead, false);
  assert.ok(ragdoll.parts.head.position.y > 350, `Head floated too high: y=${ragdoll.parts.head.position.y}`);
  assert.ok(ragdoll.parts.head.position.y < ragdoll.parts.torso.position.y, 'Ragdoll collapsed upside down');
  assert.ok(ragdoll.parts.leftLeg.position.y <= 504, 'Ragdoll sank through floor');
});

test('initRagdoll supports custom non-default coordinates cleanly', () => {
  const engine = createArenaWorld();
  const ragdoll = new PlayerRagdoll(engine.world, 360, 360);
  assert.equal(ragdoll.parts.head.position.x, 360);
  assert.equal(ragdoll.parts.head.position.y, 320);
  assert.equal(ragdoll.parts.torso.position.y, 358);
});

test('severJoint("head") aliases to neck and mutatePart guards against zero-area shrinkage', () => {
  const engine = createArenaWorld();
  const ragdoll = new PlayerRagdoll(engine.world, 480, 440);

  ragdoll.mutatePart({ part: 'torso', scale_x: 0.001, scale_y: 0.001, explode_if_scale_above: 99 });
  assert.ok(Number.isFinite(ragdoll.parts.torso.position.x));
  assert.ok(Math.abs(ragdoll.parts.torso.bounds.max.x - ragdoll.parts.torso.bounds.min.x) >= 6);

  ragdoll.severJoint('head');
  assert.equal(ragdoll.isDead, true);
  assert.equal(ragdoll.constraints.neck.isBroken, true);
});

test('createPropFromVerb removes forced vy=16 default, preserves zero vy, clamps spawn positions, and requires runtime custom_prop instead of hardcoded lookups', () => {
  const runtimeTrainProp = {
    name: 'BULLET_TRAIN',
    scale: 4,
    mass: 420,
    anim_style: 'WALK_BOUNCE',
    palette: { '.': null, T: '#38bdf8', S: '#1e293b' },
    matrix: Array.from({ length: 16 }, () => '..TTTTTTTTTTTT..')
  };
  const [body] = createPropFromVerb({ prop_type: 'CUSTOM_PROP', x: 80, y: 420, vx: 30, vy: 0 }, runtimeTrainProp);

  assert.equal(body.velocity.x, 30);
  assert.equal(body.velocity.y, 0);
  assert.equal(body.customData.propType, 'custom_sprite');
  assert.equal(body.customData.spriteKey, undefined);
  assert.ok(body.position.x >= 36 && body.position.x <= 924);
  assert.ok(body.position.y >= 36 && body.position.y <= 504);

  // Omitting vy defaults to 0 (no forced downward vy: 16 slam on lateral/floating spawns)
  const [omittedVy] = createPropFromVerb({ prop_type: 'CUSTOM_PROP', x: 80, y: 420, vx: 6 }, runtimeTrainProp);
  assert.equal(omittedVy.velocity.x, 6);
  assert.equal(omittedVy.velocity.y, 0);

  // Explicit vy still honored cleanly
  const [explicitVy] = createPropFromVerb({ prop_type: 'CUSTOM_PROP', x: 480, y: 120, vy: 14 }, runtimeTrainProp);
  assert.equal(explicitVy.velocity.y, 14);

  // Even extreme out-of-bounds inputs clamp inside the stone walls; legacy wish names produce geometric primitives with zero sprite lookup
  const [clamped] = createPropFromVerb({ prop_type: 'ANVIL', x: -500, y: -200, vy: 0 });
  assert.equal(clamped.customData.propType, 'geometric');
  assert.equal(clamped.customData.spriteKey, undefined);
  assert.ok(clamped.position.x > 36 && clamped.position.x < 924);
  assert.ok(clamped.position.y > 36 && clamped.position.y < 504);
  assert.equal(clamped.velocity.y, 0);
});

test('resurrect + VFXSystem handles shockwave, finite motes lifecycle, and reset without NaN', () => {
  vfxSystem.reset();
  const engine = createArenaWorld();
  const ragdoll = new PlayerRagdoll(engine.world, 480, 440);

  ragdoll.severJoint('neck');
  assert.equal(ragdoll.isDead, true);

  ragdoll.resurrect(480, 440);
  assert.equal(ragdoll.isDead, false);
  assert.ok(vfxSystem.shockwaves.length >= 2);

  for (let i = 0; i < 80; i++) {
    vfxSystem.update(0.016);
  }

  for (const mote of vfxSystem.dustMotes) {
    assert.ok(Number.isFinite(mote.x), 'dustMote x must remain finite');
    assert.ok(Number.isFinite(mote.y), 'dustMote y must remain finite');
    assert.ok(Number.isFinite(mote.phase), 'dustMote phase must remain finite');
    assert.equal(mote.life, undefined, 'expired resurrection motes should be cleaned up');
  }
  vfxSystem.reset();
});

test('Cellular acid/gold indices beyond ragdoll parts never wrap onto ragdoll head', () => {
  const engine = createArenaWorld();
  const ragdoll = new PlayerRagdoll(engine.world, 480, 440);
  const cellular = new CellularGrid(320, 180);

  // Simulate non-ragdoll prop index (>= 6) returned from cellular.step activeBodies
  for (let i = 0; i < 60; i++) {
    ragdoll.onAcidContact(6, cellular);
    ragdoll.onGoldWeight(6, 0.5);
  }

  assert.equal(ragdoll.isDead, false);
  assert.equal(ragdoll.acidCorrosion.head, 0);
  assert.ok(ragdoll.parts.head);
});

test('CellularGrid.spawnCircle converts low world coordinates strictly to 320x180 grid space', () => {
  const cellular = new CellularGrid(320, 180);
  cellular.spawnCircle(90, 120, 6, CELL_TYPES.FIRE, 40, 0, 0);

  let foundNear30_40 = 0;
  let foundNear90_120 = 0;
  for (let y = 35; y <= 45; y++) {
    for (let x = 25; x <= 35; x++) {
      if (cellular.get(x, y) === CELL_TYPES.FIRE) foundNear30_40++;
    }
  }
  for (let y = 115; y <= 125; y++) {
    for (let x = 85; x <= 95; x++) {
      if (cellular.get(x, y) === CELL_TYPES.FIRE) foundNear90_120++;
    }
  }

  assert.ok(foundNear30_40 > 0, 'Expected FIRE cells mapped to grid ~(30, 40)');
  assert.equal(foundNear90_120, 0, 'Expected zero cells mistakenly placed at (90, 120)');
});

test('PlayerRagdoll.updatePosture raises arms overhead on panic/danger, strides legs laterally, and respects FROZEN state', () => {
  // 1. Panic / Overhead Danger arm flail + leg stride without joint snap
  const engine = createArenaWorld();
  const ragdoll = new PlayerRagdoll(engine.world, 480, 440);
  ragdoll.breathCycle = 0;

  let minLeftLegAngle = Infinity;
  let maxLeftLegAngle = -Infinity;
  let sawArmsOverheadOutward = false;

  for (let frame = 0; frame < 80; frame++) {
    // Keep slight lateral push + overhead danger so both walk stride and panic arm flail engage
    Body.setVelocity(ragdoll.parts.torso, { x: 3.5, y: ragdoll.parts.torso.velocity.y });
    ragdoll.update(null, 960, 540, { x: ragdoll.parts.head.position.x, y: 200 });
    Engine.update(engine, 1000 / 60);

    minLeftLegAngle = Math.min(minLeftLegAngle, ragdoll.parts.leftLeg.angle);
    maxLeftLegAngle = Math.max(maxLeftLegAngle, ragdoll.parts.leftLeg.angle);

    const leftHandY = ragdoll.parts.leftArm.position.y + 18 * Math.cos(ragdoll.parts.leftArm.angle);
    const rightHandY = ragdoll.parts.rightArm.position.y + 18 * Math.cos(ragdoll.parts.rightArm.angle);
    const leftHandX = ragdoll.parts.leftArm.position.x - 18 * Math.sin(ragdoll.parts.leftArm.angle);
    const rightHandX = ragdoll.parts.rightArm.position.x - 18 * Math.sin(ragdoll.parts.rightArm.angle);
    if (
      leftHandY < ragdoll.parts.torso.position.y &&
      rightHandY < ragdoll.parts.torso.position.y &&
      leftHandX < ragdoll.parts.torso.position.x &&
      rightHandX > ragdoll.parts.torso.position.x
    ) {
      sawArmsOverheadOutward = true;
    }
  }

  assert.equal(ragdoll.isDead, false);
  assert.equal(ragdoll.stumps.length, 0);
  assert.equal(sawArmsOverheadOutward, true, 'Panicking arms should raise outward overhead');
  assert.ok(minLeftLegAngle < -0.05 && maxLeftLegAngle > 0.05, `Expected alternating walk stride, got [${minLeftLegAngle}, ${maxLeftLegAngle}]`);

  // 2. FROZEN state suppresses panic flailing even when looking up at danger
  const frozenEngine = createArenaWorld();
  const frozenRagdoll = new PlayerRagdoll(frozenEngine.world, 480, 440);
  frozenRagdoll.freeze(null);
  for (let frame = 0; frame < 30; frame++) {
    frozenRagdoll.update(null, 960, 540, { x: 480, y: 200 });
    Engine.update(frozenEngine, 1000 / 60);
  }
  assert.ok(Math.abs(frozenRagdoll.parts.leftArm.angle) < 0.35, `Frozen arm should not flail overhead: angle=${frozenRagdoll.parts.leftArm.angle}`);
});

test('createPropFromVerb sanitizes malformed numbers, staggers multi-count spawns, and differentiates sprite palette cache', () => {
  // Node SSR safety: returns null cleanly without document
  assert.equal(getOffscreenPixelSprite({ matrix: ['..'], palette: { '.': null } }, 1), null);

  // Palette collision check with mock canvas
  const originalDocument = globalThis.document;
  try {
    const drawColors = [];
    globalThis.document = {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => {
          const ctx = {
            imageSmoothingEnabled: true,
            _fillStyle: '',
            set fillStyle(v) {
              this._fillStyle = v;
              drawColors.push(v);
            },
            get fillStyle() {
              return this._fillStyle;
            },
            fillRect() {}
          };
          return ctx;
        }
      })
    };

    const sA = getOffscreenPixelSprite({ name: 'ORB', palette: { X: '#ff0000' }, matrix: ['X'] }, 1);
    const sB = getOffscreenPixelSprite({ name: 'ORB', palette: { X: '#00ff00' }, matrix: ['X'] }, 1);
    assert.notEqual(sA, sB, 'Different palettes with same name/frame must not reuse same offscreen sprite');
    assert.ok(drawColors.includes('#ff0000') && drawColors.includes('#00ff00'));
  } finally {
    globalThis.document = originalDocument;
  }

  // NaN / negative scale/mass/velocities sanitized safely
  const [sanitized] = createPropFromVerb({
    prop_type: 'CUSTOM_PROP',
    x: Number.NaN,
    y: Number.POSITIVE_INFINITY,
    vx: 9999,
    vy: -9999,
    scale: -5,
    mass: 0,
    restitution: 99
  }, {
    name: 'TEST_WEIGHT',
    palette: { '.': null, X: '#64748b' },
    matrix: Array.from({ length: 16 }, () => '..XXXXXXXXXXXX..')
  });
  assert.ok(Number.isFinite(sanitized.position.x) && Number.isFinite(sanitized.position.y));
  assert.ok(sanitized.velocity.x <= 45 && sanitized.velocity.y >= -45);
  assert.ok(sanitized.mass > 0 && sanitized.restitution <= 0.95);
  assert.ok(sanitized.customData.scale >= 0.4);

  // Multi-count near floor should stagger upward rather than overlapping at same y
  const swarm = createPropFromVerb({ prop_type: 'CUSTOM_PROP', shape: 'rect', x: 480, y: 420, count: 4 });
  assert.equal(swarm.length, 4);
  const ys = new Set(swarm.map((b) => Math.round(b.position.y)));
  assert.ok(ys.size > 1, 'Multi-count props should stagger vertically');
});

test('PlayerRagdoll squash idempotency, single fatal neck soul, and applyForceToPart finite clamping', () => {
  vfxSystem.reset();
  const engine = createArenaWorld();
  const ragdoll = new PlayerRagdoll(engine.world, 480, 440);
  const ca = new CellularGrid(320, 180);

  ragdoll.applyForceToPart('torso', Number.NaN, 999);
  assert.ok(Number.isFinite(ragdoll.parts.torso.force.x));
  assert.ok(Number.isFinite(ragdoll.parts.torso.force.y));

  ragdoll.squash(ca, null);
  const soulsAfterFirst = vfxSystem.ghosts.length;
  ragdoll.squash(ca, null);
  assert.equal(vfxSystem.ghosts.length, soulsAfterFirst, 'Repeated squash() must not emit duplicate souls');
  assert.equal(ragdoll.isDead, true);

  vfxSystem.reset();
});


test('Regression: checkJointStress isHarmless guard, gravity-calibrated LEVITATE, and targeted onGoldWeight', () => {
  const engine = createArenaWorld();
  const ragdoll = new PlayerRagdoll(engine.world, 480, 440);
  ragdoll.spawnImmunityFrames = 0;

  // 1. Extreme velocity with isHarmless=true must never sever neck or kill ragdoll
  Body.setVelocity(ragdoll.parts.head, { x: 0, y: -150 });
  Body.setVelocity(ragdoll.parts.torso, { x: 0, y: 150 });
  ragdoll.checkJointStress(null, undefined, true);
  assert.equal(ragdoll.constraints.neck.isBroken, false);
  assert.equal(ragdoll.isDead, false);

  // 2. LEVITATE calibrates upward lift to gravityY
  const engineZeroG = createArenaWorld();
  const ragdollZeroG = new PlayerRagdoll(engineZeroG.world, 480, 300);
  ragdollZeroG.setRagdollState('LEVITATING');
  ragdollZeroG.levitateTimerMs = 1000;
  ragdollZeroG.update(null, 960, 540, null, 1000 / 60, { isHarmless: true, gravityY: 0 });
  const fyZeroG = ragdollZeroG.parts.torso.force.y;

  const engineHighG = createArenaWorld();
  const ragdollHighG = new PlayerRagdoll(engineHighG.world, 480, 300);
  ragdollHighG.setRagdollState('LEVITATING');
  ragdollHighG.levitateTimerMs = 1000;
  ragdollHighG.update(null, 960, 540, null, 1000 / 60, { isHarmless: true, gravityY: 2.2 });
  const fyHighG = ragdollHighG.parts.torso.force.y;

  assert.ok(fyHighG < fyZeroG, `Higher gravityY should apply stronger upward lift (${fyHighG} < ${fyZeroG})`);

  // 3. onGoldWeight applies force to target body rather than always torso
  const headForceBefore = ragdoll.parts.head.force.y;
  const torsoForceBefore = ragdoll.parts.torso.force.y;
  ragdoll.onGoldWeight(ragdoll.parts.head, 0.005);
  assert.ok(ragdoll.parts.head.force.y > headForceBefore);
  assert.equal(ragdoll.parts.torso.force.y, torsoForceBefore);
});

test('kill() sets isDead, applyForceToPart scales by mass, and mutatePart coerces string scales', () => {
  const engine = createArenaWorld();
  const ragdoll = new PlayerRagdoll(engine.world, 480, 440);

  // applyForceToPart clamps fx/fy to [-1, 1] and multiplies by 0.07 * part.mass
  const torso = ragdoll.parts.torso;
  const fxBefore = torso.force.x;
  const fyBefore = torso.force.y;
  ragdoll.applyForceToPart('torso', 5.0, -5.0);
  const expected = 0.07 * torso.mass;
  assert.ok(Math.abs((torso.force.x - fxBefore) - expected) < 1e-6);
  assert.ok(Math.abs((torso.force.y - fyBefore) + expected) < 1e-6);

  // mutatePart coerces numeric string scale values
  ragdoll.mutatePart({ part: 'head', scale_x: '1.5', scale_y: '1.5', explode_if_scale_above: '99' });
  assert.deepEqual(ragdoll.partScales.head, { x: 1.5, y: 1.5 });

  // kill() marks ragdoll dead and severs neck
  assert.equal(ragdoll.isDead, false);
  ragdoll.kill(null, null);
  assert.equal(ragdoll.isDead, true);
  assert.equal(ragdoll.constraints.neck.isBroken, true);
  assert.equal(ragdoll.health, 0);
});
