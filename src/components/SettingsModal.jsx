// Settings Modal: Provider Selector (Local Model, Groq, Gemini) + Connection Tester + Audio Synth
import React, { useState, useRef } from 'react';
import { audioSynth } from '../engine/audioSynth';
import {
  testProviderConnection,
  fetchProviderModels,
  DEFAULT_OLLAMA_MODEL,
  DEFAULT_GROQ_MODEL,
  DEFAULT_GEMINI_MODEL
} from '../services/llmDirector';
import { useFocusTrap } from '../hooks/useFocusTrap';
import {
  safeSetItem,
  safeRemoveItem,
  safeGetSessionItem,
  safeSetSessionItem,
  safeRemoveSessionItem
} from '../utils/safeStorage';
import { Settings, Volume2, Cpu, Key, CheckCircle2, AlertCircle, Loader2, X, Terminal, ExternalLink } from 'lucide-react';

const ALLOWED_PROVIDERS = new Set(['ollama_weak', 'groq', 'gemini']);
const ALLOWED_STAGE2_PROVIDERS = new Set(['ollama_weak', 'groq', 'gemini']);

function deriveStage2Provider(provider, creds = {}) {
  if (ALLOWED_STAGE2_PROVIDERS.has(creds.stage2Provider)) return creds.stage2Provider;
  if (provider === 'groq') return 'groq';
  if (provider === 'gemini') return 'gemini';
  if (creds.ollamaStage2Mode === 'hybrid_groq') return 'groq';
  if (creds.ollamaStage2Mode === 'hybrid_gemini') return 'gemini';
  if (provider === 'ollama_weak') return 'ollama_weak';
  return 'groq';
}

function toStage2Mode(stage2Provider) {
  if (stage2Provider === 'groq') return 'hybrid_groq';
  if (stage2Provider === 'gemini') return 'hybrid_gemini';
  return 'dual_local';
}

