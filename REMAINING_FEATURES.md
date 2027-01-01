# Remaining Features & Fixes Roadmap

Living checklist of everything parked during the full review and planned for upcoming sessions.

---

## 1. Test Coverage & Suite Maintenance

- Add unit coverage for `ragdollRenderer.js` (`0.85%`), `parametricSpriteEngine.js` (`28.50%`), `vfxSystem.js` (`39.59%`), `audioSynth.js` (`55.97%`), and `fetchProviderModels` / `testProviderConnection` in `providers.js` (`75.31%`).
- Replace source-regex assertions in [tests/components.test.js](tests/components.test.js) with behavioral tests for cancel/dismiss flows.
- Consider splitting the 1,800+ line [tests/llmDirector.test.js](tests/llmDirector.test.js) into smaller suites with shared fetch-mock helpers.

---

## 2. Key Purse / Stash & Single-Key Flow

Goal: Replace always-visible dual Groq/Gemini key forms with a **single clean key interface** backed by a **Key Purse / Stash** where users can store, label, switch, and wipe keys safely.

- **Security model (pick one):**
  - **Passphrase-locked Purse (recommended):** Encrypt the Purse at rest in `localStorage` via Web Crypto (`PBKDF2` + `AES-GCM`). Unreadable in DevTools/disk backups without the passphrase. Decrypted keys stay in JS memory (or tab-only `sessionStorage`) while unlocked, and **Lock** clears them immediately. *(Honest limit: pure client-side apps cannot shield unlocked in-memory keys from XSS or malicious browser extensions.)*
  - **Simple masked Purse (no passphrase):** Instant switching with `••••abcd` masking, `sessionStorage` by default and opt-in `localStorage` persistence. Visually hidden only, not encrypted at rest.
- **UX design:**
  - Single active key input / selector in Settings instead of two separate key panels.
  - Auto-detect provider prefix (`gsk_` → Groq, `AIza` → Gemini) when adding a key.
  - Purse entries store `{ id, label, provider, maskedSuffix, createdAt }` (+ ciphertext if encrypted).
  - Actions: **Add**, **Use / Switch**, **Rename**, **Delete**, **Lock Purse**, **Wipe Purse**.
  - Mixed-cloud handling (Row 1 = Groq, Row 2 = Gemini): each provider still requires its own API key at runtime, so the Purse auto-binds one active Groq entry and one active Gemini entry without showing cluttered duplicate forms.
  - Never re-display raw keys after saving.

---

## 3. Full UI & Frontend Overhaul

- **Header / HUD:** Streamline badges, active provider/pipeline indicator, compact mobile spacing, and consistent button labeling.
- **Onboarding & Error UX:**
  - Surface a clear badge/toast when Ollama hybrid falls back to local Stage 2 (`fallback_reason`).
  - Actionable inline error cards for common failure modes (`401` invalid key, `429` rate limit, Ollama offline, model not pulled).
- **Wish Input Bar:**
  - Better mobile sizing, submit shortcuts, and clearer Stage 1 → Stage 2 live progress readout + elapsed timer.
  - Show a concise indicator when Wish 3 (Final Wish) is active.
- **DialogueBox & Pact Log:**
  - Responsive layout & max-height clamping across desktop, laptop (`1280×720`), and narrow mobile screens.
  - Keyboard-accessible typing skip, cleaner Pact Log timeline formatting, and smooth open/close transitions respecting `prefers-reduced-motion`.
- **CertificateModal:**
  - Clean scroll behavior on short screens, clear source/pipeline/fallback badge (including custom Groq/Gemini model IDs), and consistent focus restoration.
- **SettingsModal:**
  - Integrate Key Purse + 2-row LLM router cleanly, clearer pipeline preview, model discovery dropdown UX (loading/empty/error states), and live audio preview when adjusting sliders.
- **Viewport & Canvas Interaction:**
  - Audit pointer/touch dragging on mobile/tablet (`touch-action` handling, accidental scroll prevention, aspect ratio fit with keyboard open).
  - Optional crisp FPS / debug HUD toggle for testing physics & CA performance.

---

## 4. Generation & AI Director Improvements

- **Pure fresh runtime generation:** Keep zero presets, zero wish cache, and zero procedural topic fallbacks.
- **Model discovery & validation:**
  - Validate user-entered custom `groqModel` / `geminiModel` IDs against the loaded model list when testing connections.
  - Surface per-stage latency and exact model used (Stage 1 vs Stage 2, plus fallback reason if any) cleanly in the Certificate details.
- **Resilience & latency:**
  - Keep strict AbortController + total deadline budgets across all providers (including Ollama cancel cleanup and Stage 1 → Stage 2 handoff).
  - Consider optional streaming/progress hints so long local Ollama generations feel responsive.
- **Prompt quality & creativity:**
  - Tune Stage 1/2 prompts to avoid repetitive phrasing/positions across Wish 1–3, leveraging `wishHistory` callbacks naturally.
  - Improve JSON reliability for smaller local models (clearer schema examples without hardcoding wish tropes).
- **Safety & validation:**
  - Validate `tint` colors in `MUTATE_PART` against `HEX_COLOR_RE`.
  - Keep strict non-lethal enforcement when `survived: true` and strict bounds/budget caps across all verbs.

---

## 5. Themes & Realm Customization

> *Constraint note from [AGENTS.md](AGENTS.md): The repo currently restricts itself to the Classic Djinn realm (`djinn_classic`). Re-adding extra themes or custom theme CRUD should be treated as an explicit expansion.*

