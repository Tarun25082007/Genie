# GENIE — The 2D Literal Monkey's Paw Sandbox

> *"Be careful what you wish for... the cosmos obeys your syntax, not your intent."*

A dark-comedy, hyper-literal 2D physics sandbox game built with **React 18**, **Matter.js**, **HTML5 Canvas**, **Tailwind CSS**, and the **Web Audio API**, driven by a pure runtime AI Director (dual-stage local Ollama, Hybrid Groq, Groq Cloud, or Gemini Cloud) paired with a dual-layer falling-sand cellular automata engine.

---

## Features

- **Dual-Layer Real-Time Simulation Engine:**
  - **Full-Viewport `960x540` Matter.js Physics Layer:** Aspect-preserving `16:9` canvas that expands to fill the screen with dynamic `ResizeObserver` pointer scaling, rigid-body dynamics, breakable ragdoll joints, temporary gravity/singularity overrides, velocity-clamped bounds, and runtime-synthesized 16x16 pixel props.
  - **`320x180` Falling-Sand Cellular Automata Grid (57,600 cells):** Simulates `BLOOD`, `FIRE`, `ACID`, `ASH`, `GOLD`, `SPARK`, `WATER`, `LAVA`, `OIL`, `ICE`, `SMOKE`, and `SAND` with OBB solid-mask coupling (`Uint8Array` / `Int16Array`) against live physics bodies.
- **6-Part Breakable & Expressive Ragdoll:**
  - Upright active posture controller with 5 breakable joints (`neck`, `leftShoulder`, `rightShoulder`, `leftHip`, `rightHip`), continuous arterial stump emitters, acid corrosion tracking, gold weight physics, sanity stages (`SANE`, `NERVOUS`, `PARANOID`, `INSANE`), overhead danger tracking, and 1-click resurrection/reset.
- **Pure Runtime LLM Generation & Freeform Wish Bar (No Presets / No Wish Cache):**
  - Every wish is typed freeform and generated fresh at runtime by your configured LLM provider—there are no premade wish presets, no wish cache, and no offline procedural topic synthesizer.
  - Shows live generation stage, elapsed seconds, and a **Cancel** button during LLM requests so you are never stuck waiting.
  - **Vague / Exploitable Wishes (`survived: false`):** Literally fulfills the exact wording via a monkey's-paw twist or triggers karmic 2D physics mayhem.
  - **Harmless Trolls & Airtight Clauses (`survived: true`):** Non-lethal monkey's-paw twists keep the vessel alive and advance toward multi-wish victory (`Wish N+1 / Max`).
- **2-Row LLM Director Router (Thinking Model + Executing Model):**
  - **Row 1 — Thinking Model (Stage 1: Wish Twist & Loophole Logic):** Choose `Ollama Strong` (`think: true`), `Ollama Weak` (`think: false`), `Groq Cloud`, or `Gemini 3.8`.
  - **Row 2 — Executing Model (Stage 2: Sprite & Animation Compiler):** Choose `Ollama Weak` (local, `think: false`), `Groq Cloud`, or `Gemini 3.8`.
  - Mix and match freely (e.g., `Ollama Strong → Groq Cloud`, `Groq Cloud → Ollama Weak`, `Ollama Strong → Gemini 3.8`), or pick the same cloud provider on both rows for a fast single-stage call.
  - Includes Ollama `keep_alive: '30m'` with tighter timeouts (35s thinking pass auto-fallback to `think: false`, 45s fast passes) and Groq `gpt-oss` resilience (`reasoning_effort: 'low'`, `max_tokens: 4096`, and automatic retry without `response_format` on `json_validate_failed`).
- **12 Atomic Choreography Verbs & Compositional Sub-Systems:**
  - `SPAWN_OBJECT`, `DESTROY_JOINT`, `APPLY_FORCE`, `MUTATE_PART`, `EMIT_PARTICLES`, `ATTACH_CONSTRAINT`, `WORLD_MODIFIER` (`GRAVITY`, `BLACK_HOLE`, `DELETE_FLOOR`, `CEILING_SPIKES`), `CAMERA_FX` (`SCREEN_SHAKE`, `RED_FLASH`, `RED_GORE_FLASH`, `SLOW_MOTION`, `ZOOM_ON_PLAYER`, `CRT_GLITCH`), `PROP_BEHAVIOR` (`CHARGE_PLAYER`, `HOMING_SWARM`, `ORBIT_PLAYER`, `SHOOT_PROJECTILES`, `GROW_CONTINUOUSLY`, `BOUNCE_CHAOS`), `TWEEN_PROP`, `RAGDOLL_STATE` (`BURN`, `FREEZE`, `STRETCH`, `SQUASH`, `PETRIFY_STONE`, `LEVITATE`, `MANIC_PANIC`), and `ARENA_HAZARD` (`FLOOD_LAVA`, `FLOOD_ACID`, `FLOOD_WATER`, `FLOOD_GOLD`, `ACID_RAIN`, `METEOR_SHOWER`, `LASER_SWEEP`, `ENCAGE_PLAYER`).
- **100% Procedural Web Audio Synthesizer:**
  - Zero external audio assets — synthesizes entity-pitched typewriter voice blips, thuds, crashes, crunches, sprays, chimes, alarms, ambient music, and victory fanfare in real time.

---

## Architecture

```mermaid
flowchart LR
  W["User Wish"] --> D["2-Row LLM Director"]
  D -->|"Row 1: Twist & Visual Spec"| S1["Thinking Model (Ollama / Groq / Gemini)"]
  S1 -->|"Row 2: Timeline & 16x16 Prop"| S2["Executing Model (Ollama / Groq / Gemini)"]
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
Copy `.env.example` to `.env` if you want to customize local Ollama defaults:
```bash
cp .env.example .env
```
`.env` only reads local Ollama settings (`VITE_OLLAMA_ENDPOINT`, `VITE_OLLAMA_STRONG_MODEL`, `VITE_OLLAMA_WEAK_MODEL`). Do **not** place Groq or Gemini cloud API keys in `.env`—enter them inside the in-game Settings modal instead.

Local Ollama endpoints are restricted to loopback addresses (`http://localhost` or `http://127.0.0.1`) to match the production CSP `connect-src` policy.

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

- `.env` is gitignored (`.gitignore`) and should only contain local Ollama defaults—never put cloud API keys in `VITE_*` variables because Vite embeds them into client JS bundles (`dist/`).
- Ollama endpoint validation restricts URLs to loopback hosts (`localhost` and `127.0.0.1`), matching the build-only Content Security Policy injected by `vite.config.js`.
- Cloud API keys entered in Settings are stored in `sessionStorage` (tab-only) by default, and persisted to `localStorage` only when you opt in to **Remember my API keys on this device**.
- Runtime settings are stored locally in browser storage:
  - **Providers & Models:** `genie_provider`, `genie_stage2Provider`, `genie_geminiApiKey`, `genie_groqApiKey`, `genie_rememberApiKeys`, `genie_endpoint`, `genie_ollamaStrongModel`, `genie_ollamaWeakModel`, `genie_ollamaStage2Mode`, `genie_model_migrated_v2`
  - **Customization:** `genie_theme_id`, `genie_custom_themes`, `genie_customization_v1`
  - **Audio & HUD:** `genie_masterVolume`, `genie_sfxVolume`, `genie_ambientVolume`, `genie_isMuted`, `genie_dialogue_pos`

---

## License
MIT License.
