# GENIE — The 2D Literal Monkey's Paw Sandbox

> *"Be careful what you wish for... the cosmos obeys your syntax, not your intent."*

A dark-comedy, hyper-literal 2D physics sandbox game built with **React 18**, **Matter.js**, **HTML5 Canvas**, **Tailwind CSS**, and the **Web Audio API**, driven by a pure runtime AI Director (dual-stage local Ollama, Hybrid Groq, Groq Cloud, or Gemini Cloud) paired with a dual-layer falling-sand cellular automata engine.

---

## Features

- **Dual-Layer Real-Time Simulation Engine:**
  - **Full-Viewport `960x540` Matter.js Physics Layer:** Aspect-preserving `16:9` canvas with dynamic `ResizeObserver` pointer scaling, cached offscreen static chamber backdrop (brickwork, stone archways, radial lamp halo), rigid-body dynamics, breakable ragdoll joints, temporary gravity/singularity overrides, velocity-clamped bounds, and runtime-synthesized 16×16 pixel props.
  - **`320x180` Falling-Sand Cellular Automata Grid (57,600 cells):** Simulates `BLOOD`, `FIRE`, `ACID`, `ASH`, `GOLD`, `SPARK`, `WATER`, `LAVA`, `OIL`, `ICE`, `SMOKE`, and `SAND` with OBB solid-mask coupling (`Uint8Array` / `Int16Array`) against live physics bodies.
- **6-Part Breakable & Expressive Ragdoll:**
  - Upright active posture controller with 5 breakable joints (`neck`, `leftShoulder`, `rightShoulder`, `leftHip`, `rightHip`), continuous arterial stump emitters, acid corrosion tracking, gold weight physics, sanity stages (`SANE`, `NERVOUS`, `PARANOID`, `INSANE`), overhead danger tracking, and 1-click resurrection/reset.
- **Pure Runtime LLM Generation & Freeform Wish Bar (No Presets / No Wish Cache):**
  - Every wish is typed freeform and generated fresh at runtime by your configured LLM provider.
  - Tracks per-run wish history (injected into Stage 1 / single-stage prompts on Wish 2+ for callbacks and variety) and exposes a collapsible **`LOG (N)` Pact Log** drawer inside `DialogueBox`.
  - Shows live generation stage, elapsed seconds, `aria-live` screen-reader updates, and a **Cancel** button during LLM requests.
  - Includes a compact first-run onboarding banner whenever an active cloud provider is missing its API key.
- **2-Row LLM Director Router + Editable Cloud Model IDs:**
  - **Row 1 — Thinking Model (Stage 1: Wish Twist & Loophole Logic):** Choose `Local Model` (`think: false`), `Groq Cloud` (default), or `Gemini 3.8`.
  - **Row 2 — Executing Model (Stage 2: Sprite & Animation Compiler):** Choose `Local Model` (`think: false`), `Groq Cloud` (default), or `Gemini 3.8`.
  - Override Groq or Gemini model IDs directly in Settings and click **Load Models** to discover live model IDs from your API key.
  - Resilient timeouts, full response-body abort guards, Groq `gpt-oss` / `json_validate_failed` / `model_decommissioned` handling, and Gemini `404`/`429`/`5xx` candidate fallbacks.
- **12 Atomic Choreography Verbs & Compositional Sub-Systems:**
  - `SPAWN_OBJECT`, `DESTROY_JOINT`, `APPLY_FORCE`, `MUTATE_PART`, `EMIT_PARTICLES`, `ATTACH_CONSTRAINT`, `WORLD_MODIFIER`, `CAMERA_FX`, `PROP_BEHAVIOR`, `TWEEN_PROP`, `RAGDOLL_STATE`, and `ARENA_HAZARD`.
- **100% Procedural Web Audio & Self-Hosted Retro Fonts:**
  - Zero external audio or font CDNs — synthesizes entity-pitched voice blips, thuds, crashes, crunches, sprays, chimes, alarms, ambient Djinn music, and outcome cues via Web Audio API, and bundles `Press Start 2P` + `VT323` locally via `@fontsource` so offline Ollama sessions render identically with strict CSP.
- **Accessibility & Reduced Motion:**
  - Focus trapping and focus restoration on `SettingsModal` and `CertificateModal`, `aria-live` status announcements, and `prefers-reduced-motion` support that dials back screen shake, red flashes, CRT glitch slices, confetti, and CSS animations.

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
`.env` only reads local Ollama settings (`VITE_OLLAMA_ENDPOINT`, `VITE_OLLAMA_WEAK_MODEL`). Do **not** place Groq or Gemini cloud API keys in `.env`—enter them inside the in-game Settings modal instead.

If using local models with [Ollama](https://ollama.com/):
```bash
ollama pull HammerAI/gemma-4-e4b-heretic:latest
ollama serve
```

### 3. Run Development Server, Lint, Tests, or Production Build
```bash
npm run dev            # Start Vite dev server
npm run lint           # Run ESLint across src/ and tests/
npm test               # Run Node unit, audio, director, SSR & physics tests
npm run test:coverage  # Run tests with Node coverage report
npm run build          # Build optimized production bundle to dist/
npm run preview        # Serve production build locally
```

- **Windows:** Double-click `PLAY_GENIE.bat` (or run `start-genie.bat` / `start-genie.ps1`); use `stop-genie.bat` to stop Vite on port 3000.
- **macOS / Linux:** Run `./start-genie.sh`.
- **Optional E2E smoke test:** Install Playwright and run `npx playwright test` (uses `playwright.config.js` and `e2e/smoke.spec.js`).

---

## Project Structure

```text
src/
  components/    React UI, dual-canvas renderer, ErrorBoundary, Settings/Certificate/Dialogue modals
  data/          Classic Djinn theme, defaults, and procedural brass magic lamp relic
  engine/        Matter.js ragdoll + renderer, cached chamber/genie renderer, CA grid, choreography runner, compositional verbs, VFX, audio synth
  hooks/         useFocusTrap accessibility hook
  services/      llmDirector.js facade + modular llm/{constants,httpUtils,prompts,sanitizer,providers}.js
  utils/         Seeded PRNG, safeStorage wrapper, and initial settings loader
tests/           Node test suites covering audio, sprites, director, choreography, verbs, components, and physics
e2e/             Optional Playwright smoke test spec
.github/         GitHub Actions CI workflow (lint, test, build)
AGENTS.md        Single source of truth for agent/repo conventions
```

---

## Security & Privacy

- `.env` is gitignored and only contains local Ollama defaults—never put cloud API keys in `VITE_*` variables because Vite embeds them into client JS bundles (`dist/`).
- Ollama endpoint validation restricts URLs to loopback hosts (`localhost` and `127.0.0.1`), matching the build-only Content Security Policy injected by `vite.config.js` (`style-src 'self' 'unsafe-inline'; font-src 'self' data:;`).
- Cloud API keys entered in Settings are stored in `sessionStorage` (tab-only) by default, and persisted to `localStorage` only when you opt in to **Remember my API keys on this device**.
- Runtime settings are stored locally in browser storage:
  - **Providers & Models:** `genie_provider`, `genie_stage2Provider`, `genie_geminiApiKey`, `genie_groqApiKey`, `genie_groqModel`, `genie_geminiModel`, `genie_rememberApiKeys`, `genie_endpoint`, `genie_ollamaWeakModel`, `genie_ollamaStage2Mode`, `genie_model_migrated_v2`
  - **Audio & HUD:** `genie_masterVolume`, `genie_sfxVolume`, `genie_ambientVolume`, `genie_isMuted`, `genie_dialogue_pos`

---

## License
MIT License.
