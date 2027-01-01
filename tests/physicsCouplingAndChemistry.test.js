import test from 'node:test';
import assert from 'node:assert/strict';
import Matter from 'matter-js';
import { CellularAutomataEngine, CELL_TYPES } from '../src/engine/cellularAutomata.js';
import { PlayerRagdoll } from '../src/engine/ragdoll.js';
import { choreographyRunner } from '../src/engine/choreographyRunner.js';
import { setRandomSeed } from '../src/utils/prng.js';

const { Engine, World, Bodies, Body } = Matter;

test('Static floor barrier in activeBodies blocks falling CA particles at yca=168 (y=504px)', () => {
  const ca = new CellularAutomataEngine(320, 180);
  const floor = Bodies.rectangle(480, 504 + 150, 1560, 300, { isStatic: true });

  // Place SAND just above floor surface (yca = 166 => y = 499.5px)
  ca.set(160, 166, CELL_TYPES.SAND, 0, 0, 0);

  for (let i = 0; i < 6; i++) {
    ca.step([floor]);
  }

  // Must rest at yca = 167 (above floor yca=168..179), never falling through to yca = 179
  assert.equal(ca.get(160, 167), CELL_TYPES.SAND);
  assert.equal(ca.solidMask[ca.getIndex(160, 168)], 1);
  assert.equal(ca.get(160, 179), CELL_TYPES.EMPTY);
});

test('CA single-frame stepStamp prevents upward SMOKE/FIRE teleportation', () => {
  const ca = new CellularAutomataEngine(320, 180);
  ca.set(160, 100, CELL_TYPES.SMOKE, 30, 0, 0);

  ca.step([]);

  assert.equal(ca.get(160, 100), CELL_TYPES.EMPTY);
  const movedToRow99 =
    ca.get(160, 99) === CELL_TYPES.SMOKE ||
    ca.get(159, 99) === CELL_TYPES.SMOKE ||
    ca.get(161, 99) === CELL_TYPES.SMOKE;
  assert.equal(movedToRow99, true);
  assert.equal(ca.get(160, 0), CELL_TYPES.EMPTY);
});

test('Horizontal row-wrapping never occurs across x=0 / x=319 boundaries', () => {
  const ca = new CellularAutomataEngine(320, 180);
  const floor = Bodies.rectangle(480, 504 + 150, 1560, 300, { isStatic: true });

  // Place BLOOD on top of floor right at x = 0 (cannot go left to wrap onto x=319 of row y-1)
  ca.set(0, 167, CELL_TYPES.BLOOD, 0, 0, 0);
  for (let i = 0; i < 10; i++) {
    ca.step([floor]);
  }
  assert.equal(ca.get(319, 166), CELL_TYPES.EMPTY);
});

test('Rotated narrow body OBB & circle bodies & compound Tetris do not inflate solidMask', () => {
  const ca = new CellularAutomataEngine(320, 180);

  // 1. Narrow rotated rectangle at 45 degrees
  const arm = Bodies.rectangle(480, 270, 12, 60);
  Matter.Body.setAngle(arm, Math.PI / 4);
  ca.syncMatterBodies([arm]);

  const onAxisIdx = ca.getIndex(Math.floor((480 - 15) / 3), Math.floor((270 + 15) / 3));
  assert.equal(ca.solidMask[onAxisIdx], 2);

  // Point inside world AABB but perpendicular to rotated arm in empty air -> must remain 0
  const offAxisIdx = ca.getIndex(Math.floor((480 - 18) / 3), Math.floor((270 - 18) / 3));
  assert.equal(ca.solidMask[offAxisIdx], 0);

  // 2. Circle body must produce circular mask (corner of bounding square stays 0)
  const meteor = Bodies.circle(480, 270, 30);
  ca.syncMatterBodies([meteor]);
  assert.equal(ca.solidMask[ca.getIndex(Math.floor(480 / 3), Math.floor(270 / 3))], 2);
  // Corner at (+28, +28) has dist = sqrt(28^2+28^2) = 39.6 > 30
  assert.equal(ca.solidMask[ca.getIndex(Math.floor((480 + 28) / 3), Math.floor((270 + 28) / 3))], 0);

  // 3. Generic compound L-shape concave gap must stay empty (0)
  const tileSize = 30;
  const cells = [[2, 0], [0, 1], [1, 1], [2, 1]];
  const parts = cells.map(([cx, cy]) => Bodies.rectangle(400 + cx * tileSize, 200 + cy * tileSize, tileSize, tileSize));
  const compoundL = Body.create({ parts });
  ca.syncMatterBodies([compoundL]);
  // Corner at (400, 200) is an empty concave gap
  assert.equal(ca.solidMask[ca.getIndex(Math.floor(400 / 3), Math.floor(200 / 3))], 0);
});

