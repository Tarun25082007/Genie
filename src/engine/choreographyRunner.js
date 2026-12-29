// Millisecond Choreography Runner Executing the 12 Atomic & Dynamic Verbs + Stage Sequencer
import { audioSynth } from './audioSynth.js';
import { setRandomSeed, deriveSeed } from '../utils/prng.js';

export class ChoreographyRunner {
  constructor() {
    this.timeline = [];
    this.elapsedMs = 0;
    this.wallElapsedMs = 0;
    this.isPlaying = false;
    this.currentScenario = null;
    this.seed = null;

    // Camera FX state
    this.cameraFX = {
      shake: 0,
      redGoreFlash: 0,
      slowMotion: false,
      slowMotionEndMs: null,
      zoomOnPlayer: false,
      zoomEndMs: null,
      crtGlitch: 0
    };

    // World Modifiers
    this.worldModifiers = {
      gravityActive: false,
      gravity: { x: 0, y: 1.0 },
      gravityRestoreAtMs: null,
      deleteFloor: false,
      blackHole: null,
      blackHoleRestoreAtMs: null,
      ceilingSpikes: false
    };

    // External Event Handlers wired by GameCanvas / App
    this.handlers = {
      onScenarioStart: null,
      onSpawnObject: null,
      onDestroyJoint: null,
      onApplyForce: null,
      onMutatePart: null,
      onEmitParticles: null,
      onAttachConstraint: null,
      onPropBehavior: null,
      onTweenProp: null,
      onRagdollState: null,
      onArenaHazard: null,
      onDialogueUpdate: null,
      onWishCompleted: null
    };
  }

  startScenario(scenario, options = {}) {
    this.currentScenario = scenario;
    this.elapsedMs = 0;
    this.wallElapsedMs = 0;
    this.isPlaying = true;
    this.seed = scenario.seed !== undefined && scenario.seed !== null
      ? deriveSeed(scenario.seed)
      : deriveSeed(`${scenario.wishText || scenario.genie_taunt || 'genie'}_${Math.floor(Math.random() * 0xffffffff)}`);
    setRandomSeed(this.seed);

    if (this.handlers.onScenarioStart) {
      this.handlers.onScenarioStart(scenario);
    }

    // Reset camera & world modifiers
    this.cameraFX = {
      shake: 0,
      redGoreFlash: 0,
      slowMotion: false,
      slowMotionEndMs: null,
      zoomOnPlayer: false,
      zoomEndMs: null,
      crtGlitch: 0
    };

    this.worldModifiers = {
      gravityActive: false,
      gravity: { x: 0, y: 1.0 },
      gravityRestoreAtMs: null,
      deleteFloor: false,
      blackHole: null,
      blackHoleRestoreAtMs: null,
      ceilingSpikes: false
    };

    // Load timeline events sorted by time_ms
    const rawTimeline = scenario.choreography_timeline || [];
    this.timeline = [...rawTimeline].sort((a, b) => a.time_ms - b.time_ms);

    // Initial taunt dialogue (optional suppression avoids duplicate React updates when caller owns dialogue)
    if (!options?.suppressInitialDialogue) {
      const baseFreq = Number(scenario.voice_base_freq) || 130;
      const pitch = scenario.voice_pitch || 1.0;
      if (this.handlers.onDialogueUpdate) {
        this.handlers.onDialogueUpdate({
          speaker: 'The Genie',
          text: scenario.genie_taunt || 'Your wish is granted...',
          loopholeScore: scenario.loophole_score ?? 95,
          loopholeExplanation: scenario.loophole_explanation || '',
          voicePitch: pitch,
          voiceBaseFreq: baseFreq,
          survived: scenario.survived
        });
      }

      audioSynth.playVoiceBlip(baseFreq * pitch, 0);
    }
  }

