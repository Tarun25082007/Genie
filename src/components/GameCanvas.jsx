// Dual-Layer 960x540 Matter.js Canvas + 320x180 Pixelated CA Overlay + Animated Genie + Camera FX
import React, { useRef, useEffect } from 'react';
import Matter from 'matter-js';
import { CellularGrid, CELL_TYPES } from '../engine/cellularAutomata';
import { MatterRagdoll } from '../engine/ragdoll';
import { createPropFromVerb, renderPropBody } from '../engine/proceduralProps';
import { choreographyRunner } from '../engine/choreographyRunner';
import { drawProceduralRelic } from '../data/themes';
import { audioSynth } from '../engine/audioSynth';
import { vfxSystem } from '../engine/vfxSystem';
import { random } from '../utils/prng';
import {
  MAX_TOTAL_PROPS,
  registerPropBehavior,
  stepPropBehaviors,
  registerPropTween,
  stepPropTweens,
  applyRagdollStateVerb,
  registerArenaHazard,
  stepArenaHazards,
  renderArenaHazards
} from '../engine/compositionalVerbs';

const { Engine, World, Bodies, Body, Composite, Constraint, Mouse, MouseConstraint, Events } = Matter;

const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 540;

export default function GameCanvas({
  theme,
  settings,
  customization,
  onDialogueUpdate,
  onWishCompleted,
  resetTrigger
}) {
  const containerRef = useRef(null);
  const matterCanvasRef = useRef(null);
  const caCanvasRef = useRef(null);

  // Engine singletons stored in refs
  const engineRef = useRef(null);
  const floorRef = useRef(null);
  const wallsRef = useRef([]);
  const ceilingSpikesRef = useRef(null);
  const ragdollRef = useRef(null);
  const cellularGridRef = useRef(null);
  const propsRef = useRef([]);
  const activeConstraintsRef = useRef([]);
  const propBehaviorsRef = useRef([]);
  const propTweensRef = useRef([]);
  const arenaHazardsRef = useRef([]);
  const lastSpawnedPropsRef = useRef([]);
  const animFrameRef = useRef(null);
  const mouseRef = useRef(null);
  const mouseConstraintRef = useRef(null);
  const needsStageResetRef = useRef(false);
  const themeRef = useRef(theme);
  const settingsRef = useRef(settings);
  const customizationRef = useRef(customization);
  const onDialogueUpdateRef = useRef(onDialogueUpdate);
  const onWishCompletedRef = useRef(onWishCompleted);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    customizationRef.current = customization;
  }, [customization]);

  useEffect(() => {
    onDialogueUpdateRef.current = onDialogueUpdate;
  }, [onDialogueUpdate]);

  useEffect(() => {
    onWishCompletedRef.current = onWishCompleted;
  }, [onWishCompleted]);

  // Animated Genie State (floats at x = 220, y = 220)
  const genieAnimRef = useRef({
    x: 220,
    y: 220,
    targetY: 220,
    frame: 0,
    smokeParticles: []
  });

  // Re-spawns player ragdoll and clears chamber props on next wish or reset
  const resetSandboxStage = (engine, custom, { silent = false } = {}) => {
    if (!engine) return;

    needsStageResetRef.current = false;
    vfxSystem.reset();

    // Release any active mouse drag before removing ragdoll or prop bodies
    const mc = mouseConstraintRef.current;
    if (mc) {
      mc.body = null;
      if (mc.constraint) {
        mc.constraint.bodyB = null;
        mc.constraint.pointB = { x: 0, y: 0 };
      }
      if (mc.mouse) {
        mc.mouse.button = -1;
      }
    }

    // Remove existing dynamic props
    propsRef.current.forEach((b) => World.remove(engine.world, b));
    propsRef.current = [];

    // Remove active constraints
    activeConstraintsRef.current.forEach((c) => World.remove(engine.world, c));
    activeConstraintsRef.current = [];

    // Clear active compositional behaviors, tweens, and timed hazards
    propBehaviorsRef.current = [];
    propTweensRef.current = [];
    arenaHazardsRef.current = [];
    lastSpawnedPropsRef.current = [];

    // Remove ceiling spikes if created
    if (ceilingSpikesRef.current) {
      ceilingSpikesRef.current.forEach((s) => World.remove(engine.world, s));
      ceilingSpikesRef.current = null;
    }

    // Restore floor if removed by DELETE_FLOOR modifier
    if (floorRef.current && !engine.world.bodies.includes(floorRef.current)) {
      World.add(engine.world, floorRef.current);
    }

    // Clear falling sand & stains
    if (cellularGridRef.current) {
      cellularGridRef.current.clear();
    }

    // Ensure gravity resets back to normal downward pull
    engine.gravity.x = 0;
    engine.gravity.y = 1.0;

    // Resurrect player ragdoll as a living, pristine human
    if (ragdollRef.current) {
      ragdollRef.current.resurrect(480, 440, custom, { silent });
    } else {
      ragdollRef.current = new MatterRagdoll(engine.world, 480, 440, custom || {});
    }
  };

  // Initialize Matter.js Physics Engine & 320x180 Cellular Grid
  useEffect(() => {
    const engine = Engine.create({
      gravity: { x: 0, y: 1.0 }
    });
    engineRef.current = engine;

    // Chamber Walls (Exact Inner Arena: x=36..924, y=36..504; 300px thick to completely prevent high-speed tunneling)
    const wallOpts = { isStatic: true, restitution: 0.2, friction: 0.9, render: { visible: false } };
    const floor = Bodies.rectangle(CANVAS_WIDTH / 2, 504 + 150, CANVAS_WIDTH + 600, 300, wallOpts); // Top surface at y = 504
    const ceiling = Bodies.rectangle(CANVAS_WIDTH / 2, 36 - 150, CANVAS_WIDTH + 600, 300, wallOpts); // Bottom surface at y = 36
    const leftWall = Bodies.rectangle(36 - 150, CANVAS_HEIGHT / 2, 300, CANVAS_HEIGHT + 600, wallOpts); // Right surface at x = 36
    const rightWall = Bodies.rectangle(924 + 150, CANVAS_HEIGHT / 2, 300, CANVAS_HEIGHT + 600, wallOpts); // Left surface at x = 924

    floorRef.current = floor;
    wallsRef.current = [ceiling, leftWall, rightWall];
    World.add(engine.world, [floor, ceiling, leftWall, rightWall]);

    // Create 320x180 Cellular Automata Grid
    const cellularGrid = new CellularGrid(320, 180);
    cellularGridRef.current = cellularGrid;

    // Build Player Ragdoll standing at x = 480, y = 440
    const ragdoll = new MatterRagdoll(engine.world, 480, 440, customization || {});
    ragdollRef.current = ragdoll;

    // Mouse Constraint with responsive ResizeObserver coordinate sync
    const canvas = matterCanvasRef.current;
    let mouse = null;
    let resizeObserver = null;
    const syncMouseScale = () => {
      if (!canvas || !mouse) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        Mouse.setScale(mouse, {
          x: CANVAS_WIDTH / rect.width,
          y: CANVAS_HEIGHT / rect.height
        });
      }
    };

    if (canvas) {
      mouse = Mouse.create(canvas);
      mouse.pixelRatio = 1;
      syncMouseScale();
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(syncMouseScale);
        resizeObserver.observe(canvas);
      }
      window.addEventListener('resize', syncMouseScale);

      const mouseConstraint = MouseConstraint.create(engine, {
        mouse,
        constraint: {
          stiffness: 0.6,
          render: { visible: false }
        }
      });
      mouseRef.current = mouse;
      mouseConstraintRef.current = mouseConstraint;
      World.add(engine.world, mouseConstraint);
    }

    // Collision Listener: Props impacting the human deal physical damage & trigger fatal events
    let lastSlapstickCollisionMs = 0;
    Events.on(engine, 'collisionStart', (event) => {
      event.pairs.forEach((pair) => {
        const { bodyA, bodyB } = pair;
        const isRagA = bodyA.label && bodyA.label.startsWith('ragdoll_');
        const isRagB = bodyB.label && bodyB.label.startsWith('ragdoll_');

        if (isRagA || isRagB) {
          const other = isRagA ? bodyB : bodyA;
          const rag = ragdollRef.current;
          if (!rag || rag.isDead) return;

          // If hit by lethal ceiling spikes
          if (other.label === 'ceiling_spike' || other.customData?.isSpike) {
            if (choreographyRunner.currentScenario?.survived === true) return;
            rag.takeDamage(100, other.position, audioSynth, cellularGridRef.current);
            rag.severJoint('neck', cellularGridRef.current, audioSynth);
            return;
          }

          // Harmless surviving outcomes must never disarticulate/squash; trigger light slapstick reaction on kinetic prop hits
          if (choreographyRunner.currentScenario?.survived === true) {
            if (propsRef.current.includes(other) && !other.customData?.isCage) {
              const relVel = Math.hypot(
                bodyA.velocity.x - bodyB.velocity.x,
                bodyA.velocity.y - bodyB.velocity.y
              );
              const now = performance.now();
              if (relVel > 2.2 && now - lastSlapstickCollisionMs >= 450) {
                lastSlapstickCollisionMs = now;
                rag.reduceSanity(6, 'SLAPSTICK_IMPACT');
                vfxSystem.spawnEmote(
                  rag.parts.head?.position.x || 480,
                  rag.parts.head?.position.y || 400,
                  'SWEAT'
                );
              }
            }
            return;
          }

          // If hit by falling/charging props (e.g. 2-ton anvil, monster sandwich, car, meteor, safe)
          if (propsRef.current.includes(other)) {
            const relVel = Math.hypot(
              bodyA.velocity.x - bodyB.velocity.x,
              bodyA.velocity.y - bodyB.velocity.y
            );
            if (relVel > 3.0) {
              const impactDmg = Math.floor(Math.min(100, (other.mass || 10) * relVel * 0.12 + 25));
              rag.takeDamage(impactDmg, other.position, audioSynth, cellularGridRef.current);
              if (impactDmg >= 75 || relVel > 12.0) {
                rag.squash(cellularGridRef.current, audioSynth);
              }
            }
          }
        }
      });
    });

    const CELL_TYPE_MAP = {
      BLOOD: CELL_TYPES.BLOOD,
      FIRE: CELL_TYPES.FIRE,
      ACID: CELL_TYPES.ACID,
      ASH: CELL_TYPES.ASH,
      GOLD: CELL_TYPES.GOLD,
      SPARK: CELL_TYPES.SPARK,
      WATER: CELL_TYPES.WATER,
      LAVA: CELL_TYPES.LAVA,
      OIL: CELL_TYPES.OIL,
      ICE: CELL_TYPES.ICE,
      SMOKE: CELL_TYPES.SMOKE,
      SAND: CELL_TYPES.SAND
    };

    // Connect Choreography Runner Handlers
    choreographyRunner.handlers = {
      // 0. Prepare stage cleanly if a previous wish outcome left corpses or props behind
      onScenarioStart: () => {
        if (engineRef.current && (needsStageResetRef.current || ragdollRef.current?.isDead)) {
          resetSandboxStage(engineRef.current, customizationRef.current, {
            silent: !ragdollRef.current?.isDead
          });
        }
      },

      // 1. SPAWN_OBJECT
      onSpawnObject: (params, customPropDef) => {
        if (!engineRef.current) return;
        const availableSlots = Math.max(0, MAX_TOTAL_PROPS - propsRef.current.length);
        if (availableSlots <= 0) return;
        const newBodies = createPropFromVerb(params, customPropDef).slice(0, availableSlots);
        lastSpawnedPropsRef.current = newBodies;
        newBodies.forEach((body) => {
          propsRef.current.push(body);
          World.add(engineRef.current.world, body);
        });
        if (params?.behavior && newBodies.length > 0) {
          registerPropBehavior(
            propBehaviorsRef.current,
            { ...params, target: 'LAST_BATCH' },
            propsRef.current,
            newBodies
          );
        }
        const isHarmless = choreographyRunner.currentScenario?.survived === true;
        ragdollRef.current?.reduceSanity(isHarmless ? 5 : 25, 'PROP_SUMMONED');
      },

      // 2. DESTROY_JOINT
      onDestroyJoint: (joint, bloodBurst) => {
        if (!ragdollRef.current) return;
        ragdollRef.current.severJoint(joint, cellularGridRef.current, audioSynth);
      },

      // 3. APPLY_FORCE
      onApplyForce: (target, fx, fy) => {
        if (!ragdollRef.current) return;
        ragdollRef.current.applyForceToPart(target, fx, fy);
      },

      // 4. MUTATE_PART
      onMutatePart: (params) => {
        if (!ragdollRef.current) return;
        ragdollRef.current.mutatePart(params, cellularGridRef.current, audioSynth);
      },

      // 5. EMIT_PARTICLES
      onEmitParticles: (params) => {
        if (!cellularGridRef.current) return;
        const rawType = String(params.type || params.particle_type || 'SPARK').toUpperCase();
        const cellType = CELL_TYPE_MAP[rawType] || CELL_TYPES.SPARK;
        cellularGridRef.current.spawnCircle(
          params.x ?? 480,
          params.y ?? 440,
          params.spread || 24,
          cellType,
          params.count || 20
        );
      },

      // 6. ATTACH_CONSTRAINT
      onAttachConstraint: (params) => {
        if (!engineRef.current || !ragdollRef.current) return;
        const rag = ragdollRef.current;
        const partName = params.part || params.bodyA || params.body_a || 'torso';
        const partBody = rag.parts[partName] || rag.parts.torso || rag.parts.head;
        if (!partBody) return;

        const worldX = Number.isFinite(Number(params.world_x)) ? Number(params.world_x) : 480;
        const worldY = Number.isFinite(Number(params.world_y)) ? Number(params.world_y) : 120;
        let targetBody = null;
        let pointB = { x: worldX, y: worldY };

        if (params.target_type === 'LAST_SPAWNED_PROP' && propsRef.current.length > 0) {
          targetBody = propsRef.current[propsRef.current.length - 1];
          pointB = { x: 0, y: 0 };
        }

        const rawStiff = Number(params.stiffness);
        const rawLen = Number(params.length);
        const constr = Constraint.create({
          bodyA: partBody,
          pointA: { x: 0, y: 0 },
          bodyB: targetBody,
          pointB,
          stiffness: Number.isFinite(rawStiff) ? Math.max(0.05, Math.min(1, rawStiff)) : 0.8,
          length: Number.isFinite(rawLen) ? Math.max(2, Math.min(400, rawLen)) : 10,
          render: { visible: false }
        });

        activeConstraintsRef.current.push(constr);
        World.add(engineRef.current.world, constr);
      },

      // 6b. PROP_BEHAVIOR (Compositional autonomous prop behavior)
      onPropBehavior: (params) => {
        registerPropBehavior(
          propBehaviorsRef.current,
          params,
          propsRef.current,
          lastSpawnedPropsRef.current
        );
      },

      // 6c. TWEEN_PROP (Compositional keyframe prop animation)
      onTweenProp: (params) => {
        registerPropTween(
          propTweensRef.current,
          params,
          propsRef.current,
          lastSpawnedPropsRef.current
        );
      },

      // 6d. RAGDOLL_STATE (Compositional player state transition)
      onRagdollState: (params) => {
        if (!ragdollRef.current) return;
        const isHarmless = choreographyRunner.currentScenario?.survived === true;
        applyRagdollStateVerb(ragdollRef.current, params, cellularGridRef.current, audioSynth, isHarmless);
      },

      // 6e. ARENA_HAZARD (Compositional environmental transformation)
      onArenaHazard: (params) => {
        const isHarmless = choreographyRunner.currentScenario?.survived === true;
        registerArenaHazard(arenaHazardsRef.current, params, {
          engine: engineRef.current,
          ragdoll: ragdollRef.current,
          props: propsRef.current,
          cellular: cellularGridRef.current,
          isHarmless,
          audioSynth
        });
      },

      // 7. Dialogue & Taunt
      onDialogueUpdate: (dialogue) => {
        if (onDialogueUpdateRef.current) onDialogueUpdateRef.current(dialogue);
        // Genie's sinister mocking words erode human sanity
        if (dialogue?.speaker && dialogue.speaker.toLowerCase().includes('genie')) {
          const isHarmless = choreographyRunner.currentScenario?.survived === true;
          ragdollRef.current?.reduceSanity(isHarmless ? 5 : 20, 'GENIE_SPEAKS');
        }
      },

      // 8. Wish Outcome
      onWishCompleted: (scenario) => {
        if (scenario && scenario.survived === false) {
          ragdollRef.current?.kill(cellularGridRef.current, audioSynth);
        }
        needsStageResetRef.current = true;
        if (onWishCompletedRef.current) onWishCompletedRef.current(scenario);
      }
    };

    return () => {
      choreographyRunner.reset();
      Events.off(engine);
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener('resize', syncMouseScale);
      if (mouse?.element) {
        mouse.element.removeEventListener('mousemove', mouse.mousemove);
        mouse.element.removeEventListener('mousedown', mouse.mousedown);
        mouse.element.removeEventListener('mouseup', mouse.mouseup);
        mouse.element.removeEventListener('wheel', mouse.mousewheel);
        mouse.element.removeEventListener('touchmove', mouse.mousemove);
        mouse.element.removeEventListener('touchstart', mouse.mousedown);
        mouse.element.removeEventListener('touchend', mouse.mouseup);
      }
      if (mouse) {
        Mouse.clearSourceEvents?.(mouse);
      }
      mouseRef.current = null;
      mouseConstraintRef.current = null;
      World.clear(engine.world, false);
      Engine.clear(engine);
      propsRef.current = [];
      activeConstraintsRef.current = [];
      propBehaviorsRef.current = [];
      propTweensRef.current = [];
      arenaHazardsRef.current = [];
      lastSpawnedPropsRef.current = [];
      ceilingSpikesRef.current = null;
      floorRef.current = null;
      wallsRef.current = [];
      ragdollRef.current = null;
      cellularGridRef.current = null;
      engineRef.current = null;
      needsStageResetRef.current = false;
      vfxSystem.reset();
    };
  }, []);

  // Handle explicit reset & resurrection trigger from App (Try Again / Proceed / Reset Sandbox)
  useEffect(() => {
    if (engineRef.current && resetTrigger > 0) {
      choreographyRunner.reset();
      resetSandboxStage(engineRef.current, customizationRef.current, {
        silent: !ragdollRef.current?.isDead
      });
    }
  }, [resetTrigger]);

  // Update Ragdoll customization dynamically
  useEffect(() => {
    if (ragdollRef.current && customization?.player) {
      const p = customization.player;
      ragdollRef.current.colors = {
        skin: p.skinColor,
        shirt: p.shirtColor,
        pants: p.pantsColor,
        hair: '#3d2618',
        boots: '#0f172a'
      };
      ragdollRef.current.hatStyle = p.hatStyle || 'NONE';
    }
  }, [customization]);

  // Main 60FPS Game & Physics Render Loop
  useEffect(() => {
    const matterCanvas = matterCanvasRef.current;
    const caCanvas = caCanvasRef.current;
    if (!matterCanvas || !caCanvas) return;

    const mCtx = matterCanvas.getContext('2d');
    const caCtx = caCanvas.getContext('2d');
    if (!mCtx || !caCtx) return;

    let lastTime = performance.now();
    let physicsAccumulatorMs = 0;
    let genieAccumulatorMs = 0;
    let blackHoleTick = 0;
    const FIXED_STEP_MS = 1000 / 60;

    const loop = (currentTime) => {
      const dt = Math.min(0.04, (currentTime - lastTime) / 1000);
      lastTime = currentTime;

      const engine = engineRef.current;
      const cellular = cellularGridRef.current;
      const ragdoll = ragdollRef.current;

      // 1. Advance Choreography Runner
      choreographyRunner.update(dt);
      const fx = choreographyRunner.cameraFX;
      const mods = choreographyRunner.worldModifiers;

      // Advance Terraria/Stardew VFX Engine (Returns true during crunchy hit-stop micro-freeze)
      const isFrozen = vfxSystem.update(dt);

      // Apply Persistent World Modifiers (Structural & Gravity)
      if (engine) {
        engine.gravity.x = mods.gravityActive ? mods.gravity.x : 0;
        engine.gravity.y = mods.gravityActive ? mods.gravity.y : 1.0;

        // DELETE_FLOOR: Remove floor static slab when active
        if (mods.deleteFloor && floorRef.current && engine.world.bodies.includes(floorRef.current)) {
          World.remove(engine.world, floorRef.current);
        }

        // CEILING_SPIKES: Spawn lethal spike bodies along y = 54 (guarded if harmless)
        if (mods.ceilingSpikes && !ceilingSpikesRef.current && choreographyRunner.currentScenario?.survived !== true) {
          ceilingSpikesRef.current = [];
          const spikeCount = 20;
          const spacing = (CANVAS_WIDTH - 72) / spikeCount;
          for (let i = 0; i < spikeCount; i++) {
            const sx = 36 + i * spacing + spacing / 2;
            const spike = Bodies.polygon(sx, 54, 3, 14, {
              isStatic: true,
              label: 'ceiling_spike',
              render: { visible: false }
            });
            Body.setAngle(spike, Math.PI); // Point downward into chamber
            ceilingSpikesRef.current.push(spike);
            World.add(engine.world, spike);
          }
        }
      }

      // 2. Fixed-Timestep Physics, Ragdoll Controller & CA Grid Coupling (Pauses during hit-stop)
      // Constant FIXED_STEP_MS prevents Matter.js Verlet delta-ratio (lastDelta) explosion on sub-millisecond remainder steps.
      if (engine && !isFrozen) {
        const timeScale = fx.slowMotion ? 0.35 : 1;
        physicsAccumulatorMs += dt * 1000 * timeScale;
        if (physicsAccumulatorMs > FIXED_STEP_MS * 3) {
          physicsAccumulatorMs = FIXED_STEP_MS * 3;
        }

        while (physicsAccumulatorMs >= FIXED_STEP_MS) {
          physicsAccumulatorMs -= FIXED_STEP_MS;
          const isHarmless = choreographyRunner.currentScenario?.survived === true;
          const gy = Number.isFinite(engine.gravity.y) ? engine.gravity.y : 1;

          // BLACK_HOLE: Fixed-step accretion disk attractive force + spaghettification
          if (mods.blackHole) {
            blackHoleTick++;
            const shouldSpaghettify = blackHoleTick % 12 === 0;
            const hx = mods.blackHole.x;
            const hy = mods.blackHole.y;
            const strength = mods.blackHole.strength || 0.008;
            const allBodies = Composite.allBodies(engine.world);

            allBodies.forEach((b) => {
              if (b.isStatic) return;
              const dx = hx - b.position.x;
              const dy = hy - b.position.y;
              const dist = Math.hypot(dx, dy) || 1;
              const cappedDist = Math.max(dist, 30);
              const m = b.mass || 1;
              const forceMag = strength * m * 0.4;

              Body.applyForce(b, b.position, {
                x: (dx / cappedDist) * forceMag,
                y: (dy / cappedDist) * forceMag
              });

              // Spaghettify ragdoll limb if within 45px of event horizon (throttled every ~200ms)
              if (shouldSpaghettify && dist < 45 && ragdoll) {
                const partKey = Object.keys(ragdoll.parts).find((k) => ragdoll.parts[k] === b);
                if (partKey) {
                  const curScaleY = ragdoll.partScales?.[partKey]?.y ?? 1;
                  if (!isHarmless || curScaleY < 1.8) {
                    ragdoll.mutatePart(
                      {
                        part: partKey,
                        scale_x: 0.92,
                        scale_y: 1.12,
                        explode_if_scale_above: isHarmless ? 999 : 3.0
                      },
                      cellular,
                      audioSynth
                    );
                  }

                  if (!isHarmless) {
                    if (partKey === 'head') ragdoll.severJoint('neck', cellular, audioSynth);
                    else if (partKey === 'leftArm') ragdoll.severJoint('leftShoulder', cellular, audioSynth);
                    else if (partKey === 'rightArm') ragdoll.severJoint('rightShoulder', cellular, audioSynth);
                    else if (partKey === 'leftLeg') ragdoll.severJoint('leftHip', cellular, audioSynth);
                    else if (partKey === 'rightLeg') ragdoll.severJoint('rightHip', cellular, audioSynth);
                  }
                }
              }
            });
          } else {
            blackHoleTick = 0;
          }

          // DELETE_FLOOR: Fixed-step pit of FIRE & ACID particle emission
          if (mods.deleteFloor && cellular) {
            for (let y = 168; y < 180; y++) {
              for (let x = 1; x < 319; x++) {
                if (random() < 0.2) {
                  const cType = random() < 0.6 ? CELL_TYPES.FIRE : CELL_TYPES.ACID;
                  cellular.set(x, y, cType, 25, (random() - 0.5) * 2, -random() * 2.5);
                }
              }
            }
          }

          propsRef.current.forEach((b) => {
            // Record aerodynamic speed lines & re-entry friction glow
            const propLabel = b.customData?.customDef?.name || b.customData?.propType;
            vfxSystem.recordSpeedStreak(b, propLabel);

            const boundsH = b.bounds ? (b.bounds.max.y - b.bounds.min.y) : 0;
            const halfH = Math.max(
              8,
              Math.min(
                200,
                boundsH > 0
                  ? boundsH * 0.5
                  : (b.customData?.height ? b.customData.height * 0.5 : (b.customData?.radius || 20))
              )
            );

            // Terraria Ground Impact Detection (Shockwave + Food/Spark Debris Explosion)
            if (!mods.deleteFloor && b.position.y + halfH >= 496 && b.velocity.y > 4.5 && !b.hasImpactedFloor) {
              b.hasImpactedFloor = true;
              const intensity = Math.min(2.5, (b.mass || 100) / 110);
              vfxSystem.spawnImpactDebris(
                b.position.x,
                504,
                propLabel,
                intensity
              );
              vfxSystem.triggerHitStop(2);

              const pKey = String(propLabel || '').toUpperCase();
              if (pKey.includes('PIANO')) {
                audioSynth.playPianoCrash();
              } else if (pKey.includes('BELL')) {
                audioSynth.playBellGong();
              } else if (pKey.includes('CAR')) {
                audioSynth.playCarCrash();
              } else if (pKey.includes('SANDWICH')) {
                audioSynth.playSplat();
              } else if (pKey.includes('DEER')) {
                audioSynth.playStampede();
              } else if (pKey.includes('SAFE')) {
                audioSynth.playSafeImpact();
              } else {
                audioSynth.playThud(Math.min(1.0, intensity * 0.45));
              }
            }

            if (b.customData?.buoyant) {
              Body.applyForce(b, b.position, {
                x: Math.sin(currentTime * 0.003) * 0.0004 * (b.mass || 1),
                y: gy !== 0 ? -gy * 0.00125 * (b.mass || 1) : 0
              });
            } else if (b.customData?.flutter) {
              Body.applyForce(b, b.position, {
                x: Math.sin(currentTime * 0.008 + b.position.y * 0.05) * 0.0005 * (b.mass || 1),
                y: gy !== 0 ? -gy * 0.00065 * (b.mass || 1) : 0
              });
            } else if (b.customData?.charge) {
              const targetX = ragdoll?.parts?.torso?.position?.x ?? ragdoll?.parts?.head?.position?.x ?? 480;
              const dirX = b.position.x > targetX + 12
                ? -1
                : b.position.x < targetX - 12
                  ? 1
                  : (b.velocity.x >= 0 ? 1 : -1);
              Body.applyForce(b, b.position, {
                x: dirX * 0.012 * (b.mass || 1),
                y: 0
              });
            }
          });

          // Step compositional prop behaviors, keyframe tweens & timed arena hazards
          stepPropBehaviors(
            propBehaviorsRef.current,
            { engine, ragdoll, props: propsRef.current, cellular, isHarmless, audioSynth },
            FIXED_STEP_MS
          );
          stepPropTweens(
            propTweensRef.current,
            { engine, props: propsRef.current },
            FIXED_STEP_MS
          );
          stepArenaHazards(
            arenaHazardsRef.current,
            { engine, ragdoll, props: propsRef.current, cellular, isHarmless, audioSynth },
            FIXED_STEP_MS
          );

          // Update Ragdoll Stress Severing, Stumps & Posture (with overhead danger tracking)
          if (ragdoll) {
            const headX = ragdoll.parts.head?.position?.x ?? ragdoll.parts.torso?.position?.x ?? 480;
            const nearestFallingProp = !isHarmless
              ? propsRef.current.find(
                  (b) => b.position.y < 420 && Math.abs(b.position.x - headX) < 160 && b.velocity.y > 2.5
                )
              : null;
            ragdoll.update(
              cellular,
              CANVAS_WIDTH,
              CANVAS_HEIGHT,
              nearestFallingProp ? nearestFallingProp.position : null,
              FIXED_STEP_MS,
              { isHarmless, gravityY: gy }
            );
          }

          Engine.update(engine, FIXED_STEP_MS);

          // Release mouse drag if the dragged body was exploded or culled
          const mc = mouseConstraintRef.current;
          if (mc?.body && !engine.world.bodies.includes(mc.body)) {
            mc.body = null;
            if (mc.constraint) {
              mc.constraint.bodyB = null;
              mc.constraint.pointB = { x: 0, y: 0 };
            }
          }

          // Safety clamp: keep ragdoll parts inside the visible arena (freeze fallen parts past y=700 when floor deleted)
          Object.values(ragdoll?.parts || {}).forEach((b) => {
            if (!b || b.isStatic) return;
            let clamped = false;
            let nx = b.position.x;
            let ny = b.position.y;
            let vx = b.velocity.x;
            let vy = b.velocity.y;

            if (nx < 42) { nx = 42; vx = Math.abs(vx) * 0.3; clamped = true; }
            if (nx > 918) { nx = 918; vx = -Math.abs(vx) * 0.3; clamped = true; }
            if (ny < 44) { ny = 44; vy = Math.max(0, Math.abs(vy) * 0.25); clamped = true; }
            if (!mods.deleteFloor && ny > 498) { ny = 498; vy = Math.min(0, -Math.abs(vy) * 0.2); clamped = true; }
            else if (mods.deleteFloor && ny > 700) { ny = 700; vx = 0; vy = 0; clamped = true; }

            if (clamped) {
              Body.setPosition(b, { x: nx, y: ny });
              Body.setVelocity(b, { x: vx, y: vy });
            }
          });

          // Cull props that fall off-screen when floor is deleted; otherwise clamp inside chamber bounds
          for (let pi = propsRef.current.length - 1; pi >= 0; pi--) {
            const b = propsRef.current[pi];
            if (!b || b.isStatic) continue;
            if (mods.deleteFloor && b.position.y > 720) {
              World.remove(engine.world, b);
              propsRef.current.splice(pi, 1);
              continue;
            }
            const boundsH = b.bounds ? (b.bounds.max.y - b.bounds.min.y) : 0;
            const halfH = Math.max(
              8,
              Math.min(
                200,
                boundsH > 0
                  ? boundsH * 0.5
                  : (b.customData?.height ? b.customData.height * 0.5 : (b.customData?.radius || 20))
              )
            );
            const minY = 36 + halfH;
            const maxY = 504 - halfH;
            if (b.position.y < minY) {
              Body.setPosition(b, { x: b.position.x, y: minY });
              Body.setVelocity(b, { x: b.velocity.x, y: Math.max(0, Math.abs(b.velocity.y) * 0.2) });
            } else if (!mods.deleteFloor && maxY >= minY && b.position.y > maxY) {
              Body.setPosition(b, { x: b.position.x, y: maxY });
              Body.setVelocity(b, { x: b.velocity.x, y: Math.min(0, -Math.abs(b.velocity.y) * 0.1) });
            }
          }

          // Update Cellular Automata Grid & Bidirectional Solid/Fluid/Thermal Coupling
          if (cellular) {
            const staticBarriers = [
              ...(mods.deleteFloor || !floorRef.current ? [] : [floorRef.current]),
              ...wallsRef.current,
              ...(ceilingSpikesRef.current || [])
            ];
            const activeBodies = [
              ...staticBarriers,
              ...Object.values(ragdoll?.parts || {}),
              ...(ragdoll?.meatChunks?.map((c) => c.body).filter(Boolean) || []),
              ...propsRef.current
            ];

            cellular.step(
              activeBodies,
              (bodyIdx) => {
                const hitBody = activeBodies[bodyIdx];
                if (ragdoll && hitBody?.label?.startsWith('ragdoll_')) {
                  const nonLethal = choreographyRunner.currentScenario?.survived === true;
                  ragdoll.onAcidContact(hitBody, cellular, audioSynth, nonLethal);
                }
              },
              (bodyIdx, weight) => {
                const hitBody = activeBodies[bodyIdx];
                if (ragdoll && hitBody?.label?.startsWith('ragdoll_')) {
                  ragdoll.onGoldWeight(hitBody, weight);
                }
              },
              (bodyIdx, fluidStats) => {
                const hitBody = activeBodies[bodyIdx];
                if (!hitBody || hitBody.isStatic) return;

                const totalSubmerged = fluidStats.submergedWater + fluidStats.submergedLava + fluidStats.submergedOil;
                if (totalSubmerged > 0) {
                  const dragFactor = fluidStats.submergedLava > 0 ? 0.86 : 0.93;
                  if (gy !== 0) {
                    // Calibrated Archimedes buoyancy opposite active gravity
                    const gravityAccel = 0.001 * Math.max(0.2, Math.abs(gy));
                    const isLightProp = !hitBody.label?.startsWith('ragdoll_') && (hitBody.mass || 1) < 30;
                    const submergedFraction = Math.min(1, totalSubmerged / 80);
                    const liftRatio = isLightProp ? 1.12 : 0.68;
                    const buoyancyLift = gravityAccel * (hitBody.mass || 1) * submergedFraction * liftRatio;
                    Body.applyForce(hitBody, hitBody.position, { x: 0, y: -Math.sign(gy) * buoyancyLift });
                  }
                  Body.setVelocity(hitBody, {
                    x: hitBody.velocity.x * dragFactor,
                    y: hitBody.velocity.y * dragFactor
                  });
                }

                if (ragdoll && hitBody.label?.startsWith('ragdoll_')) {
                  if (fluidStats.fireContacts >= 3 && ragdoll.state !== 'BURNING' && !ragdoll.isDead) {
                    if (!isHarmless) {
                      ragdoll.burn(audioSynth);
                      ragdoll.takeDamage(2, hitBody.position, audioSynth, cellular);
                    }
                  } else if (fluidStats.iceContacts >= 18 && ragdoll.state !== 'FROZEN' && !ragdoll.isDead) {
                    ragdoll.freeze(audioSynth);
                  }
                }
              }
            );
          }
        }
      }

      // 5. Update Genie Procedural Animation (locked to 60Hz steps & seeded PRNG)
      const activeTheme = themeRef.current;
      const genie = genieAnimRef.current;
      const genieCustom = customizationRef.current?.genie || activeTheme.genieDefaults;
      genieAccumulatorMs += dt * 1000;
      if (genieAccumulatorMs > FIXED_STEP_MS * 3) genieAccumulatorMs = FIXED_STEP_MS * 3;
      while (genieAccumulatorMs >= FIXED_STEP_MS) {
        genieAccumulatorMs -= FIXED_STEP_MS;
        genie.frame++;
        genie.targetY = 220 + Math.sin(genie.frame * 0.05) * 16;
        genie.y += (genie.targetY - genie.y) * 0.05;

        if (genie.frame % 3 === 0) {
          genie.smokeParticles.push({
            x: genie.x + (random() * 14 - 7),
            y: genie.y + 36,
            vx: (random() - 0.5) * 1.5,
            vy: 2.2 + random() * 1.2,
            radius: 14 + random() * 8,
            color: random() > 0.5 ? genieCustom.primaryColor : genieCustom.secondaryColor,
            alpha: 0.7,
            life: 40
          });
        }
        genie.smokeParticles.forEach((sp) => {
          sp.x += sp.vx;
          sp.y += sp.vy;
          sp.radius *= 0.97;
          sp.alpha -= 0.016;
        });
        genie.smokeParticles = genie.smokeParticles.filter((sp) => sp.alpha > 0 && sp.radius > 2);
      }

      // ==========================================
      // LAYER 1: 960x540 Matter.js Physics Canvas
      // ==========================================
      mCtx.save();
      mCtx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Camera FX: Screen Shake (seeded PRNG for deterministic replay)
      if (fx.shake > 0) {
        const sx = (random() - 0.5) * fx.shake;
        const sy = (random() - 0.5) * fx.shake;
        mCtx.translate(sx, sy);
      }

      // Camera FX: Zoom on Player
      if (fx.zoomOnPlayer) {
        mCtx.translate(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
        mCtx.scale(1.15, 1.15);
        mCtx.translate(-CANVAS_WIDTH / 2, -CANVAS_HEIGHT / 2);
      }

      // Chamber Background
      const chamber = activeTheme.chamberColors;
      const bgGrad = mCtx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
      bgGrad.addColorStop(0, chamber.bgTop);
      bgGrad.addColorStop(1, chamber.bgBottom);
      mCtx.fillStyle = bgGrad;
      mCtx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Subtle Architectural Stone Archways & Chamber Pillars (depth layer)
      mCtx.save();
      mCtx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      [140, 480, 820].forEach((ax) => {
        mCtx.beginPath();
        mCtx.moveTo(ax - 72, 504);
        mCtx.lineTo(ax - 72, 180);
        mCtx.arc(ax, 180, 72, Math.PI, 0, false);
        mCtx.lineTo(ax + 72, 504);
        mCtx.closePath();
        mCtx.fill();
        mCtx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
        mCtx.lineWidth = 2;
        mCtx.stroke();
      });
      // Soft radial mysticism halo behind the lamp/genie side
      const lampHalo = mCtx.createRadialGradient(220, 470, 6, 220, 470, 140);
      lampHalo.addColorStop(0, (chamber.accentHex || '#ffd166') + '26');
      lampHalo.addColorStop(1, 'rgba(0,0,0,0)');
      mCtx.fillStyle = lampHalo;
      mCtx.beginPath();
      mCtx.arc(220, 470, 140, 0, Math.PI * 2);
      mCtx.fill();
      mCtx.restore();

      // Chamber Stone Wall Brickwork Helper
      const brickPrimary = chamber.brickPrimary || '#1f1633';
      const brickSecondary = chamber.brickSecondary || '#2c2046';
      const drawBrickRect = (bx, by, bw, bh, brickW = 24, brickH = 12) => {
        mCtx.fillStyle = brickPrimary;
        mCtx.fillRect(bx, by, bw, bh);
        const rows = Math.ceil(bh / brickH);
        for (let r = 0; r < rows; r++) {
          const py = by + r * brickH;
          const offset = (r % 2) * (brickW / 2);
          for (let px = bx - offset; px < bx + bw; px += brickW) {
            const x0 = Math.max(bx, px);
            const x1 = Math.min(bx + bw, px + brickW - 1);
            const y1 = Math.min(by + bh, py + brickH - 1);
            if (x1 <= x0 || y1 <= py) continue;
            // Deterministic subtle tone variation per brick cell
            const hash = ((r * 31 + Math.floor(px / brickW) * 17) & 7);
            mCtx.fillStyle = hash < 3 ? brickSecondary : hash === 7 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
            mCtx.fillRect(x0 + 1, py + 1, Math.max(0, x1 - x0 - 1), Math.max(0, y1 - py - 1));
          }
          // Horizontal mortar line
          mCtx.fillStyle = 'rgba(0, 0, 0, 0.35)';
          mCtx.fillRect(bx, py, bw, 1);
        }
      };

      drawBrickRect(0, 0, 36, CANVAS_HEIGHT, 18, 12); // Left Wall
      drawBrickRect(CANVAS_WIDTH - 36, 0, 36, CANVAS_HEIGHT, 18, 12); // Right Wall
      drawBrickRect(0, 0, CANVAS_WIDTH, 36, 28, 12); // Ceiling Wall

      // Floor rendering (respects DELETE_FLOOR modifier)
      if (!mods.deleteFloor) {
        drawBrickRect(0, 504, CANVAS_WIDTH, 36, 32, 12); // Floor Stone Slab
        // Crisp inner bevel trim along playable arena floor top surface (y=504)
        mCtx.fillStyle = chamber.accentHex ? chamber.accentHex + '44' : 'rgba(255, 209, 102, 0.25)';
        mCtx.fillRect(36, 504, CANVAS_WIDTH - 72, 2);
      } else {
        // Pit of fire & acid
        mCtx.fillStyle = '#2b0938';
        mCtx.fillRect(0, 504, CANVAS_WIDTH, 36);
      }

      // Inner Arena Trim Borders
      mCtx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      mCtx.lineWidth = 1;
      mCtx.strokeRect(36.5, 36.5, CANVAS_WIDTH - 73, 467);

      // Grounded Contact Shadows under Lamp & Ragdoll
      if (!mods.deleteFloor) {
        mCtx.save();
        mCtx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        mCtx.beginPath();
        mCtx.ellipse(genie.x, 504, 28, 4.5, 0, 0, Math.PI * 2);
        mCtx.fill();
        if (ragdoll?.parts?.torso) {
          const rx = Math.max(52, Math.min(908, ragdoll.parts.torso.position.x));
          const heightAboveFloor = Math.max(0, 440 - ragdoll.parts.torso.position.y);
          const shadowScale = Math.max(0.35, 1 - heightAboveFloor / 360);
          mCtx.globalAlpha = 0.48 * shadowScale;
          mCtx.beginPath();
          mCtx.ellipse(rx, 504, 22 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
          mCtx.fill();
        }
        mCtx.restore();
      }

      // Ceiling Spikes Rendering
      if (ceilingSpikesRef.current && ceilingSpikesRef.current.length > 0) {
        mCtx.fillStyle = '#64748b';
        mCtx.strokeStyle = '#334155';
        mCtx.lineWidth = 1.5;
        ceilingSpikesRef.current.forEach((spike) => {
          mCtx.save();
          mCtx.translate(spike.position.x, spike.position.y);
          mCtx.beginPath();
          mCtx.moveTo(0, 14);
          mCtx.lineTo(-10, -10);
          mCtx.lineTo(10, -10);
          mCtx.closePath();
          mCtx.fill();
          mCtx.stroke();
          mCtx.restore();
        });
      }

      // Animated 16-Bit Torches on Walls (Dynamic radial lighting gradient + flickering flame tongue)
      const flameFlicker = Math.sin(currentTime * 0.014) * 4;
      [50, CANVAS_WIDTH - 50].forEach((tx) => {
        // Torch Dynamic Radial Light Gradient (Terraria Wall Torch Lighting)
        const torchLight = mCtx.createRadialGradient(tx, 220, 4, tx, 220, 115 + flameFlicker);
        torchLight.addColorStop(0, (chamber.torchFlame || '#f97316') + '55');
        torchLight.addColorStop(0.5, (chamber.torchFlame || '#f97316') + '15');
        torchLight.addColorStop(1, 'rgba(0,0,0,0)');
        mCtx.fillStyle = torchLight;
        mCtx.beginPath();
        mCtx.arc(tx, 220, 115 + flameFlicker, 0, Math.PI * 2);
        mCtx.fill();

        // Pixel Torch Iron Bracket
        mCtx.fillStyle = '#475569';
        mCtx.fillRect(tx - 3, 224, 6, 14);

        // Animated Multi-Stage Flame Tongue
        mCtx.fillStyle = chamber.torchFlame || '#f97316';
        mCtx.beginPath();
        mCtx.moveTo(tx - 5, 224);
        mCtx.quadraticCurveTo(tx + flameFlicker * 0.5, 206 - Math.abs(flameFlicker), tx, 200);
        mCtx.quadraticCurveTo(tx - flameFlicker * 0.5, 206, tx + 5, 224);
        mCtx.fill();

        // Inner Yellow/White Hot Core
        mCtx.fillStyle = '#fef08a';
        mCtx.beginPath();
        mCtx.arc(tx, 218, 2.5, 0, Math.PI * 2);
        mCtx.fill();
      });

      // Procedural Floor Cracks from Heavy Impact Collisions
      vfxSystem.renderCracks(mCtx);

      // BLACK_HOLE Accretion Disk Rendering
      if (mods.blackHole) {
        const hx = mods.blackHole.x;
        const hy = mods.blackHole.y;
        mCtx.save();
        mCtx.translate(hx, hy);
        const t = currentTime * 0.005;
        mCtx.rotate(t);

        const vortexGrad = mCtx.createRadialGradient(0, 0, 8, 0, 0, 75);
        vortexGrad.addColorStop(0, '#000000');
        vortexGrad.addColorStop(0.35, '#7928ca');
        vortexGrad.addColorStop(0.7, '#ff0080');
        vortexGrad.addColorStop(1, 'rgba(0,0,0,0)');
        mCtx.fillStyle = vortexGrad;
        mCtx.beginPath();
        mCtx.ellipse(0, 0, 80, 42, t * 0.4, 0, Math.PI * 2);
        mCtx.fill();

        mCtx.fillStyle = '#000000';
        mCtx.beginPath();
        mCtx.arc(0, 0, 18, 0, Math.PI * 2);
        mCtx.fill();
        mCtx.strokeStyle = '#ffffff';
        mCtx.lineWidth = 2;
        mCtx.stroke();
        mCtx.restore();
      }

      // Render Floating Genie Entity at x = 220, y = 220
      renderGenieEntity(mCtx, genie, activeTheme, genieCustom, currentTime);

      // Prune stale constraints referencing removed bodies and render active constraints
      if (engine && activeConstraintsRef.current.length > 0) {
        const liveBodies = new Set(engine.world.bodies);
        activeConstraintsRef.current = activeConstraintsRef.current.filter((c) => {
          const validA = !c.bodyA || liveBodies.has(c.bodyA);
          const validB = !c.bodyB || liveBodies.has(c.bodyB);
          if (!validA || !validB) {
            World.remove(engine.world, c);
            return false;
          }
          return true;
        });

        mCtx.strokeStyle = '#f8f9fa';
        mCtx.lineWidth = 2;
        activeConstraintsRef.current.forEach((c) => {
          let pA = c.pointA || { x: 0, y: 0 };
          if (c.bodyA) {
            const cosA = Math.cos(c.bodyA.angle || 0);
            const sinA = Math.sin(c.bodyA.angle || 0);
            pA = {
              x: c.bodyA.position.x + (pA.x * cosA - pA.y * sinA),
              y: c.bodyA.position.y + (pA.x * sinA + pA.y * cosA)
            };
          }
          let pB = c.pointB || { x: 0, y: 0 };
          if (c.bodyB) {
            const cosB = Math.cos(c.bodyB.angle || 0);
            const sinB = Math.sin(c.bodyB.angle || 0);
            pB = {
              x: c.bodyB.position.x + (pB.x * cosB - pB.y * sinB),
              y: c.bodyB.position.y + (pB.x * sinB + pB.y * cosB)
            };
          }
          mCtx.beginPath();
          mCtx.moveTo(pA.x, pA.y);
          mCtx.lineTo(pB.x, pB.y);
          mCtx.stroke();
        });
      }

      // Render Matter Props (with Terraria/Stardew procedural sprite deformation clock)
      propsRef.current.forEach((body) => {
        renderPropBody(mCtx, body, currentTime);
      });

      // Render Matter Ragdoll
      if (ragdoll) {
        ragdoll.render(mCtx, currentTime);
      }

      // Render Active Arena Hazards (e.g., Laser Sweep beams)
      renderArenaHazards(mCtx, arenaHazardsRef.current);

      // Render Terraria & Stardew Valley Layer (Debris, Shockwaves, Emotes, Combat Text, Dust Motes)
      vfxSystem.render(mCtx);

      // Camera FX: Red Gore Flash
      if (fx.redGoreFlash > 0) {
        mCtx.fillStyle = `rgba(239, 35, 60, ${fx.redGoreFlash})`;
        mCtx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      }

      mCtx.restore();

      // Camera FX: CRT Glitch Slices & Chromatic Shift (screen-space after transform restore)
      if (fx.crtGlitch > 0) {
        for (let g = 0; g < 5; g++) {
          const sliceY = Math.floor(random() * Math.max(1, CANVAS_HEIGHT - 28));
          const sliceH = 8 + Math.floor(random() * 20);
          const shiftX = Math.round((random() - 0.5) * 28 * fx.crtGlitch);
          mCtx.drawImage(matterCanvas, 0, sliceY, CANVAS_WIDTH, sliceH, shiftX, sliceY, CANVAS_WIDTH, sliceH);
        }
        mCtx.fillStyle = `rgba(0, 245, 212, ${0.12 * fx.crtGlitch})`;
        mCtx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      }

      // ==========================================
      // LAYER 2: 320x180 Pixelated CA Overlay Canvas
      // ==========================================
      caCtx.clearRect(0, 0, caCanvas.width, caCanvas.height);
      if (cellular) {
        cellular.renderToImageData(caCtx);
      }

      animFrameRef.current = requestAnimationFrame(loop);
    };

    animFrameRef.current = requestAnimationFrame(loop);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  const renderGenieEntity = (ctx, genie, th, genieCustom, currentTime = 0) => {
    ctx.save();
    const archetype = genieCustom.archetype || th.genieDefaults?.archetype || 'DJINN_CLASSIC';
    const primary = genieCustom.primaryColor || th.genieDefaults?.primaryColor || '#06b6d4';
    const secondary = genieCustom.secondaryColor || th.genieDefaults?.secondaryColor || '#f59e0b';
    const eyeColor = genieCustom.eyeColor || th.genieDefaults?.eyeColor || '#fef08a';
    const isCasting = choreographyRunner.isPlaying;
    const relic = genieCustom.relic || th.genieDefaults?.relic || (
      th.id === 'shenron_dragon' ? 'DRAGON_BALL' : th.id === 'corporate_demon' ? 'BLOOD_CONTRACT' : 'MAGIC_LAMP'
    );

    // Relic on ground below Genie
    drawProceduralRelic(ctx, relic, genie.x - 24, 456, 48, genieCustom);

    // Relic radiant glow rings when casting
    if (isCasting) {
      const relicPulse = Math.sin(currentTime * 0.008) * 8;
      ctx.save();
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(genie.x, 480, 24 + relicPulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Cosmic Energy Lightning Conduit from Genie to Prop Spawn Rift
    if (isCasting) {
      ctx.save();
      ctx.strokeStyle = primary;
      ctx.lineWidth = 3;
      ctx.shadowColor = primary;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(genie.x + 24, genie.y - 24);
      const steps = 7;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const jitterX = Math.sin(currentTime * 0.02 + s * 2.7) * 8;
        const jitterY = Math.cos(currentTime * 0.023 + s * 3.1) * 8;
        const lx = (genie.x + 24) + (480 - (genie.x + 24)) * t + jitterX;
        const ly = (genie.y - 24) + (80 - (genie.y - 24)) * t + jitterY;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Smoke Tail Particles
    genie.smokeParticles.forEach((sp) => {
      ctx.save();
      ctx.globalAlpha = sp.alpha;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Swirling Smoky Tail Curve
    ctx.save();
    ctx.strokeStyle = primary;
    ctx.lineWidth = archetype.includes('DRAGON') ? 16 : 12;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(genie.x, 470);
    ctx.bezierCurveTo(genie.x - 45, 380, genie.x - 30, genie.y + 70, genie.x, genie.y + 30);
    ctx.stroke();
    ctx.restore();

    // Genie Torso & Head
    ctx.save();
    ctx.translate(genie.x, genie.y);

    // Aura Glow
    const auraRadius = archetype === 'DRAGON_SUPER' ? 95 : isCasting ? 85 : 65;
    const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, auraRadius);
    aura.addColorStop(0, primary + (isCasting ? 'bb' : '88'));
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
    ctx.fill();

    // Special: Super Shenron Golden Celestial Wings
    if (archetype === 'DRAGON_SUPER') {
      ctx.fillStyle = primary + 'cc';
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-15, 0);
      ctx.bezierCurveTo(-60, -40, -85, -10, -50, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.bezierCurveTo(60, -40, 85, -10, 50, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Torso: Porunga is much broader and more muscular
    ctx.fillStyle = primary;
    ctx.beginPath();
    if (archetype === 'DRAGON_PORUNGA') {
      ctx.ellipse(0, 10, 36, 24, 0, 0, Math.PI * 2);
    } else {
      ctx.ellipse(0, 10, 26, 20, 0, 0, Math.PI * 2);
    }
    ctx.fill();

    // Torso Muscle / Accent lines / Spellcasting Arms
    if (archetype === 'DRAGON_PORUNGA') {
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-14, 8, 10, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(14, 8, 10, 0.2, Math.PI - 0.2);
      ctx.stroke();
      // Shoulder spikes
      ctx.fillStyle = '#0f172a';
      [[-36, 4], [36, 4]].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx * 1.25, sy - 14);
        ctx.lineTo(sx * 0.8, sy - 8);
        ctx.closePath();
        ctx.fill();
      });
    } else {
      // Arms: If casting, raise in Boss Spellcasting Stance; otherwise crossed arms
      if (isCasting) {
        ctx.strokeStyle = secondary;
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        // Left arm raised
        ctx.beginPath();
        ctx.moveTo(-16, 8);
        ctx.quadraticCurveTo(-34, -10, -26, -24);
        ctx.stroke();
        // Right arm raised
        ctx.beginPath();
        ctx.moveTo(16, 8);
        ctx.quadraticCurveTo(34, -10, 26, -24);
        ctx.stroke();

        // Glowing Spellcasting Hand Orbs
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = secondary;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(-26, -24, 6, 0, Math.PI * 2);
        ctx.arc(26, -24, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      } else {
        // Crossed Arms (Calm Idle)
        ctx.strokeStyle = secondary;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 16, 20, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
    }

    // Rotating 3D Arcane Summoning Glyphs (Terraria Boss Aura)
    if (isCasting) {
      const glyphs = ['✦', '◈', '✵', '⚝', '❖', '✴'];
      const time = currentTime * 0.0035;
      glyphs.forEach((gl, idx) => {
        const gAngle = time + (idx / glyphs.length) * Math.PI * 2;
        const gx = Math.cos(gAngle) * 50;
        const gy = -26 + Math.sin(gAngle) * 14;
        const gScale = 0.7 + Math.sin(gAngle + Math.PI / 2) * 0.35;
        ctx.save();
        ctx.font = `bold ${Math.floor(14 * gScale)}px sans-serif`;
        ctx.fillStyle = secondary;
        ctx.shadowColor = secondary;
        ctx.shadowBlur = 10;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(gl, gx, gy);
        ctx.restore();
      });
    }

    // Head
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.arc(0, -26, archetype === 'DRAGON_PORUNGA' ? 18 : 15, 0, Math.PI * 2);
    ctx.fill();

    // Archetype Horns & Head Adornments
    if (archetype === 'DRAGON_PORUNGA') {
      // Massive horizontal curved black Namekian horns
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, -30);
      ctx.bezierCurveTo(-38, -32, -50, -48, -42, -58);
      ctx.bezierCurveTo(-32, -45, -20, -38, -8, -34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(12, -30);
      ctx.bezierCurveTo(38, -32, 50, -48, 42, -58);
      ctx.bezierCurveTo(32, -45, 20, -38, 8, -34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Dorsal Head Fin
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(-4, -42);
      ctx.lineTo(0, -52);
      ctx.lineTo(4, -42);
      ctx.closePath();
      ctx.fill();
    } else if (archetype === 'DRAGON_SHENRON' || archetype === 'DRAGON_SHADOW' || archetype === 'DRAGON') {
      // Antler deer horns
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-8, -38);
      ctx.lineTo(-20, -56);
      ctx.moveTo(-15, -48);
      ctx.lineTo(-8, -54);
      ctx.moveTo(8, -38);
      ctx.lineTo(20, -56);
      ctx.moveTo(15, -48);
      ctx.lineTo(8, -54);
      ctx.stroke();

      // Dragon Whiskers
      ctx.strokeStyle = primary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, -20);
      ctx.bezierCurveTo(-22, -14, -30, -4, -34, 12);
      ctx.moveTo(8, -20);
      ctx.bezierCurveTo(22, -14, 30, -4, 34, 12);
      ctx.stroke();
    } else if (archetype === 'DJINN_IFRIT') {
      // Blazing Magma Horns
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(-10, -36);
      ctx.lineTo(-20, -55);
      ctx.lineTo(-6, -42);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(10, -36);
      ctx.lineTo(20, -55);
      ctx.lineTo(6, -42);
      ctx.closePath();
      ctx.fill();
    } else if (archetype === 'DEMON_BAPHOMET') {
      // Curved Ram Horns
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-16, -26, 12, Math.PI * 0.8, Math.PI * 1.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(16, -26, 12, -Math.PI * 0.8, -Math.PI * 1.8, true);
      ctx.stroke();
    } else if (archetype.includes('DEMON')) {
      // Classic Devil Horns
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(-10, -36);
      ctx.lineTo(-18, -50);
      ctx.lineTo(-4, -40);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(10, -36);
      ctx.lineTo(18, -50);
      ctx.lineTo(4, -40);
      ctx.closePath();
      ctx.fill();
    } else if (archetype === 'DJINN_CLASSIC' || archetype === 'DJINN') {
      // Turban Crest Jewel
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(0, -40, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing Eyes
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.arc(-5, -26, archetype === 'DRAGON_PORUNGA' ? 4 : 3, 0, Math.PI * 2);
    ctx.arc(5, -26, archetype === 'DRAGON_PORUNGA' ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  };

  return (
    <div
      ref={containerRef}
      onClick={() => audioSynth.unlock()}
      className="relative w-full h-full flex items-center justify-center overflow-hidden select-none p-1 sm:p-2"
      style={{
        containerType: 'size',
        background: `radial-gradient(ellipse at center, ${theme?.chamberColors?.bgTop || '#171129'}66 0%, #07081200 75%)`
      }}
    >
      <div
        className="relative overflow-hidden rounded-lg border border-slate-800/80 shadow-[0_0_45px_rgba(0,0,0,0.75)]"
        style={{
          width: 'min(calc(100cqw - 8px), calc((100cqh - 8px) * 16 / 9))',
          height: 'min(calc(100cqh - 8px), calc((100cqw - 8px) * 9 / 16))'
        }}
      >
        <canvas
          ref={matterCanvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
          aria-label="Interactive physics sandbox arena — drag the ragdoll"
        />

        <canvas
          ref={caCanvasRef}
          width={320}
          height={180}
          className="absolute inset-0 w-full h-full pixel-perfect pointer-events-none"
        />

        <div className="absolute inset-0 scanlines pointer-events-none opacity-25" />
        <div className="absolute inset-0 vignette pointer-events-none" />
      </div>
    </div>
  );
}