test('Cellular chemistry: ACID+WATER->SMOKE, SPARK+OIL->FIRE, ICE freezes adjacent WATER', () => {
  const ca = new CellularAutomataEngine(320, 180);

  // 1. ACID + WATER neutralization
  ca.set(100, 90, CELL_TYPES.ACID, 0, 0, 0);
  ca.set(100, 91, CELL_TYPES.WATER, 0, 0, 0);
  ca.step([]);
  assert.equal(ca.get(100, 90), CELL_TYPES.SMOKE);

  // 2. SPARK + OIL ignition
  ca.set(200, 90, CELL_TYPES.SPARK, 10, 0, 0);
  ca.set(200, 91, CELL_TYPES.OIL, 0, 0, 0);
  ca.step([]);
  assert.equal(ca.get(200, 91), CELL_TYPES.FIRE);

  // 3. ICE cluster cryogenic freezing of adjacent WATER (seeded ice bowl pocket)
  ca.clear();
  setRandomSeed(42);
  ca.set(249, 91, CELL_TYPES.ICE);
  ca.set(250, 91, CELL_TYPES.ICE);
  ca.set(251, 91, CELL_TYPES.ICE);
  ca.set(249, 90, CELL_TYPES.ICE);
  ca.set(251, 90, CELL_TYPES.ICE);
  ca.set(250, 90, CELL_TYPES.WATER);
  for (let i = 0; i < 120; i++) {
    ca.step([]);
    if (ca.get(250, 90) === CELL_TYPES.ICE) break;
  }
  assert.equal(ca.get(250, 90), CELL_TYPES.ICE);
  setRandomSeed(null);
});

test('Bidirectional fluid/thermal callback reports submerged water, lava, oil, fire, ice counts', () => {
  const ca = new CellularAutomataEngine(320, 180);
  const crate = Bodies.rectangle(480, 270, 24, 24, { mass: 12 });

  // Fill water over part of crate (cx=160, cy=90)
  for (let y = 88; y <= 92; y++) {
    for (let x = 158; x <= 162; x++) {
      ca.set(x, y, CELL_TYPES.WATER);
    }
  }

  let reportedStats = null;
  ca.step([crate], null, null, (bodyIdx, stats) => {
    if (bodyIdx === 0) reportedStats = stats;
  });

  assert.ok(reportedStats, 'Expected fluidStats callback to fire');
  assert.ok(reportedStats.submergedWater > 10, `Expected >10 submerged water cells, got ${reportedStats.submergedWater}`);
});

test('PlayerRagdoll.mutatePart scales rotated limb without shearing & tracks cumulative explosion', () => {
  const engine = Engine.create();
  const ragdoll = new PlayerRagdoll(engine.world, 480, 440);
  const arm = ragdoll.parts.leftArm;
  Matter.Body.setAngle(arm, Math.PI / 3);

  ragdoll.mutatePart({ part: 'leftArm', scale_x: 1.5, scale_y: 2.0, explode_if_scale_above: 10 });
  assert.deepEqual(ragdoll.partScales.leftArm, { x: 1.5, y: 2.0 });

  // Verify vertices form an un-sheared rectangle by checking side lengths of 4 vertices in order
  const v = arm.vertices;
  const side01 = Math.hypot(v[1].x - v[0].x, v[1].y - v[0].y);
  const side12 = Math.hypot(v[2].x - v[1].x, v[2].y - v[1].y);
  assert.ok(Math.abs(side01 - 12 * 1.5) < 0.5, `Expected width 18, got ${side01}`);
  assert.ok(Math.abs(side12 - 36 * 2.0) < 0.5, `Expected height 72, got ${side12}`);

  // Cumulative black-hole scale_y: 1.25 should explode once cumulative scale exceeds threshold
  ragdoll.mutatePart({ part: 'rightArm', scale_x: 0.85, scale_y: 1.6, explode_if_scale_above: 2.2 });
  assert.ok(ragdoll.parts.rightArm, 'Should still be intact at 1.6x');
  ragdoll.mutatePart({ part: 'rightArm', scale_x: 0.85, scale_y: 1.6, explode_if_scale_above: 2.2 });
  assert.equal(ragdoll.parts.rightArm, undefined, 'Should explode when cumulative scale >= 2.2x');

  // Scaling torso scales attached neck & hip joint anchor offsets so limbs stay on surface boundary
  const origNeckY = ragdoll.constraints.neck.pointA.y;
  ragdoll.mutatePart({ part: 'torso', scale_x: 1.2, scale_y: 1.5, explode_if_scale_above: 10 });
  assert.ok(Math.abs(ragdoll.constraints.neck.pointA.y - origNeckY * 1.5) < 0.01);
});

