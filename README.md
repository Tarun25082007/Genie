# GENIE — The 2D Literal Monkey's Paw Sandbox

> *"Be careful what you wish for... the cosmos obeys your syntax, not your intent."*

A dark-comedy, hyper-literal 2D physics sandbox game built with **React 18**, **Matter.js**, **HTML5 Canvas**, **Tailwind CSS**, and the **Web Audio API**, driven by a pure runtime AI Director (dual-stage local Ollama, Hybrid Groq, Groq Cloud, or Gemini Cloud) paired with a dual-layer falling-sand cellular automata engine.

---

## Features

- **Dual-Layer Real-Time Simulation Engine:**
  - **`960x540` Matter.js Physics Layer:** Rigid-body dynamics, breakable ragdoll joints, temporary gravity/singularity overrides, velocity-clamped bounds, and runtime-synthesized 16x16 pixel props.
  - **`320x180` Falling-Sand Cellular Automata Grid (57,600 cells):** Simulates `BLOOD`, `FIRE`, `ACID`, `ASH`, `GOLD`, `SPARK`, `WATER`, `LAVA`, `OIL`, `ICE`, `SMOKE`, and `SAND` with OBB solid-mask coupling (`Uint8Array` / `Int16Array`) against live physics bodies.
- **6-Part Breakable & Expressive Ragdoll:**
  - Upright active posture controller with 5 breakable joints (`neck`, `leftShoulder`, `rightShoulder`, `leftHip`, `rightHip`), continuous arterial stump emitters, acid corrosion tracking, gold weight physics, sanity stages (`SANE`, `NERVOUS`, `PARANOID`, `INSANE`), overhead danger tracking, and 1-click resurrection/reset.
- **Pure Runtime LLM Generation (No Wish Cache / No Offline Fallback):**
  - Every wish is generated fresh at runtime by your configured LLM provider—there is no wish cache and no offline procedural topic synthesizer.
  - **Vague / Exploitable Wishes (`survived: false`):** Literally fulfills the exact wording via a monkey's-paw twist or triggers karmic 2D physics mayhem.
  - **Harmless Trolls & Airtight Clauses (`survived: true`):** Non-lethal monkey's-paw twists keep the vessel alive and advance toward multi-wish victory (`Wish N+1 / Max`).
- **Dual-Stage Ollama & Hybrid Cloud Pipeline:**
  - **Ollama Strong (`ollama_strong`):** Stage 1 (`HammerAI/gemma-4-e4b-heretic:latest`, `think: true`) crafts the literal twist & visual spec; Stage 2 (`HammerAI/gemma-4-e4b-heretic:latest`, `think: false` locally, or `llama-3.1-8b-instant` in Hybrid Groq mode) compiles the choreography timeline and 16x16 pixel-art prop.
  - **Ollama Weak (`ollama_weak`):** Runs both Stage 1 and Stage 2 on `HammerAI/gemma-4-e4b-heretic:latest` with `think: false` (or Hybrid Groq for Stage 2) for faster non-thinking local responses.
  - **Cloud Providers:** **Groq Cloud (`llama-3.3-70b-versatile`)** and **Google Gemini (`gemini-3.8-flash`)** via optional `.env` or Settings UI.
- **12 Atomic Choreography Verbs & Compositional Sub-Systems:**
  - `SPAWN_OBJECT`, `DESTROY_JOINT`, `APPLY_FORCE`, `MUTATE_PART`, `EMIT_PARTICLES`, `ATTACH_CONSTRAINT`, `WORLD_MODIFIER` (`GRAVITY`, `BLACK_HOLE`, `DELETE_FLOOR`, `CEILING_SPIKES`), `CAMERA_FX` (`SCREEN_SHAKE`, `RED_FLASH`, `RED_GORE_FLASH`, `SLOW_MOTION`, `ZOOM_ON_PLAYER`, `CRT_GLITCH`), `PROP_BEHAVIOR` (`CHARGE_PLAYER`, `HOMING_SWARM`, `ORBIT_PLAYER`, `SHOOT_PROJECTILES`, `GROW_CONTINUOUSLY`, `BOUNCE_CHAOS`), `TWEEN_PROP`, `RAGDOLL_STATE` (`BURN`, `FREEZE`, `STRETCH`, `SQUASH`, `PETRIFY_STONE`, `LEVITATE`, `MANIC_PANIC`), and `ARENA_HAZARD` (`FLOOD_LAVA`, `FLOOD_ACID`, `FLOOD_WATER`, `FLOOD_GOLD`, `ACID_RAIN`, `METEOR_SHOWER`, `LASER_SWEEP`, `ENCAGE_PLAYER`).