export default function SettingsModal({
  settings,
  onUpdateSettings,
  onClose,
  theme
}) {
  const [testStatus, setTestStatus] = useState(null);
  const [modelDiscovery, setModelDiscovery] = useState({ groq: [], gemini: [], loading: null, message: '' });
  const modalRef = useRef(null);
  useFocusTrap(modalRef, true);

  const handleLoadModels = async (targetProvider) => {
    audioSynth.playButton();
    const credsObj = settings.credentials || {};
    const key = targetProvider === 'groq'
      ? (credsObj.groqApiKey || safeGetSessionItem('genie_groqApiKey') || (settings.provider === 'groq' ? credsObj.apiKey || '' : ''))
      : (credsObj.geminiApiKey || safeGetSessionItem('genie_geminiApiKey') || (settings.provider === 'gemini' ? credsObj.apiKey || '' : ''));
    setModelDiscovery((prev) => ({ ...prev, loading: targetProvider, message: `Loading ${targetProvider} models...` }));
    const res = await fetchProviderModels(targetProvider, key);
    setModelDiscovery((prev) => ({
      ...prev,
      loading: null,
      [targetProvider]: res.success ? res.models : prev[targetProvider],
      message: res.message
    }));
  };

  const patchSettings = (updater) => {
    onUpdateSettings((prev) => {
      const base = prev || settings;
      return typeof updater === 'function' ? updater(base) : { ...base, ...updater };
    });
  };

  const handleStage2ProviderChange = (nextStage2) => {
    audioSynth.playButton();
    const nextMode = toStage2Mode(nextStage2);
    safeSetItem('genie_stage2Provider', nextStage2);
    safeSetItem('genie_ollamaStage2Mode', nextMode);
    patchSettings((prev) => ({
      ...prev,
      credentials: {
        ...prev.credentials,
        stage2Provider: nextStage2,
        ollamaStage2Mode: nextMode
      }
    }));
    setTestStatus(null);
  };

  const handleProviderChange = (newProvider) => {
    audioSynth.playButton();
    safeSetItem('genie_provider', newProvider);
    patchSettings((prev) => {
      let apiKey = '';
      if (newProvider === 'gemini') {
        apiKey =
          prev.credentials?.geminiApiKey ||
          safeGetSessionItem('genie_geminiApiKey') ||
          '';
      } else if (newProvider === 'groq') {
        apiKey =
          prev.credentials?.groqApiKey ||
          safeGetSessionItem('genie_groqApiKey') ||
          '';
      }
      return {
        ...prev,
        provider: newProvider,
        credentials: {
          ...prev.credentials,
          apiKey
        }
      };
    });
    setTestStatus(null);
  };

  const persistApiKey = (storageKey, val, remember) => {
    if (val) safeSetSessionItem(storageKey, val);
    else safeRemoveSessionItem(storageKey);

    if (remember && val) {
      safeSetItem(storageKey, val);
    } else {
      safeRemoveItem(storageKey);
    }
  };

  const handleToggleRememberKeys = (nextRemember) => {
    audioSynth.playButton();
    const remember = Boolean(nextRemember);
    safeSetItem('genie_rememberApiKeys', String(remember));
    patchSettings((prev) => {
      const groqKey = prev.credentials?.groqApiKey || safeGetSessionItem('genie_groqApiKey') || '';
      const geminiKey = prev.credentials?.geminiApiKey || safeGetSessionItem('genie_geminiApiKey') || '';
      persistApiKey('genie_groqApiKey', groqKey, remember);
      persistApiKey('genie_geminiApiKey', geminiKey, remember);
      return {
        ...prev,
        rememberApiKeys: remember
      };
    });
  };

  const handleClearSavedKeys = () => {
    audioSynth.playButton();
    safeRemoveSessionItem('genie_groqApiKey');
    safeRemoveSessionItem('genie_geminiApiKey');
    safeRemoveItem('genie_groqApiKey');
    safeRemoveItem('genie_geminiApiKey');
    safeRemoveItem('genie_apiKey');
    patchSettings((prev) => ({
      ...prev,
      credentials: {
        ...prev.credentials,
        apiKey: '',
        groqApiKey: '',
        geminiApiKey: ''
      }
    }));
    setTestStatus(null);
  };

  const handleCredentialChange = (field, val) => {
    patchSettings((prev) => {
      const curProvider = prev.provider || 'groq';
      const remember = Boolean(prev.rememberApiKeys);
      const nextCreds = {
        ...prev.credentials,
        [field]: val
      };
      if (field === 'apiKey') {
        if (curProvider === 'gemini') {
          nextCreds.geminiApiKey = val;
          persistApiKey('genie_geminiApiKey', val, remember);
        } else if (curProvider === 'groq') {
          nextCreds.groqApiKey = val;
          persistApiKey('genie_groqApiKey', val, remember);
        }
      } else if (field === 'groqApiKey') {
        persistApiKey('genie_groqApiKey', val, remember);
        if (curProvider === 'groq') {
          nextCreds.apiKey = val;
        }
      } else if (field === 'geminiApiKey') {
        persistApiKey('genie_geminiApiKey', val, remember);
        if (curProvider === 'gemini') {
          nextCreds.apiKey = val;
        }
      } else {
        safeSetItem(`genie_${field}`, val);
      }
      return {
        ...prev,
        credentials: nextCreds
      };
    });
  };

  const handleTestConnection = async () => {
    setTestStatus({ loading: true, message: 'Testing connection...' });
    const currentProvider = settings.provider || 'groq';
    const creds = settings.credentials || {};
    const currentStage2 = deriveStage2Provider(currentProvider, creds);

    let targetModel = '';
    if (currentProvider === 'ollama_weak') {
      targetModel = creds.ollamaWeakModel || DEFAULT_OLLAMA_MODEL;
    } else if (currentProvider === 'groq') {
      targetModel = creds.groqModel?.trim() || '';
    } else if (currentProvider === 'gemini') {
      targetModel = creds.geminiModel?.trim() || '';
    }

    const hybridGroqKey =
      currentStage2 === 'groq'
        ? (creds.groqApiKey || safeGetSessionItem('genie_groqApiKey') || '')
        : '';
    const hybridGeminiKey =
      currentStage2 === 'gemini'
        ? (creds.geminiApiKey || safeGetSessionItem('genie_geminiApiKey') || '')
        : '';
    const stage2Model = currentStage2 === 'ollama_weak' ? (creds.ollamaWeakModel || DEFAULT_OLLAMA_MODEL) : '';

    const res = await testProviderConnection(
      currentProvider,
      creds.apiKey,
      creds.endpoint,
      targetModel,
      hybridGroqKey,
      hybridGeminiKey,
      currentStage2,
      stage2Model
    );

    setTestStatus({
      loading: false,
      success: res.success,
      message: res.message
    });
  };

  const handleVolumeChange = (type, val) => {
    const raw = parseFloat(val);
    if (!Number.isFinite(raw)) return;
    const num = Math.max(0, Math.min(1, raw));
    if (type === 'master') {
      audioSynth.setMasterVolume(num);
      safeSetItem('genie_masterVolume', String(num));
      patchSettings({ masterVolume: num });
    } else if (type === 'sfx') {
      audioSynth.setSfxVolume(num);
      safeSetItem('genie_sfxVolume', String(num));
      patchSettings({ sfxVolume: num });
    } else if (type === 'ambient') {
      audioSynth.setAmbientVolume(num);
      safeSetItem('genie_ambientVolume', String(num));
      patchSettings({ ambientVolume: num });
    }
  };

  const handleMuteToggle = () => {
    patchSettings((prev) => {
      const nextMuted = !prev.isMuted;
      audioSynth.setMuted(nextMuted);
      safeSetItem('genie_isMuted', String(nextMuted));
      return { ...prev, isMuted: nextMuted };
    });
  };

  const provider = ALLOWED_PROVIDERS.has(settings.provider) ? settings.provider : 'groq';
  const creds = settings.credentials || {};
  const stage2Provider = deriveStage2Provider(provider, creds);
  const needsOllamaEndpoint = provider === 'ollama_weak' || stage2Provider === 'ollama_weak';
  const needsOllamaWeak = provider === 'ollama_weak' || stage2Provider === 'ollama_weak';
  const needsGroqKey = provider === 'groq' || stage2Provider === 'groq';
  const needsGeminiKey = provider === 'gemini' || stage2Provider === 'gemini';
  const groqDisplayLabel = creds.groqModel?.trim() ? `Groq (${creds.groqModel.trim()})` : 'Groq Cloud';
  const geminiDisplayLabel = creds.geminiModel?.trim() ? `Gemini (${creds.geminiModel.trim()})` : 'Gemini 3.8';
  const labelForStage1 = (id) => ({
    ollama_weak: 'Local Model',
    groq: groqDisplayLabel,
    gemini: geminiDisplayLabel
  }[id] || id);
  const labelForStage2 = (id) => ({
    ollama_weak: 'Local Model',
    groq: groqDisplayLabel,
    gemini: geminiDisplayLabel
  }[id] || id);
  const accent = theme?.chamberColors?.accentHex || '#ffd166';
  const bg = theme?.chamberColors?.bgBottom || '#0f1325';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Engine and Director Settings"
      onClick={() => {
        audioSynth.playButton();
        onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none"
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl border-2 shadow-2xl max-h-[88vh] flex flex-col overflow-hidden"
        style={{
          backgroundColor: bg,
          borderColor: accent,
          boxShadow: `0 0 35px ${accent}44`
        }}
      >
        {/* Header (pinned — never clips border glow on scroll) */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-5 pt-4 pb-3 border-b border-slate-700/60">
          <div className="flex items-center gap-2 min-w-0">
            <Settings className="w-5 h-5 shrink-0" style={{ color: accent }} />
            <div className="min-w-0">
              <h2 className="font-pixel text-xs sm:text-sm md:text-base font-bold text-slate-100 uppercase leading-tight">
                ENGINE & DIRECTOR SETTINGS
              </h2>
              <p className="text-[10px] text-slate-400 font-pixel">
                Multi-provider LLM director & retro audio synthesizer
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close settings modal"
            onClick={() => {
              audioSynth.playButton();
              onClose();
            }}
            className="shrink-0 p-1 rounded-lg bg-black/40 hover:bg-black/60 border border-slate-700 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3.5 space-y-3.5 text-xs font-pixel">
          {/* 1. Multi-Provider LLM Director Router (2-Row Pipeline) */}
          <div className="p-3 rounded-xl bg-black/40 border border-slate-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-amber-300 flex items-center gap-1.5 whitespace-nowrap">
                <Cpu className="w-4 h-4 shrink-0" /> LLM DIRECTOR ROUTER
              </span>
              <span className="text-[9px] sm:text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-mono whitespace-nowrap shrink-0">
                {provider === stage2Provider
                  ? `SINGLE: ${labelForStage1(provider)}`
                  : `${labelForStage1(provider).toUpperCase()} → ${labelForStage2(stage2Provider).toUpperCase()}`}
              </span>
            </div>

            {/* ROW 1: THINKING MODEL (Stage 1 — Wish Twist & Loophole Logic) */}
            <div className="space-y-1.5 bg-black/30 p-2.5 rounded-lg border border-slate-800/80">
              <div className="flex items-center justify-between">
                <span className="text-amber-300 font-bold text-[11px] flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-[9px] font-mono text-amber-200">
                    ROW 1
                  </span>
                  THINKING MODEL
                </span>
                <span className="text-[10px] text-slate-400 font-mono">Wish twist &amp; logic</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5" role="group" aria-label="Row 1: Thinking Model">
                {[
                  { id: 'ollama_weak', label: 'Local Model', badge: 'Thinking OFF' },
                  { id: 'groq', label: 'Groq Cloud', badge: 'Fast' },
                  { id: 'gemini', label: 'Gemini 3.8', badge: 'Google' }
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={provider === p.id}
                    onClick={() => handleProviderChange(p.id)}
                    className={`px-2 py-2 rounded-lg border text-center transition-all flex flex-col items-center justify-center gap-0.5 ${
                      provider === p.id
                        ? 'bg-amber-400/20 border-amber-400 text-amber-300 font-bold shadow-md shadow-amber-500/10'
                        : 'bg-black/40 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    <span className="text-[11px] leading-tight font-bold">{p.label}</span>
                    <span className="text-[9px] opacity-75 font-mono">[{p.badge}]</span>
                  </button>
                ))}
              </div>
            </div>

            {/* ROW 2: EXECUTING MODEL (Stage 2 — Sprite & Animation Compiler) */}
            <div className="space-y-1.5 bg-black/30 p-2.5 rounded-lg border border-slate-800/80">
              <div className="flex items-center justify-between">
                <span className="text-purple-300 font-bold text-[11px] flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-500/40 text-[9px] font-mono text-purple-200">
                    ROW 2
                  </span>
                  EXECUTING MODEL
                </span>
                <span className="text-[10px] text-slate-400 font-mono">Sprite &amp; animation</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5" role="group" aria-label="Row 2: Executing Model">
                {[
                  { id: 'ollama_weak', label: 'Local Model', sub: 'Local • Offline' },
                  { id: 'groq', label: 'Groq Cloud', sub: '~0.3s Instant' },
                  { id: 'gemini', label: 'Gemini 3.8', sub: '~1s Google' }
                ].map((mode) => {
                  const active = stage2Provider === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleStage2ProviderChange(mode.id)}
                      className={`px-2.5 py-2 rounded-lg border text-center transition-all flex flex-col items-center justify-center gap-0.5 ${
                        active
                          ? 'bg-purple-500/20 border-purple-400 text-purple-200 font-bold shadow-md shadow-purple-500/10'
                          : 'bg-black/40 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      <span className="text-[11px] leading-tight font-bold">{mode.label}</span>
                      <span className="text-[9px] opacity-80 font-mono">{mode.sub}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] text-slate-400 font-mono pt-0.5">
                {provider === stage2Provider
                  ? `Pipeline: Single call via ${labelForStage1(provider)} (fastest)`
                  : `Pipeline: ${labelForStage1(provider)} → ${labelForStage2(stage2Provider)}`}
              </p>
            </div>

            {/* Required Config Inputs based on Row 1 + Row 2 selections */}
            {needsOllamaEndpoint && (
              <div className="space-y-2.5 pt-1 bg-black/30 p-2.5 rounded-lg border border-slate-800/80">
                <div className="flex items-center justify-between">
                  <span className="text-amber-300 font-bold text-[11px] flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5 text-amber-400" /> LOCAL OLLAMA SETTINGS
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">100% Offline</span>
                </div>
                <div>
                  <label htmlFor="ollama-endpoint-url" className="text-slate-300 block mb-1">Ollama Endpoint URL:</label>
                  <input
                    id="ollama-endpoint-url"
                    type="text"
                    placeholder="http://localhost:11434"
                    value={creds.endpoint ?? 'http://localhost:11434'}
                    onChange={(e) => handleCredentialChange('endpoint', e.target.value)}
                    className="w-full bg-black/60 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 font-mono text-[11px] focus:outline-none focus:border-amber-400"
                  />
                </div>
                {needsOllamaWeak && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="ollama-weak-model" className="text-slate-300">Local Model Name (Ollama):</label>
                      <span className="text-[10px] text-emerald-400 font-mono">think: false</span>
                    </div>
                    <input
                      id="ollama-weak-model"
                      type="text"
                      placeholder={DEFAULT_OLLAMA_MODEL}
                      value={creds.ollamaWeakModel ?? DEFAULT_OLLAMA_MODEL}
                      onChange={(e) => handleCredentialChange('ollamaWeakModel', e.target.value)}
                      className="w-full bg-black/60 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 font-mono text-[11px] focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                )}
              </div>
            )}

            {needsGroqKey && (
              <div className="space-y-2 pt-1 bg-black/30 p-2.5 rounded-lg border border-slate-800/80">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-amber-300 font-bold text-[11px]">GROQ CLOUD API KEY</span>
                  <a
                    href="https://console.groq.com/keys"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-amber-400 underline hover:text-amber-300 flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <span>Get Free Key</span>
                    <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                  </a>
                </div>
                <label htmlFor="hybrid-groq-api-key" className="text-slate-300 block text-[11px]">
                  {provider === 'groq' && stage2Provider === 'groq'
                    ? 'Groq API Key (gsk_...):'
                    : provider === 'groq'
                    ? 'Groq API Key (Row 1 Thinking):'
                    : 'Groq API Key (Row 2 Executing):'}
                </label>
                <div className="flex items-center gap-2">
                  <Key className="w-4 h-4 text-slate-500 shrink-0" />
                  <input
                    id="hybrid-groq-api-key"
                    type="password"
                    placeholder="gsk_..."
                    value={creds.groqApiKey ?? safeGetSessionItem('genie_groqApiKey') ?? (provider === 'groq' ? creds.apiKey || '' : '')}
                    onChange={(e) => handleCredentialChange('groqApiKey', e.target.value)}
                    className="flex-1 bg-black/60 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 font-mono text-[11px] focus:outline-none focus:border-purple-400"
                  />
                </div>
                <div className="pt-1">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label htmlFor="groq-model-id" className="text-slate-300 text-[10px]">Groq Model ID (optional override):</label>
                    <button
                      type="button"
                      onClick={() => handleLoadModels('groq')}
                      disabled={modelDiscovery.loading === 'groq'}
                      className="text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 disabled:opacity-50"
                    >
                      {modelDiscovery.loading === 'groq' ? 'Loading...' : 'Load Models'}
                    </button>
                  </div>
                  <input
                    id="groq-model-id"
                    type="text"
                    list="groq-model-options"
                    placeholder={DEFAULT_GROQ_MODEL}
                    value={creds.groqModel ?? ''}
                    onChange={(e) => handleCredentialChange('groqModel', e.target.value)}
                    className="w-full bg-black/60 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 font-mono text-[11px] focus:outline-none focus:border-purple-400"
                  />
                  <datalist id="groq-model-options">
                    {modelDiscovery.groq.map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>
              </div>
            )}

            {needsGeminiKey && (
              <div className="space-y-2 pt-1 bg-black/30 p-2.5 rounded-lg border border-slate-800/80">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-amber-300 font-bold text-[11px]">GOOGLE GEMINI API KEY</span>
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-amber-400 underline hover:text-amber-300 flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <span>Get Free Key</span>
                    <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                  </a>
                </div>
                <label htmlFor="hybrid-gemini-api-key" className="text-slate-300 block text-[11px]">
                  {provider === 'gemini' && stage2Provider === 'gemini'
                    ? 'Gemini API Key (AIzaSy...):'
                    : provider === 'gemini'
                    ? 'Gemini API Key (Row 1 Thinking):'
                    : 'Gemini API Key (Row 2 Executing):'}
                </label>
                <div className="flex items-center gap-2">
                  <Key className="w-4 h-4 text-slate-500 shrink-0" />
                  <input
                    id="hybrid-gemini-api-key"
                    type="password"
                    placeholder="AIzaSy..."
                    value={creds.geminiApiKey ?? safeGetSessionItem('genie_geminiApiKey') ?? (provider === 'gemini' ? creds.apiKey || '' : '')}
                    onChange={(e) => handleCredentialChange('geminiApiKey', e.target.value)}
                    className="flex-1 bg-black/60 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 font-mono text-[11px] focus:outline-none focus:border-purple-400"
                  />
                </div>
                <div className="pt-1">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label htmlFor="gemini-model-id" className="text-slate-300 text-[10px]">Gemini Model ID (optional override):</label>
                    <button
                      type="button"
                      onClick={() => handleLoadModels('gemini')}
                      disabled={modelDiscovery.loading === 'gemini'}
                      className="text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 disabled:opacity-50"
                    >
                      {modelDiscovery.loading === 'gemini' ? 'Loading...' : 'Load Models'}
                    </button>
                  </div>
                  <input
                    id="gemini-model-id"
                    type="text"
                    list="gemini-model-options"
                    placeholder={DEFAULT_GEMINI_MODEL}
                    value={creds.geminiModel ?? ''}
                    onChange={(e) => handleCredentialChange('geminiModel', e.target.value)}
                    className="w-full bg-black/60 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 font-mono text-[11px] focus:outline-none focus:border-purple-400"
                  />
                  <datalist id="gemini-model-options">
                    {modelDiscovery.gemini.map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>
              </div>
            )}

            {modelDiscovery.message && (
              <p aria-live="polite" className="text-[10px] text-slate-400 font-mono">
                {modelDiscovery.message}
              </p>
            )}

            {/* BYOK Storage Preference: Opt-in Remember on This Device */}
            {(needsGroqKey || needsGeminiKey || creds.groqApiKey || creds.geminiApiKey || creds.apiKey) && (
              <div className="pt-2 border-t border-slate-800/70 flex flex-wrap items-center justify-between gap-2">
                {(needsGroqKey || needsGeminiKey) ? (
                  <label className="flex items-center gap-2 text-[10px] text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.rememberApiKeys)}
                      onChange={(e) => handleToggleRememberKeys(e.target.checked)}
                      className="accent-amber-400 rounded cursor-pointer"
                    />
                    <span>
                      Remember my API keys on this device{' '}
                      <span className="text-slate-500 font-mono">
                        ({settings.rememberApiKeys ? 'localStorage' : 'this tab only'})
                      </span>
                    </span>
                  </label>
                ) : (
                  <span className="text-[10px] text-slate-400 font-mono">
                    Saved cloud API keys present
                  </span>
                )}

                {(creds.groqApiKey || creds.geminiApiKey || creds.apiKey) && (
                  <button
                    type="button"
                    onClick={handleClearSavedKeys}
                    className="text-[10px] px-2 py-0.5 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 transition-colors shrink-0"
                  >
                    Clear Saved Keys
                  </button>
                )}
              </div>
            )}

            {/* Connection Tester Button & Status Banner */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testStatus?.loading}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                {testStatus?.loading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                )}
                TEST CONNECTION
              </button>

              {testStatus && !testStatus.loading && (
                <span
                  role="status"
                  aria-live="polite"
                  className={`text-[11px] font-bold flex items-center gap-1 break-words ${
                    testStatus.success ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {testStatus.success ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{testStatus.message}</span>
                </span>
              )}
            </div>
          </div>

          {/* 2. Audio Synthesizer Controls */}
          <div className="p-3 rounded-xl bg-black/40 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-300 flex items-center gap-1.5">
                <Volume2 className="w-4 h-4 shrink-0" /> RETRO AUDIO SYNTHESIZER
              </span>
              <button
                type="button"
                onClick={handleMuteToggle}
                className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                  settings.isMuted
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                }`}
              >
                {settings.isMuted ? 'MUTED' : 'ACTIVE'}
              </button>
            </div>

            <div className="space-y-2">
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <label htmlFor="audio-master-volume">Master Volume</label>
                  <span>{Math.round(settings.masterVolume * 100)}%</span>
                </div>
                <input
                  id="audio-master-volume"
                  aria-label="Master Volume"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={settings.masterVolume}
                  onChange={(e) => handleVolumeChange('master', e.target.value)}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <label htmlFor="audio-sfx-volume">SFX Synth Volume</label>
                  <span>{Math.round(settings.sfxVolume * 100)}%</span>
                </div>
                <input
                  id="audio-sfx-volume"
                  aria-label="SFX Synth Volume"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={settings.sfxVolume}
                  onChange={(e) => handleVolumeChange('sfx', e.target.value)}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <label htmlFor="audio-ambient-volume">Ambient Scale Drone</label>
                  <span>{Math.round(settings.ambientVolume * 100)}%</span>
                </div>
                <input
                  id="audio-ambient-volume"
                  aria-label="Ambient Scale Drone"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={settings.ambientVolume}
                  onChange={(e) => handleVolumeChange('ambient', e.target.value)}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Pinned Footer */}
        <div className="shrink-0 px-5 py-3 border-t border-slate-700/60 bg-black/25 flex justify-end">
          <button
            type="button"
            onClick={() => {
              audioSynth.playButton();
              onClose();
            }}
            className="px-5 py-2 rounded-xl font-pixel text-xs font-bold tracking-wider uppercase transition-all shadow-md"
            style={{
              backgroundColor: accent,
              color: '#090d1c'
            }}
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
}
