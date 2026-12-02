import test from 'node:test';
import assert from 'node:assert/strict';
import { ChoreographyRunner } from '../src/engine/choreographyRunner.js';

test('ChoreographyRunner handles RED_FLASH, deterministic timeouts, and reset cleanup', () => {
  const runner = new ChoreographyRunner();
  const spawned = [];
  let completed = false;
  let startedCount = 0;

  runner.handlers.onScenarioStart = () => {
    startedCount++;
  };
  runner.handlers.onSpawnObject = (params) => {
    spawned.push(params);
  };
  runner.handlers.onWishCompleted = () => {
    completed = true;
  };

  runner.startScenario({
    survived: false,
    loophole_score: 12,
    genie_taunt: 'Burn!',
    loophole_explanation: 'Dragonfire.',
    choreography_timeline: [
      { time_ms: 0, verb: 'SPAWN_OBJECT', params: { prop_type: 'CUSTOM_PROP', x: 92, y: 430, vx: 0, vy: 0 } },
      { time_ms: 50, verb: 'CAMERA_FX', params: { effect: 'SLOW_MOTION', duration_ms: 200 } },
      { time_ms: 50, verb: 'CAMERA_FX', params: { effect: 'ZOOM_ON_PLAYER', duration_ms: 200 } },
      { time_ms: 100, verb: 'CAMERA_FX', params: { effect: 'RED_FLASH', intensity: 25 } },
      { time_ms: 120, verb: 'WORLD_MODIFIER', params: { modifier: 'GRAVITY', gravity_x: 0.4, gravity_y: 2.0, duration_ms: 250 } }
    ]
  });

  assert.equal(startedCount, 1);

  runner.update(0.01);
  assert.equal(spawned.length, 1);
  assert.equal(spawned[0].vx, 0);
  assert.equal(spawned[0].vy, 0);

  runner.update(0.05);
  assert.equal(runner.cameraFX.slowMotion, true);
  assert.equal(runner.cameraFX.zoomOnPlayer, true);

  // Advance past slowMo, zoom, and temporary gravity overrides cleanly
  for (let i = 0; i < 60; i++) {
    runner.update(0.03);
  }
  assert.equal(runner.cameraFX.slowMotion, false);
  assert.equal(runner.cameraFX.zoomOnPlayer, false);
  assert.equal(runner.worldModifiers.gravityActive, false);

  // Advance past 4500ms timeline completion so onWishCompleted fires
  for (let i = 0; i < 140; i++) {
    runner.update(0.03);
  }
  assert.equal(completed, true);
  assert.equal(runner.isPlaying, false);

  // Explicitly test reset mid-scenario clears all temporary FX & modifiers
  runner.startScenario({
    survived: false,
    choreography_timeline: [
      { time_ms: 0, verb: 'CAMERA_FX', params: { effect: 'ZOOM_ON_PLAYER', duration_ms: 1500 } },
      { time_ms: 0, verb: 'WORLD_MODIFIER', params: { modifier: 'BLACK_HOLE', x: 480, y: 240, duration_ms: 1500 } }
    ]
  });
  runner.update(0.01);
  assert.equal(runner.cameraFX.zoomOnPlayer, true);
  assert.ok(runner.worldModifiers.blackHole);

  runner.reset();
  assert.equal(runner.cameraFX.zoomOnPlayer, false);
  assert.equal(runner.cameraFX.slowMotion, false);
  assert.equal(runner.worldModifiers.blackHole, null);
  assert.equal(runner.isPlaying, false);
});

test('ChoreographyRunner.executeVerb dispatches PROP_BEHAVIOR, TWEEN_PROP, RAGDOLL_STATE, and ARENA_HAZARD', () => {
  const runner = new ChoreographyRunner();
  const captured = {
    propBehavior: [],
    tweenProp: [],
    ragdollState: [],
    arenaHazard: []
  };

  runner.handlers.onPropBehavior = (params) => captured.propBehavior.push(params);
  runner.handlers.onTweenProp = (params) => captured.tweenProp.push(params);
  runner.handlers.onRagdollState = (params) => captured.ragdollState.push(params);
  runner.handlers.onArenaHazard = (params) => captured.arenaHazard.push(params);

  runner.startScenario({
    survived: true,
    choreography_timeline: [
      { time_ms: 0, verb: 'PROP_BEHAVIOR', params: { target: 'LAST_SPAWNED', behavior: 'ORBIT_PLAYER', radius: 90 } },
      { time_ms: 10, verb: 'TWEEN_PROP', params: { target: 'LAST_SPAWNED', to_x: 480, to_y: 220, duration_ms: 500 } },
      { time_ms: 20, verb: 'RAGDOLL_STATE', params: { state: 'PETRIFY_STONE' } },
      { time_ms: 30, verb: 'ARENA_HAZARD', params: { hazard: 'ENCAGE_PLAYER' } },
      { time_ms: 35, verb: 'WORLD_MODIFIER', params: { type: 'GRAVITY', gravity_y: -0.5, duration_ms: 500 } }
    ]
  });

  runner.update(0.04);
  assert.equal(captured.propBehavior.length, 1);
  assert.equal(captured.propBehavior[0].behavior, 'ORBIT_PLAYER');
  assert.equal(captured.tweenProp.length, 1);
  assert.equal(captured.tweenProp[0].to_x, 480);
  assert.equal(captured.ragdollState.length, 1);
  assert.equal(captured.ragdollState[0].state, 'PETRIFY_STONE');
  assert.equal(captured.arenaHazard.length, 1);
  assert.equal(captured.arenaHazard[0].hazard, 'ENCAGE_PLAYER');
  assert.equal(runner.worldModifiers.gravityActive, true);
  assert.equal(runner.worldModifiers.gravity.y, -0.5);

  runner.reset();
});

