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

test('WishInputBar renders wish counter, input, and execution banner without premade presets via SSR', async () => {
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

  assert.equal(/Herbal Tea \(Airtight\)|Million Bucks/.test(idleHtml), false);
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
  assert.match(executingHtml, /Granting your wish/);
});

test('SettingsModal renders providers, accessible dialog role, and zero blocking window.confirm calls', async () => {
  const vite = await getVite();
  const { default: SettingsModal } = await vite.ssrLoadModule('/src/components/SettingsModal.jsx');
  const { THEME_SETS } = await vite.ssrLoadModule('/src/data/themes.js');

  const html = renderToStaticMarkup(
    React.createElement(SettingsModal, {
      settings: {
        provider: 'ollama_weak',
        masterVolume: 0.7,
        sfxVolume: 0.8,
        ambientVolume: 0.35,
        isMuted: false,
        credentials: { endpoint: 'http://localhost:11434', ollamaWeakModel: 'HammerAI/gemma-4-e4b-heretic:latest' }
      },
      onUpdateSettings: () => {},
      onClose: () => {},
      theme: THEME_SETS.djinn_classic
    })
  );

  assert.match(html, /role="dialog"/);
  assert.match(html, /THINKING MODEL/);
  assert.match(html, /EXECUTING MODEL/);
  assert.match(html, /aria-label="Row 1: Thinking Model"/);
  assert.match(html, /aria-label="Row 2: Executing Model"/);
  assert.equal(/Ollama Strong|Ollama Weak|Thinking ON/.test(html), false);
  assert.match(html, /Local Model/);
  assert.match(html, /Thinking OFF/);
  assert.match(html, /Groq Cloud/);
  assert.match(html, /Gemini 3\.8/);
  assert.equal(/Offline Synth|Instant Replay Cache|Persistent Wish Cache/.test(html), false);
  assert.equal(/CHAMBER GRAVITY|Moon \(0\.2G\)/.test(html), false);

  const hybridHtml = renderToStaticMarkup(
    React.createElement(SettingsModal, {
      settings: {
        provider: 'ollama_weak',
        masterVolume: 0.7,
        sfxVolume: 0.8,
        ambientVolume: 0.35,
        isMuted: false,
        credentials: {
          endpoint: 'http://localhost:11434',
          ollamaWeakModel: 'HammerAI/gemma-4-e4b-heretic:latest',
          ollamaStage2Mode: 'hybrid_groq',
          stage2Provider: 'groq',
          groqApiKey: 'gsk_test123'
        }
      },
      onUpdateSettings: () => {},
      onClose: () => {},
      theme: THEME_SETS.djinn_classic
    })
  );
  assert.match(hybridHtml, /id="hybrid-groq-api-key"/);
  assert.match(hybridHtml, /Groq API Key \(Row 2 Executing\)/);
  assert.match(hybridHtml, /Remember my API keys on this device/);
  assert.match(hybridHtml, /Clear Saved Keys/);

  const settingsSrc = await fs.readFile(path.resolve('src/components/SettingsModal.jsx'), 'utf8');
  assert.equal(/window\.(confirm|alert|prompt)/.test(settingsSrc), false);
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
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /#ef4444/);
});