  update(dt) {
    if (!this.isPlaying) return;

    // Apply slow motion if active, while tracking unscaled wall time for completion cap
    this.wallElapsedMs += dt * 1000;
    const effectiveDt = this.cameraFX.slowMotion ? dt * 0.35 : dt;
    this.elapsedMs += effectiveDt * 1000;

    // Decay camera effects
    if (this.cameraFX.shake > 0) {
      this.cameraFX.shake = Math.max(0, this.cameraFX.shake - dt * 25);
    }
    if (this.cameraFX.redGoreFlash > 0) {
      this.cameraFX.redGoreFlash = Math.max(0, this.cameraFX.redGoreFlash - dt * 2.0);
    }
    if (this.cameraFX.crtGlitch > 0) {
      this.cameraFX.crtGlitch = Math.max(0, this.cameraFX.crtGlitch - dt * 3.0);
    }

    // Execute scheduled events
    while (this.timeline.length > 0 && this.timeline[0].time_ms <= this.elapsedMs) {
      const event = this.timeline.shift();
      this.executeVerb(event);
    }

    // Expire deterministic Camera FX timers
    if (this.cameraFX.slowMotion && this.cameraFX.slowMotionEndMs !== null && this.elapsedMs >= this.cameraFX.slowMotionEndMs) {
      this.cameraFX.slowMotion = false;
      this.cameraFX.slowMotionEndMs = null;
    }
    if (this.cameraFX.zoomOnPlayer && this.cameraFX.zoomEndMs !== null && this.elapsedMs >= this.cameraFX.zoomEndMs) {
      this.cameraFX.zoomOnPlayer = false;
      this.cameraFX.zoomEndMs = null;
    }

    // Auto-restore temporary gravity inversion / anti-gravity overrides so models fall back down
    if (this.worldModifiers.gravityActive && this.worldModifiers.gravityRestoreAtMs !== null && this.elapsedMs >= this.worldModifiers.gravityRestoreAtMs) {
      this.worldModifiers.gravityActive = false;
      this.worldModifiers.gravity = { x: 0, y: 1.0 };
      this.worldModifiers.gravityRestoreAtMs = null;
    }
    if (this.worldModifiers.blackHole && this.worldModifiers.blackHoleRestoreAtMs !== null && this.elapsedMs >= this.worldModifiers.blackHoleRestoreAtMs) {
      this.worldModifiers.blackHole = null;
      this.worldModifiers.blackHoleRestoreAtMs = null;
    }

    // Completion check (uses unscaled wallElapsedMs once timeline finishes so slow-mo never drags the tail 3x)
    const maxTime = 4500;
    if (this.timeline.length === 0 && Math.max(this.elapsedMs, this.wallElapsedMs) > maxTime) {
      this.isPlaying = false;
      this.cameraFX.slowMotion = false;
      this.cameraFX.slowMotionEndMs = null;
      this.cameraFX.zoomOnPlayer = false;
      this.cameraFX.zoomEndMs = null;
      // Ensure negative gravity / singularity never stays stuck permanently after scenario completes
      this.worldModifiers.gravityActive = false;
      this.worldModifiers.gravity = { x: 0, y: 1.0 };
      this.worldModifiers.gravityRestoreAtMs = null;
      this.worldModifiers.blackHole = null;
      this.worldModifiers.blackHoleRestoreAtMs = null;
      if (this.handlers.onWishCompleted && this.currentScenario) {
        this.handlers.onWishCompleted(this.currentScenario);
      }
    }
  }

