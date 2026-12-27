import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let viteServer;

async function getVite() {
  if (!viteServer) {
    viteServer = await createServer({
      server: { middlewareMode: true, port: 0 },
      appType: 'custom',
      optimizeDeps: { noDiscovery: true }
    });
  }
  return viteServer;
}

test.after(async () => {
  if (viteServer) {
    await viteServer.close();
    viteServer = null;
  }
});

test('WishInputBar renders presets, wish counter, and execution banner cleanly via SSR', async () => {
  const vite = await getVite();
  const { default: WishInputBar } = await vite.ssrLoadModule('/src/components/WishInputBar.jsx');
  const { THEME_SETS } = await vite.ssrLoadModule('/src/data/themes.js');

  const idleHtml = renderToStaticMarkup(
    React.createElement(WishInputBar, {
      onMakeWish: () => {},
      onResetSandbox: () => {},
      isExecuting: false,
      theme: THEME_SETS.djinn_classic,
      wishNumber: 2,
      maxWishes: 3
    })
  );

  assert.match(idleHtml, /Herbal Tea \(Airtight\)/);
  assert.match(idleHtml, /2\/3/);
  assert.match(idleHtml, /GRANT/);
  assert.match(idleHtml, /maxLength="280"/);

  const executingHtml = renderToStaticMarkup(
    React.createElement(WishInputBar, {
      onMakeWish: () => {},
      onResetSandbox: () => {},
      isExecuting: true,
      theme: THEME_SETS.djinn_classic,
      wishNumber: 2,
      maxWishes: 3
    })
  );
  assert.match(executingHtml, /Executing Wish Choreography/);
});

test('SettingsModal renders providers, accessible dialog role, and zero blocking window.confirm calls', async () => {
  const vite = await getVite();
  const { default: SettingsModal } = await vite.ssrLoadModule('/src/components/SettingsModal.jsx');
  const { THEME_SETS } = await vite.ssrLoadModule('/src/data/themes.js');

  const html = renderToStaticMarkup(
    React.createElement(SettingsModal, {
      settings: {
        provider: 'ollama_strong',
        masterVolume: 0.7,
        sfxVolume: 0.8,
        ambientVolume: 0.35,
        isMuted: false,
        credentials: { endpoint: 'http://localhost:11434', ollamaStrongModel: 'HammerAI/gemma-4-e4b-heretic:latest' }
      },
      onUpdateSettings: () => {},
      onClose: () => {},
      theme: THEME_SETS.djinn_classic
    })
  );

  assert.match(html, /role="dialog"/);
  assert.match(html, /Ollama Strong/);
  assert.match(html, /Ollama Weak/);
  assert.match(html, /Thinking ON/);
  assert.match(html, /Thinking OFF/);
  assert.match(html, /Groq Cloud/);
  assert.match(html, /Gemini 3\.8/);
  assert.equal(/Offline Synth|Instant Replay Cache|Persistent Wish Cache/.test(html), false);
  assert.match(html, /Dual-Local \(HammerAI\/gemma-4-e4b-heretic:latest \+ HammerAI\/gemma-4-e4b-heretic:latest\)/);
  assert.match(html, /Hybrid \(HammerAI\/gemma-4-e4b-heretic:latest Local \+ Groq Instant Animator\)/);
  assert.match(html, /CHAMBER GRAVITY/);
  assert.match(html, /Moon \(0\.2G\)/);

  const hybridHtml = renderToStaticMarkup(
    React.createElement(SettingsModal, {
      settings: {
        provider: 'ollama_strong',
        masterVolume: 0.7,
        sfxVolume: 0.8,
        ambientVolume: 0.35,
        isMuted: false,
        credentials: {
          endpoint: 'http://localhost:11434',
          ollamaStrongModel: 'HammerAI/gemma-4-e4b-heretic:latest',
          ollamaWeakModel: 'HammerAI/gemma-4-e4b-heretic:latest',
          ollamaStage2Mode: 'hybrid_groq',
          groqApiKey: 'gsk_test123'
        }
      },
      onUpdateSettings: () => {},
      onClose: () => {},
      theme: THEME_SETS.djinn_classic
    })
  );
  assert.match(hybridHtml, /id="hybrid-groq-api-key"/);
  assert.match(hybridHtml, /Groq API Key \(Stage 2 Instant Animator\)/);

  const settingsSrc = await fs.readFile(path.resolve('src/components/SettingsModal.jsx'), 'utf8');
  assert.equal(/window\.(confirm|alert|prompt)/.test(settingsSrc), false);
});

test('ThemeCustomizerModal renders customizer controls and zero blocking window.confirm calls', async () => {
  const vite = await getVite();
  const { default: ThemeCustomizerModal } = await vite.ssrLoadModule('/src/components/ThemeCustomizerModal.jsx');
  const { DEFAULT_CUSTOMIZATION } = await vite.ssrLoadModule('/src/data/themes.js');

  const html = renderToStaticMarkup(
    React.createElement(ThemeCustomizerModal, {
      currentThemeId: 'shenron_dragon',
      onSelectTheme: () => {},
      customization: DEFAULT_CUSTOMIZATION,
      onUpdateCustomization: () => {},
      onClose: () => {}
    })
  );

  assert.match(html, /role="dialog"/);
  assert.match(html, /\+ NEW CUSTOM THEME/);
  assert.match(html, /SELECT ENTITY ARCHETYPE/);

  const customizerSrc = await fs.readFile(path.resolve('src/components/ThemeCustomizerModal.jsx'), 'utf8');
  assert.equal(/window\.(confirm|alert|prompt)/.test(customizerSrc), false);
});