test('Calibrated Archimedes buoyancy keeps submerged ragdoll grounded without rocketing upward', () => {
  const engine = Engine.create();
  engine.gravity.y = 1;
  const floor = Bodies.rectangle(480, 654, 1560, 300, { isStatic: true });
  World.add(engine.world, floor);
  const ragdoll = new PlayerRagdoll(engine.world, 480, 440);
  const ca = new CellularAutomataEngine(320, 180);

  // Flood the lower chamber around the ragdoll with WATER (yca=130..167)
  for (let y = 130; y <= 167; y++) {
    for (let x = 140; x <= 180; x++) {
      ca.set(x, y, CELL_TYPES.WATER);
    }
  }

  for (let i = 0; i < 60; i++) {
    const activeBodies = [floor, ...Object.values(ragdoll.parts)];
    ca.step(activeBodies, null, null, (bodyIdx, fluidStats) => {
      const hitBody = activeBodies[bodyIdx];
      if (!hitBody || hitBody.isStatic) return;
      const totalSubmerged = fluidStats.submergedWater + fluidStats.submergedLava + fluidStats.submergedOil;
      if (totalSubmerged > 0) {
        const gravityAccel = 0.001 * Math.max(0.2, Math.abs(engine.gravity.y || 1));
        const isLightProp = !hitBody.label?.startsWith('ragdoll_') && (hitBody.mass || 1) < 30;
        const submergedFraction = Math.min(1, totalSubmerged / 80);
        const liftRatio = isLightProp ? 1.12 : 0.68;
        const buoyancyLift = gravityAccel * (hitBody.mass || 1) * submergedFraction * liftRatio;
        const dragFactor = fluidStats.submergedLava > 0 ? 0.86 : 0.93;
        Body.applyForce(hitBody, hitBody.position, { x: 0, y: -buoyancyLift });
        Body.setVelocity(hitBody, {
          x: hitBody.velocity.x * dragFactor,
          y: hitBody.velocity.y * dragFactor
        });
      }
    });
    ragdoll.update(ca, 960, 540, null);
    Engine.update(engine, 1000 / 60);
  }

  assert.ok(ragdoll.parts.torso.position.y > 410, `Torso should stay grounded in fluid, got y=${ragdoll.parts.torso.position.y}`);
});

test('Severed stump uses single CA emitter and preserves upward arterial velocity', () => {
  const engine = Engine.create();
  const ragdoll = new PlayerRagdoll(engine.world, 480, 440);
  const ca = new CellularAutomataEngine(320, 180);

  ragdoll.severJoint('leftShoulder', ca);
  assert.equal(ca.activeEmitters.length, 1);
  assert.equal(ragdoll.stumps[0].hasCaEmitter, true);

  ca.step(Object.values(ragdoll.parts));
  ragdoll.update(ca, 960, 540, null);

  // All blood cells emitted should retain non-zero velocity or ballistic trace without duplicate zeroed clump
  assert.equal(ca.activeEmitters[0].vy < 0, true);
});

test('ChoreographyRunner + PRNG produce bit-identical seeded CA simulation runs', () => {
  const runSeededCA = (seed) => {
    choreographyRunner.reset();
    choreographyRunner.startScenario({
      wishText: 'Deterministic test',
      seed,
      survived: false,
      loophole_score: 20,
      genie_taunt: 'Test taunt',
      choreography_timeline: [
        { time_ms: 50, verb: 'CAMERA_FX', params: { effect: 'SCREEN_SHAKE', intensity: 12 } }
      ]
    });

    const ca = new CellularAutomataEngine(320, 180);
    ca.spawnCircle(480, 120, 20, CELL_TYPES.FIRE, 40, 0, 0);
    ca.spawnCircle(480, 180, 20, CELL_TYPES.WATER, 40, 0, 0);
    for (let i = 0; i < 15; i++) {
      ca.step([]);
    }
    return Array.from(ca.cells);
  };

  const run1 = runSeededCA(987654);
  const run2 = runSeededCA(987654);

  assert.deepEqual(run2, run1);
  choreographyRunner.reset();
});