- **Built-in realm themes (optional):** e.g., Classic Djinn, Cyber Demon / Glitch OS, Cosmic Courtroom, Eldritch Librarian, Haunted Arcade — each with unique chamber palette, torch/ambient VFX, persona prompt, voice base pitch, and ambient scale.
- **Custom Theme Creator (optional):** Name, persona prompt, chamber colors, voice pitch, and safe validation (color hex checks, max lengths, local storage persistence).
- **Relic / Genie visual customization:** Allow toggling relic style, primary/secondary/eye colors, and player appearance (skin/shirt/pants/hat) inside a clean Customize tab.
- **Visual polish:** Theme-reactive UI accents across HUD, DialogueBox, WishInputBar, and modals with guaranteed contrast ratios (WCAG AA).

---

## 6. Final Topic — Pure Runtime / Remove Inbuilt Props, Hardcoded Stuff & Physics Review

Parked by request to handle together as the final deep-dive topic:

### Hardcoded / Inbuilt Props & Templates to Audit / Remove
- [src/engine/parametricSpriteEngine.js](src/engine/parametricSpriteEngine.js): 24 built-in vector archetypes (`gold_bar`, `anvil`, `sword`, `dragon`, `deer`, etc.) and regex keyword matching (`inferVisualSpecFromName`).
- [src/engine/proceduralProps.js](src/engine/proceduralProps.js): built-in `TETRIS_*` shapes, `GOLD_BAR` / `METEOR` draw routines, and regex keyword inference (`inferSpriteDeformation`).
- [src/engine/compositionalVerbs.js](src/engine/compositionalVerbs.js): built-in hazard templates (`FLOOD_GOLD`, `METEOR_SHOWER`, `ENCAGE_PLAYER`, `LASER_SWEEP`).
- [src/components/GameCanvas.jsx](src/components/GameCanvas.jsx): dead legacy `buoyant` / `flutter` / `charge` prop flags.
- **PRNG design review** ([src/utils/prng.js](src/utils/prng.js)): decide whether to keep seeded Mulberry32 (for reproducible replays/tests) vs. pure unseeded `Math.random()` / `crypto.getRandomValues`.

### Parked Physics & CA Review Issues
- **`updateLava` solidification bug** ([src/engine/cellularAutomata.js](src/engine/cellularAutomata.js)): newly cooled `WALL` cell keeps falling/spreading like liquid and mutating multiple neighbors in one tick (missing `reacted` / `return`).
- **Hardcoded CA dimensions** ([src/engine/cellularAutomata.js](src/engine/cellularAutomata.js)): replace hardcoded `319`/`179`/`320` with `this.width`/`this.height`.
- **Hit-stop & fracture spam from small bodies** ([src/engine/compositionalVerbs.js](src/engine/compositionalVerbs.js), [src/components/GameCanvas.jsx](src/components/GameCanvas.jsx)): projectiles and `FLOOD_GOLD` bars trigger full-game `triggerHitStop(2)` and stone fractures on floor impact.
- **`FLOOD_*` CA saturation** ([src/engine/compositionalVerbs.js](src/engine/compositionalVerbs.js)): `38–44` cells/tick (`~2,400–2,640/sec`) can fill ~20% of the grid in one hazard and tank FPS when stacked.
- **`ATTACH_CONSTRAINT` cage bar target** ([src/components/GameCanvas.jsx](src/components/GameCanvas.jsx)): `LAST_SPAWNED_PROP` should skip static `isCage` bars.
- **Lethal collision damage curve** ([src/components/GameCanvas.jsx](src/components/GameCanvas.jsx)): slow grazing contacts (`relVel > 3.0`) on lethal runs immediately deal `26–80+` damage and can `squash()` before the climax.
- **Lava continuous damage** ([src/components/GameCanvas.jsx](src/components/GameCanvas.jsx)): standing in lava only triggers `burn()` + `takeDamage(2)` once total because `state === 'BURNING'` blocks further ticks.
- **Death state & audio stacking** ([src/engine/ragdoll.js](src/engine/ragdoll.js)): fatal `takeDamage` forces `state = 'SQUASHED'` even for fire/laser deaths and double-plays gore crunch/blood spray; `explodePart('torso')` stacks 5× crunch/spray/`CRUNCH!` VFX in one frame.
- **`mutatePart` tint validation** ([src/engine/ragdoll.js](src/engine/ragdoll.js)): validate `tint` against `HEX_COLOR_RE` to prevent Canvas 2D `fillStyle` bleed.
- **Sub-pixel seams on non-integer sprite scales** ([src/engine/proceduralProps.js](src/engine/proceduralProps.js)): render matrices at integer `16×16` pixels and scale via `drawImage` (`imageSmoothingEnabled = false`) instead of fractional `fillRect`.
- **Reduced-motion genie animation** ([src/components/GameCanvas.jsx](src/components/GameCanvas.jsx)): gate `genie.smokeParticles` emission and vertical bobbing when `prefers-reduced-motion` is enabled.

---

## 7. Additional Features to Consider

- **Shareable Run Card / Snapshot Export:** Capture a PNG canvas snapshot + formatted verdict card (wish, score, twist, outcome badge) after a wish or 3-wish run.
- **Local Leaderboard / Stats:** Track runs played, survived count, True Endings unlocked, best airtightness score, and streak history locally (no backend required).
- **Audio & Feedback Enhancements:** Per-category SFX toggles, distinct UI hover/error sounds, subtle pitch variation, and better audio ducking during dialogue blips.
- **Replay / Slow-Mo Playback:** Optional deterministic replay of the current run (if keeping seeded PRNG) with pause/step/slow-mo controls.
- **CI & QA Automation:** Add Playwright E2E smoke tests (`e2e/smoke.spec.js`) as an optional/scheduled CI job covering desktop and mobile viewports.
- **Settings Export / Reset Defaults:** One-click reset for audio/HUD/model settings (separate from wiping saved API keys).