test('ChoreographyRunner sanitizes NaN and out-of-range gravity, force, black hole, and camera FX parameters', () => {
  const runner = new ChoreographyRunner();
  const capturedForces = [];
  runner.handlers.onApplyForce = (target, fx, fy) => capturedForces.push({ target, fx, fy });

  runner.startScenario({
    survived: false,
    choreography_timeline: [
      { time_ms: 0, verb: 'WORLD_MODIFIER', params: { modifier: 'GRAVITY', gravity_x: Number.NaN, gravity_y: 99, duration_ms: -50 } },
      { time_ms: 0, verb: 'WORLD_MODIFIER', params: { modifier: 'BLACK_HOLE', x: Number.NaN, y: -500, strength: 10, duration_ms: 500 } },
      { time_ms: 0, verb: 'APPLY_FORCE', params: { target: 'torso', force_x: Number.POSITIVE_INFINITY, force_y: -99 } },
      { time_ms: 0, verb: 'CAMERA_FX', params: { effect: 'SCREEN_SHAKE', intensity: 9999, duration_ms: 500000 } }
    ]
  });

  runner.update(0.02);
  assert.equal(runner.worldModifiers.gravity.x, 0);
  assert.ok(runner.worldModifiers.gravity.y <= 5 && runner.worldModifiers.gravity.y >= -5);
  assert.ok(runner.worldModifiers.blackHole.x >= 40 && runner.worldModifiers.blackHole.x <= 920);
  assert.ok(runner.worldModifiers.blackHole.y >= 40 && runner.worldModifiers.blackHole.y <= 500);
  assert.ok(runner.worldModifiers.blackHole.strength <= 0.05);
  assert.equal(capturedForces[0].fx, 0);
  assert.equal(capturedForces[0].fy, -3);
  assert.ok(runner.cameraFX.shake > 0 && runner.cameraFX.shake <= 60);
  runner.reset();
});

test('ChoreographyRunner exportReplayJSON / importReplayJSON roundtrip preserves deterministic timeline and seed', () => {
  const runnerA = new ChoreographyRunner();
  const eventsA = [];
  runnerA.handlers.onSpawnObject = (p) => eventsA.push({ type: 'SPAWN', x: p.x, y: p.y });
  runnerA.handlers.onApplyForce = (p) => eventsA.push({ type: 'FORCE', fx: p.fx, fy: p.fy });

  const scenario = {
    survived: true,
    loophole_score: 77,
    genie_taunt: 'Replay test!',
    loophole_explanation: 'Deterministic loop.',
    choreography_timeline: [
      { time_ms: 40, verb: 'SPAWN_OBJECT', params: { prop_type: 'CUSTOM_PROP', x: 180, y: 320 } },
      { time_ms: 90, verb: 'APPLY_FORCE', params: { target: 'torso', fx: 4, fy: -6 } }
    ]
  };

  runnerA.startScenario(scenario, 123456);
  const json = runnerA.exportReplayJSON();
  for (let i = 0; i < 10; i++) runnerA.update(0.02);

  const runnerB = new ChoreographyRunner();
  const eventsB = [];
  runnerB.handlers.onSpawnObject = (p) => eventsB.push({ type: 'SPAWN', x: p.x, y: p.y });
  runnerB.handlers.onApplyForce = (p) => eventsB.push({ type: 'FORCE', fx: p.fx, fy: p.fy });

  const imported = runnerB.importReplayJSON(json);
  assert.ok(imported && Array.isArray(imported.choreography_timeline));
  for (let i = 0; i < 10; i++) runnerB.update(0.02);

  assert.deepEqual(eventsB, eventsA);
  runnerA.reset();
  runnerB.reset();
});