test('Fixed-timestep accumulator prevents Matter.js Verlet remainder-delta explosion over 300 jittered frames', () => {
  const engine = Engine.create({ gravity: { x: 0, y: 1 } });
  const floor = Bodies.rectangle(480, 504 + 150, 1560, 300, { isStatic: true, friction: 0.9, restitution: 0.2 });
  World.add(engine.world, floor);

  const ragdoll = new PlayerRagdoll(engine.world, 480, 440);
  const ca = new CellularAutomataEngine(320, 180);
  const FIXED_STEP_MS = 1000 / 60;
  let accumulator = 0;

  // Simulate jittered browser RAF intervals (16.7ms, 25ms, 33.4ms) over 300 frames (past spawnImmunityFrames=90)
  for (let frame = 0; frame < 300; frame++) {
    const dtMs = frame % 3 === 0 ? 16.7 : frame % 3 === 1 ? 25.0 : 33.4;
    accumulator += dtMs;
    if (accumulator > FIXED_STEP_MS * 3) accumulator = FIXED_STEP_MS * 3;
    while (accumulator >= FIXED_STEP_MS) {
      accumulator -= FIXED_STEP_MS;
      ragdoll.update(ca, 960, 540, null);
      Engine.update(engine, FIXED_STEP_MS);
    }
  }

  assert.equal(ragdoll.isDead, false);
  assert.equal(ragdoll.stumps.length, 0);
  assert.ok(ragdoll.parts.torso.position.y > 410 && ragdoll.parts.torso.position.y < 504);
});


test('Regression: SMOKE persists >10 ticks and stainMask never stamps onto dynamic solidMask===2 bodies', () => {
  const ca = new CellularAutomataEngine(320, 180);

  // 1. SMOKE spawned via spawnCircleGrid gets life >= 32 and persists > 10 ticks
  ca.spawnCircleGrid(160, 90, 2, CELL_TYPES.SMOKE, 20, 0, -0.5);
  for (let i = 0; i < 12; i++) {
    ca.step([]);
  }
  let smokeCount = 0;
  for (let i = 0; i < ca.cells.length; i++) {
    if (ca.cells[i] === CELL_TYPES.SMOKE) smokeCount++;
  }
  assert.ok(smokeCount > 0, 'SMOKE should persist for at least 12 simulation ticks');

  // 2. BLOOD & FIRE do not stamp stainMask onto dynamic (isStatic: false) solidMask===2 bodies
  const caStain = new CellularAutomataEngine(320, 180);
  const dynBox = Bodies.rectangle(480, 300, 60, 60, { isStatic: false });
  caStain.set(160, 90, CELL_TYPES.BLOOD, 0, 0, 6);
  caStain.set(160, 89, CELL_TYPES.FIRE, 20, 0, 0);
  for (let i = 0; i < 10; i++) {
    caStain.step([dynBox]);
  }
  let stainSum = 0;
  for (let i = 0; i < caStain.stainMask.length; i++) {
    stainSum += caStain.stainMask[i];
  }
  assert.equal(stainSum, 0, 'stainMask must not stamp onto dynamic bodies (solidMask === 2)');
});

test('FIRE, SPARK, and SMOKE with velocity zero out velocity and expire; spawnCircleGrid caps count at 500', () => {
  const ca = new CellularAutomataEngine(320, 180);

  // Fire with large initial velocity must not enter ballistic fall and must expire
  ca.set(160, 80, CELL_TYPES.FIRE, 4, 8, 8);
  ca.set(170, 80, CELL_TYPES.SPARK, 3, -6, 6);
  ca.set(180, 80, CELL_TYPES.SMOKE, 2, 5, 5);

  for (let i = 0; i < 6; i++) {
    ca.step([]);
  }

  let fireCount = 0;
  let sparkCount = 0;
  for (let i = 0; i < ca.cells.length; i++) {
    if (ca.cells[i] === CELL_TYPES.FIRE) fireCount++;
    else if (ca.cells[i] === CELL_TYPES.SPARK) sparkCount++;
  }
  assert.equal(fireCount, 0, 'FIRE with initial velocity should tick down life and expire');
  assert.equal(sparkCount, 0, 'SPARK with initial velocity should tick down life and expire');

  // Verify spawnCircleGrid clamps count to at most 500 without freezing
  const caCap = new CellularAutomataEngine(320, 180);
  caCap.spawnCircleGrid(160, 90, 40, CELL_TYPES.SAND, 1e9);
  let sandCount = 0;
  for (let i = 0; i < caCap.cells.length; i++) {
    if (caCap.cells[i] === CELL_TYPES.SAND) sandCount++;
  }
  assert.ok(sandCount > 0 && sandCount <= 500, `Expected <= 500 sand cells, got ${sandCount}`);
});

test('CellularAutomataEngine skips idle empty buffer rewrites and wakes up on set()', () => {
  const ca = new CellularAutomataEngine(320, 180);
  let putCalls = 0;
  const mockCtx = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: () => { putCalls++; }
  };

  ca.renderToImageData(mockCtx);
  ca.renderToImageData(mockCtx);
  assert.equal(putCalls, 1, 'Consecutive empty renders should skip redundant putImageData calls');

  ca.step([]);
  assert.equal(ca.hasParticles, false);

  ca.set(160, 90, CELL_TYPES.SAND);
  assert.equal(ca.hasParticles, true);
  ca.renderToImageData(mockCtx);
  assert.equal(putCalls, 2, 'Setting a particle must wake rendering back up');
});