- **Chamber Gravity Presets & 6 Built-In Thematic Realms + Custom Realm Creator:**
  - Configure chamber gravity from **-1.0G to 2.5G** (`genie_gravity`), customize player attire/name and entity variants (`genie_customization_v1`), or create custom realms (`genie_custom_themes`).
- **100% Procedural Web Audio Synthesizer:**
  - Zero external audio assets — synthesizes entity-pitched typewriter voice blips, thuds, crashes, crunches, sprays, chimes, alarms, ambient music, and victory fanfare in real time.

---

## Architecture

```mermaid
flowchart LR
  W["User Wish"] --> D["Dual-Stage LLM Director"]
  D -->|"Stage 1: Twist & Visual Spec"| S1["Ollama Strong / Weak or Cloud"]
  S1 -->|"Stage 2: Timeline & 16x16 Prop"| S2["Local Weak / Hybrid Groq / Cloud"]
  S2 -->|"Sanitized 12-Verb Schema"| CR["ChoreographyRunner"]
  CR -->|"Rigid Bodies & Joints"| MJ["Matter.js (960x540)"]
  CR -->|"Particles & Fluids"| CA["CA Grid (320x180)"]
  MJ <-->|"OBB Solid-Mask & Buoyancy"| CA
```

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure AI Providers
Copy `.env.example` to `.env` if you want pre-configured cloud keys or custom Ollama endpoints:
```bash
cp .env.example .env
```
If using local models with [Ollama](https://ollama.com/):
```bash
ollama pull HammerAI/gemma-4-e4b-heretic:latest
ollama serve
```

### 3. Run Development Server, Tests, or Production Build
```bash
npm run dev      # Start Vite dev server
npm test         # Run Node unit & physics simulation test suite
npm run build    # Build optimized production bundle to dist/
npm run preview  # Serve production build locally
```

On Windows, double-clicking `PLAY_GENIE.bat` (or running `start-genie.bat` / `start-genie.ps1`) checks Node.js, installs missing packages, opens `http://localhost:3000`, and starts the dev server (`stop-genie.bat` cleanly stops it).

---

## Project Structure

```text
src/
  components/    React UI, dual-canvas renderer, ErrorBoundary, Settings/Theme/Dialogue modals
  data/          Theme sets, entity variants, and procedural relic metadata
  engine/        Matter.js ragdoll, falling-sand CA grid, choreography runner, compositional verbs, VFX, audio synth
  services/      Multi-provider dual-stage LLM director and schema sanitizer
  utils/         Seeded PRNG and SSR/test-safe localStorage wrapper
tests/           Node test suites covering sprites, LLM director, choreography, compositional verbs, components, and physics
```

---

## Security & Privacy

- API keys in `.env` are gitignored (`.gitignore`) and never exposed outside your browser session.
- Runtime settings and provider-scoped keys are persisted locally in browser `localStorage`:
  - **Providers & Models:** `genie_provider`, `genie_geminiApiKey`, `genie_groqApiKey`, `genie_endpoint`, `genie_ollamaStrongModel`, `genie_ollamaWeakModel`, `genie_ollamaStage2Mode`, `genie_model_migrated_v2`
  - **Chamber & Customization:** `genie_gravity`, `genie_theme_id`, `genie_custom_themes`, `genie_customization_v1`
  - **Audio & HUD:** `genie_masterVolume`, `genie_sfxVolume`, `genie_ambientVolume`, `genie_isMuted`, `genie_dialogue_pos`

---

## License
MIT License.
