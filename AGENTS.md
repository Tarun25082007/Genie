# AGENTS.md

Single source of truth for project conventions, architecture, and verification commands.

## Stack
- **UI:** React 18, Tailwind CSS 3, `lucide-react`, `canvas-confetti`
- **Simulation:** Matter.js (`960x540`), custom Falling-Sand Cellular Automata (`320x180`)
- **Audio & Fonts:** Procedural Web Audio API (`src/engine/audioSynth.js`), self-hosted `@fontsource/press-start-2p` & `@fontsource/vt323`
- **Build & Test:** Vite 6, Node built-in test runner (`node --test`), ESLint 9

## Commands
- `npm run dev` — start Vite dev server at `http://127.0.0.1:3000`
- `npm run lint` — run ESLint across `src/` and `tests/`
- `npm test` — run unit, physics, sprite, audio, director, and SSR tests
- `npm run test:coverage` — run tests with Node experimental coverage report
- `npm run build` — build production bundle into `dist/` (with build-time CSP injected by `vite.config.js`)
- `npm run preview` — serve `dist/` locally

## Architecture
- `src/App.jsx` — 3-row shell, wish loop orchestration, onboarding banner, `aria-live` announcements
- `src/components/` — `GameCanvas.jsx`, `DialogueBox.jsx`, `WishInputBar.jsx`, `SettingsModal.jsx`, `CertificateModal.jsx`, `ErrorBoundary.jsx`
- `src/data/themes.js` — classic Djinn realm (`djinn_classic`), default customization, procedural brass `MAGIC_LAMP`
- `src/engine/` — `ragdoll.js` + `ragdollRenderer.js`, `chamberRenderer.js` (cached offscreen backdrop), `cellularAutomata.js`, `choreographyRunner.js`, `compositionalVerbs.js`, `parametricSpriteEngine.js`, `proceduralProps.js`, `vfxSystem.js`, `audioSynth.js`
- `src/services/llmDirector.js` — public facade orchestrating `src/services/llm/{constants,httpUtils,prompts,sanitizer,providers}.js`
- `src/hooks/useFocusTrap.js` — modal focus trapping and focus restoration
- `src/utils/` — `prng.js`, `safeStorage.js`, `settingsStorage.js`

## Constraints & Guardrails
- **No presets / wish cache / procedural topic fallback:** Wishes are generated fresh at runtime via configured LLM providers.
- **Classic Djinn realm only:** Do not re-add extra themes, custom theme CRUD, or replay export/import unless explicitly requested.
- **Secrets:** Never place cloud API keys in `VITE_*` env vars. Cloud keys live in `sessionStorage` by default and only persist to `localStorage` when opted in.
- **Ollama URL validation:** Keep Ollama endpoints restricted to `http(s)://localhost` or `http(s)://127.0.0.1` to match production CSP.
- **Accessibility & motion:** Keep modal focus traps, `aria-live` status announcements, and `prefers-reduced-motion` support intact.
- **Git hygiene:** Keep `HANDOFF.md` and `*.pdf` untracked via `.gitignore`.