  executeVerb(event) {
    const { verb, params = {} } = event;

    switch (verb) {
      case 'SPAWN_OBJECT':
        if (this.handlers.onSpawnObject) {
          this.handlers.onSpawnObject(params, this.currentScenario?.custom_prop);
        }
        audioSynth.playThud(0.6);
        break;

      case 'DESTROY_JOINT':
        if (this.handlers.onDestroyJoint) {
          this.handlers.onDestroyJoint(params.joint || params.joint_name || 'neck', params.blood_burst ?? 120);
        }
        audioSynth.playBoneCrunch();
        audioSynth.playBloodSpray();
        break;

      case 'APPLY_FORCE':
        if (this.handlers.onApplyForce) {
          const rawFx = params.fx !== undefined ? params.fx : params.force_x;
          const rawFy = params.fy !== undefined ? params.fy : params.force_y;
          const fx = Number.isFinite(Number(rawFx)) ? Math.max(-3, Math.min(3, Number(rawFx))) : 0;
          const fy = Number.isFinite(Number(rawFy)) ? Math.max(-3, Math.min(3, Number(rawFy))) : 0;
          this.handlers.onApplyForce(params.target || 'all', fx, fy);
        }
        break;

      case 'MUTATE_PART':
        if (this.handlers.onMutatePart) {
          this.handlers.onMutatePart(params);
        }
        break;

      case 'EMIT_PARTICLES':
        if (this.handlers.onEmitParticles) {
          this.handlers.onEmitParticles(params);
        }
        if (params.type === 'FIRE') audioSynth.playLaser();
        else if (params.type === 'GOLD') audioSynth.playCoin();
        else if (params.type === 'BLOOD') audioSynth.playBloodSpray();
        break;

      case 'ATTACH_CONSTRAINT':
        if (this.handlers.onAttachConstraint) {
          this.handlers.onAttachConstraint(params);
        }
        break;

      case 'WORLD_MODIFIER':
        this.executeWorldModifier(params);
        break;

      case 'CAMERA_FX':
        this.executeCameraFX(params);
        break;

      case 'PROP_BEHAVIOR':
        // Lets spawned props act like autonomous entities instead of dead weights:
        // behaviors: 'CHARGE_PLAYER' | 'HOMING_SWARM' | 'ORBIT_PLAYER' | 'SHOOT_PROJECTILES' | 'GROW_CONTINUOUSLY' | 'BOUNCE_CHAOS'
        if (this.handlers.onPropBehavior) {
          this.handlers.onPropBehavior(params);
        }
        break;

      case 'TWEEN_PROP':
        // Keyframe animation for cinematic sequences (e.g., a claw descending, a portal opening, a vehicle driving across the floor)
        // params: { target: 'LAST_SPAWNED', to_x, to_y, to_angle, to_scale, duration_ms }
        if (this.handlers.onTweenProp) {
          this.handlers.onTweenProp(params);
        }
        break;

      case 'RAGDOLL_STATE':
        // Direct expressive state transitions on the player
        // state: 'BURN' | 'FREEZE' | 'STRETCH' | 'SQUASH' | 'PETRIFY_STONE' | 'LEVITATE' | 'MANIC_PANIC'
        if (this.handlers.onRagdollState) {
          this.handlers.onRagdollState(params);
        }
        break;

      case 'ARENA_HAZARD':
        // Dynamic environmental transformations beyond just dropping the floor
        // hazard: 'FLOOD_LAVA' | 'FLOOD_ACID' | 'FLOOD_WATER' | 'FLOOD_GOLD' | 'ACID_RAIN' | 'METEOR_SHOWER' | 'LASER_SWEEP' | 'ENCAGE_PLAYER'
        if (this.handlers.onArenaHazard) {
          this.handlers.onArenaHazard(params);
        }
        break;

      default:
        console.warn('Unknown atomic verb:', verb);
        break;
    }
  }