test('DialogueBox renders speaker banner, airtightness score, and ruling toggle cleanly', async () => {
  const vite = await getVite();
  const { default: DialogueBox } = await vite.ssrLoadModule('/src/components/DialogueBox.jsx');
  const { THEME_SETS } = await vite.ssrLoadModule('/src/data/themes.js');

  const html = renderToStaticMarkup(
    React.createElement(DialogueBox, {
      dialogue: {
        speaker: 'The Genie',
        text: 'Your wish is granted!',
        loopholeScore: 15,
        loopholeExplanation: 'Kinetic impact.',
        survived: false
      },
      theme: THEME_SETS.djinn_classic,
      onDismiss: () => {},
      isExecuting: false
    })
  );

  assert.match(html, /The Genie/);
  assert.match(html, /AIRTIGHT: 15\/100/);
  assert.match(html, /RULING/);
  assert.match(html, /#ef4444/);
});

test('App SSR renders cleanly with all HUD landmarks and dedicated theme synth ids', async () => {
  const vite = await getVite();
  const { default: App } = await vite.ssrLoadModule('/src/App.jsx');
  const { AudioSynth } = await vite.ssrLoadModule('/src/engine/audioSynth.js');

  const appHtml = renderToStaticMarkup(React.createElement(App));
  assert.match(appHtml, /GENIE/);
  assert.match(appHtml, /aria-label="Enter your wish"/);
  assert.match(appHtml, /aria-label="Open theme sets and character customizer"/);

  const synth = new AudioSynth();
  synth.startAmbientMusic('cyberpunk_2099');
  assert.equal(synth.currentThemeId, 'cyberpunk_2099');
  synth.stopAmbientMusic();

  synth.startAmbientMusic('corporate_demon');
  assert.equal(synth.currentThemeId, 'corporate_demon');
  synth.stopAmbientMusic();
});

test('GameCanvas renders dual Matter and CA canvas layers via SSR without syntax or import issues', async () => {
  const vite = await getVite();
  const { default: GameCanvas } = await vite.ssrLoadModule('/src/components/GameCanvas.jsx');
  const { THEME_SETS, DEFAULT_CUSTOMIZATION } = await vite.ssrLoadModule('/src/data/themes.js');

  const canvasHtml = renderToStaticMarkup(
    React.createElement(GameCanvas, {
      theme: THEME_SETS.djinn_classic,
      settings: { gravity: 1.0 },
      customization: DEFAULT_CUSTOMIZATION,
      wishNumber: 1,
      onDialogueUpdate: () => {},
      onWishCompleted: () => {},
      resetTrigger: 0
    })
  );

  assert.match(canvasHtml, /width="960" height="540"/);
  assert.match(canvasHtml, /width="320" height="180"/);
});

test('ErrorBoundary renders recovery UI and imports engine reset handlers without SSR issues', async () => {
  const vite = await getVite();
  const { default: ErrorBoundary } = await vite.ssrLoadModule('/src/components/ErrorBoundary.jsx');

  const okHtml = renderToStaticMarkup(
    React.createElement(ErrorBoundary, null, React.createElement('span', null, 'healthy-child'))
  );
  assert.match(okHtml, /healthy-child/);

  const boundary = new ErrorBoundary({ children: null });
  const nextState = ErrorBoundary.getDerivedStateFromError(new Error('Boom!'));
  assert.equal(nextState.hasError, true);
  assert.equal(nextState.errorMessage, 'Boom!');
  boundary.state = nextState;
  const errHtml = renderToStaticMarkup(boundary.render());
  assert.match(errHtml, /Recover Sandbox/);
  assert.match(errHtml, /Boom!/);
});


test('SettingsModal renders isolated Groq and Gemini keys when switching providers', async () => {
  const vite = await getVite();
  const { default: SettingsModal } = await vite.ssrLoadModule('/src/components/SettingsModal.jsx');

  const geminiHtml = renderToStaticMarkup(
    React.createElement(SettingsModal, {
      settings: {
        provider: 'gemini',
        credentials: { apiKey: 'AIza_only_gemini', groqApiKey: 'gsk_only_groq', geminiApiKey: 'AIza_only_gemini' },
        masterVolume: 0.7,
        sfxVolume: 0.8,
        ambientVolume: 0.3,
        isMuted: false,
        gravity: 1.0
      },
      onUpdateSettings: () => {},
      onClose: () => {}
    })
  );
  assert.match(geminiHtml, /AIza_only_gemini/);
  assert.doesNotMatch(geminiHtml, /gsk_only_groq/);

  const groqHtml = renderToStaticMarkup(
    React.createElement(SettingsModal, {
      settings: {
        provider: 'groq',
        credentials: { apiKey: 'gsk_only_groq', groqApiKey: 'gsk_only_groq', geminiApiKey: 'AIza_only_gemini' },
        masterVolume: 0.7,
        sfxVolume: 0.8,
        ambientVolume: 0.3,
        isMuted: false,
        gravity: 1.0
      },
      onUpdateSettings: () => {},
      onClose: () => {}
    })
  );
  assert.match(groqHtml, /gsk_only_groq/);
  assert.doesNotMatch(groqHtml, /AIza_only_gemini/);
});