test('App SSR renders cleanly with HUD landmarks, onboarding banner, and aria-live region', async () => {
  const vite = await getVite();
  const { default: App } = await vite.ssrLoadModule('/src/App.jsx');

  const appHtml = renderToStaticMarkup(React.createElement(App));
  assert.match(appHtml, /GENIE/);
  assert.match(appHtml, /aria-label="Enter your wish"/);
  assert.match(appHtml, /aria-live="polite"/);
  assert.match(appHtml, /Configure AI/);
  assert.doesNotMatch(appHtml, /aria-label="Open theme sets and character customizer"/);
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

test('App resets run to Wish 1 when dismissing or closing the 3rd wish certificate', async () => {
  const appSrc = await fs.readFile(path.resolve('src/App.jsx'), 'utf8');
  const certSrc = await fs.readFile(path.resolve('src/components/CertificateModal.jsx'), 'utf8');

  assert.match(
    appSrc,
    /const handleDismissCertificate = \(\) => \{\s*if \(wishNumber >= maxWishes\) \{\s*handleCertificateContinue\(\);\s*return;\s*\}/
  );
  assert.match(appSrc, /onDismiss=\{handleDismissCertificate\}/);
  assert.match(certSrc, /onClick=\{onDismiss\}\s*aria-label="Dismiss outcome pill"/);
  assert.match(certSrc, /onClick=\{onDismiss\}\s*aria-label="Close certificate"/);
  assert.match(appSrc, /if \(activeCertificate && !activeCertificate\.survived\)/);
  assert.doesNotMatch(appSrc, /Fast mode \(top-right\)/i);
  assert.match(certSrc, /useFocusTrap/);
});

test('SettingsModal exposes editable cloud model ID overrides and Load Models button', async () => {
  const vite = await getVite();
  const { default: SettingsModal } = await vite.ssrLoadModule('/src/components/SettingsModal.jsx');
  const html = renderToStaticMarkup(
    React.createElement(SettingsModal, {
      settings: {
        provider: 'groq',
        credentials: {
          apiKey: 'gsk_test',
          groqApiKey: 'gsk_test',
          groqModel: 'llama-3.1-8b-instant',
          stage2Provider: 'groq'
        },
        masterVolume: 0.7,
        sfxVolume: 0.8,
        ambientVolume: 0.3,
        isMuted: false
      },
      onUpdateSettings: () => {},
      onClose: () => {}
    })
  );
  assert.match(html, /id="groq-model-id"/);
  assert.match(html, /value="llama-3\.1-8b-instant"/);
  assert.match(html, /Load Models/);
});

test('Regression: SettingsModal badge hides OLLAMA_WEAK and preserves empty Ollama inputs', async () => {
  const vite = await getVite();
  const { default: SettingsModal } = await vite.ssrLoadModule('/src/components/SettingsModal.jsx');
  const html = renderToStaticMarkup(
    React.createElement(SettingsModal, {
      settings: {
        provider: 'ollama_weak',
        credentials: {
          endpoint: '',
          ollamaWeakModel: '',
          stage2Provider: 'groq',
          ollamaStage2Mode: 'hybrid_groq',
          groqApiKey: 'gsk_test_123'
        },
        masterVolume: 0.7,
        sfxVolume: 0.8,
        ambientVolume: 0.3,
        isMuted: false
      },
      onUpdateSettings: () => {},
      onClose: () => {}
    })
  );
  assert.match(html, /LOCAL MODEL → GROQ CLOUD/);
  assert.doesNotMatch(html, /OLLAMA_WEAK/);
  assert.match(html, /placeholder="http:\/\/localhost:11434"[^>]*value=""/);
});

test('Regression: DialogueBox survival fallback aligns with 50+ threshold', async () => {
  const vite = await getVite();
  const { default: DialogueBox } = await vite.ssrLoadModule('/src/components/DialogueBox.jsx');
  const { THEME_SETS } = await vite.ssrLoadModule('/src/data/themes.js');
  const html = renderToStaticMarkup(
    React.createElement(DialogueBox, {
      dialogue: {
        speaker: 'Al-Qadim',
        text: 'Survived narrowly.',
        loopholeScore: 60
      },
      theme: THEME_SETS.djinn_classic
    })
  );
  assert.match(html, /text-emerald-400/);
  assert.doesNotMatch(html, /text-rose-400/);
});

test('Regression: DialogueBox renders unclipped shortSpeaker badge and Settings gear aria-label matches title', async () => {
  const vite = await getVite();
  const { default: DialogueBox } = await vite.ssrLoadModule('/src/components/DialogueBox.jsx');
  const { THEME_SETS } = await vite.ssrLoadModule('/src/data/themes.js');
  const html = renderToStaticMarkup(
    React.createElement(DialogueBox, {
      dialogue: {
        speaker: 'Al-Qadim (Classic Smoke Djinn)',
        text: 'Speak plainly!',
        loopholeScore: 100,
        loopholeExplanation: 'Be careful.',
        survived: true
      },
      theme: THEME_SETS.djinn_classic,
      resetTrigger: 1
    })
  );
  assert.match(html, /Al-Qadim<\/span>/);
  assert.match(html, /shrink-0 whitespace-nowrap/);
  assert.doesNotMatch(html, /View wish history log/);

  const withLogHtml = renderToStaticMarkup(
    React.createElement(DialogueBox, {
      dialogue: {
        speaker: 'Al-Qadim',
        text: 'Wish 2 awaits.',
        loopholeScore: 100,
        loopholeExplanation: 'Be careful.',
        survived: true
      },
      theme: THEME_SETS.djinn_classic,
      wishHistory: [
        { wishNumber: 1, wishText: 'a yacht', survived: true, loopholeScore: 68, loopholeExplanation: 'Docked in the ceiling.' }
      ]
    })
  );
  assert.match(withLogHtml, /View wish history log/);
  assert.match(withLogHtml, /\(1\)/);

  const appSrc = await fs.readFile(path.resolve('src/App.jsx'), 'utf8');
  assert.match(appSrc, /aria-label="LLM Router & Audio Settings"/);
  assert.match(appSrc, /title="LLM Router & Audio Settings"/);
  assert.match(appSrc, /<DialogueBox[\s\S]*resetTrigger=\{resetTrigger\}/);
});