  executeWorldModifier(params = {}) {
    const modifier = String(params.modifier || params.type || '').toUpperCase();
    const cleanNum = (val, fallback, min = -Infinity, max = Infinity) => {
      if (val === null || val === undefined || val === '') return fallback;
      const n = Number(val);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
    };

    if (modifier === 'GRAVITY') {
      const gy = cleanNum(params.gravity_y, 1.0, -3.0, 3.0);
      const gx = cleanNum(params.gravity_x, 0, -2.0, 2.0);
      const duration = cleanNum(params.duration_ms, 2600, 100, 5000);
      this.worldModifiers.gravityActive = true;
      this.worldModifiers.gravity = { x: gx, y: gy };
      this.worldModifiers.gravityRestoreAtMs = this.elapsedMs + duration;
      audioSynth.playLaser();
    } else if (modifier === 'DELETE_FLOOR') {
      this.worldModifiers.deleteFloor = true;
      audioSynth.playExplosion();
    } else if (modifier === 'BLACK_HOLE') {
      const duration = cleanNum(params.duration_ms, 2800, 100, 5000);
      this.worldModifiers.blackHole = {
        x: cleanNum(params.x, 480, 40, 920),
        y: cleanNum(params.y, 250, 40, 500),
        strength: cleanNum(params.strength, 0.008, -0.05, 0.05)
      };
      this.worldModifiers.blackHoleRestoreAtMs = this.elapsedMs + duration;
      audioSynth.playExplosion();
    } else if (modifier === 'CEILING_SPIKES') {
      this.worldModifiers.ceilingSpikes = true;
    }
  }

  executeCameraFX(params = {}) {
    const effect = String(params.effect || '').toUpperCase();
    const rawIntensity = Number(params.intensity);
    const intensity = Number.isFinite(rawIntensity) ? Math.max(0, Math.min(60, rawIntensity)) : 16;
    const rawDuration = Number(params.duration_ms);
    const durationMs = Number.isFinite(rawDuration) ? Math.max(50, Math.min(4500, rawDuration)) : 800;

    if (effect === 'SCREEN_SHAKE') {
      this.cameraFX.shake = Math.max(this.cameraFX.shake, intensity);
    } else if (effect === 'RED_GORE_FLASH' || effect === 'RED_FLASH') {
      this.cameraFX.redGoreFlash = 0.8;
      audioSynth.playBloodSpray();
    } else if (effect === 'SLOW_MOTION') {
      this.cameraFX.slowMotion = true;
      this.cameraFX.slowMotionEndMs = this.elapsedMs + durationMs;
    } else if (effect === 'ZOOM_ON_PLAYER') {
      this.cameraFX.zoomOnPlayer = true;
      this.cameraFX.zoomEndMs = this.elapsedMs + durationMs;
    } else if (effect === 'CRT_GLITCH') {
      this.cameraFX.crtGlitch = 1.0;
    }
  }

  exportReplayJSON() {
    if (!this.currentScenario) return null;
    const seed = this.seed ?? this.currentScenario.seed ?? 1337;
    return JSON.stringify({
      version: 1,
      seed,
      scenario: {
        ...this.currentScenario,
        seed
      }
    }, null, 2);
  }

  importReplayJSON(rawJson) {
    const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    if (!parsed || !parsed.scenario || typeof parsed.scenario !== 'object') {
      throw new Error('Invalid GENIE replay payload');
    }
    const seed = parsed.seed ?? parsed.scenario.seed ?? 1337;
    const scenarioWithSeed = {
      ...parsed.scenario,
      seed
    };
    this.startScenario(scenarioWithSeed);
    return scenarioWithSeed;
  }

  reset() {
    this.timeline = [];
    this.elapsedMs = 0;
    this.wallElapsedMs = 0;
    this.isPlaying = false;
    this.currentScenario = null;
    this.seed = null;
    setRandomSeed(null);
    this.cameraFX = {
      shake: 0,
      redGoreFlash: 0,
      slowMotion: false,
      slowMotionEndMs: null,
      zoomOnPlayer: false,
      zoomEndMs: null,
      crtGlitch: 0
    };
    this.worldModifiers = {
      gravityActive: false,
      gravity: { x: 0, y: 1.0 },
      gravityRestoreAtMs: null,
      deleteFloor: false,
      blackHole: null,
      blackHoleRestoreAtMs: null,
      ceilingSpikes: false
    };
  }
}

export const choreographyRunner = new ChoreographyRunner();
