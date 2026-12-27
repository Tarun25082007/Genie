// Settings Modal: Provider Selector (Ollama Strong, Ollama Weak, Groq, Gemini) + Connection Tester + Audio Synth
import React, { useState } from 'react';
import { audioSynth } from '../engine/audioSynth';
import { testProviderConnection, DEFAULT_OLLAMA_MODEL } from '../services/llmDirector';
import {
  safeSetItem,
  safeRemoveItem,
  safeGetSessionItem,
  safeSetSessionItem,
  safeRemoveSessionItem
} from '../utils/safeStorage';
import { Settings, Volume2, Cpu, Key, CheckCircle2, AlertCircle, Loader2, X, Terminal, ExternalLink, Zap, Gauge } from 'lucide-react';

const ALLOWED_PROVIDERS = new Set(['ollama_strong', 'ollama_weak', 'groq', 'gemini']);

export default function SettingsModal({
  settings,
  onUpdateSettings,
  onClose,
  theme
}) {
  const [testStatus, setTestStatus] = useState(null);

  const patchSettings = (updater) => {
    onUpdateSettings((prev) => {
      const base = prev || settings;
      return typeof updater === 'function' ? updater(base) : { ...base, ...updater };
    });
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
      const curProvider = prev.provider || 'ollama_strong';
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
    const currentProvider = settings.provider || 'ollama_strong';
    const creds = settings.credentials || {};

    let targetModel = creds.model;
    if (currentProvider === 'ollama_strong') {
      targetModel = creds.ollamaStrongModel || DEFAULT_OLLAMA_MODEL;
    } else if (currentProvider === 'ollama_weak') {
      targetModel = creds.ollamaWeakModel || DEFAULT_OLLAMA_MODEL;
    }

    const isOllama = currentProvider === 'ollama_strong' || currentProvider === 'ollama_weak' || currentProvider === 'ollama';
    const hybridGroqKey =
      isOllama && creds.ollamaStage2Mode === 'hybrid_groq'
        ? (creds.groqApiKey || safeGetSessionItem('genie_groqApiKey') || '')
        : '';
    const hybridGeminiKey =
      isOllama && creds.ollamaStage2Mode === 'hybrid_gemini'
        ? (creds.geminiApiKey || safeGetSessionItem('genie_geminiApiKey') || '')
        : '';

    const res = await testProviderConnection(
      currentProvider,
      creds.apiKey,
      creds.endpoint,
      targetModel,
      hybridGroqKey,
      hybridGeminiKey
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

  const handleGravityChange = (val) => {
    const raw = parseFloat(val);
    if (!Number.isFinite(raw)) return;
    const clamped = Math.round(Math.max(-1.0, Math.min(2.5, raw)) * 10) / 10;
    safeSetItem('genie_gravity', String(clamped));
    patchSettings({ gravity: clamped });
  };

  const gravityVal = Number.isFinite(settings.gravity) ? settings.gravity : 1.0;

  const provider = ALLOWED_PROVIDERS.has(settings.provider) ? settings.provider : 'ollama_strong';
  const creds = settings.credentials || {};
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
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl border-2 p-5 shadow-2xl max-h-[92vh] overflow-y-auto"
        style={{
          backgroundColor: bg,
          borderColor: accent,
          boxShadow: `0 0 35px ${accent}44`
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-700/60">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5" style={{ color: accent }} />
            <div>
              <h2 className="font-pixel text-sm md:text-base font-bold text-slate-100 uppercase">
                ENGINE & DIRECTOR SETTINGS
              </h2>
              <p className="text-[11px] text-slate-400 font-pixel">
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
            className="p-1 rounded-lg bg-black/40 hover:bg-black/60 border border-slate-700 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 text-xs font-pixel">
          {/* 1. Multi-Provider LLM Director Router */}
          <div className="p-3.5 rounded-xl bg-black/40 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-300 flex items-center gap-1.5">
                <Cpu className="w-4 h-4" /> LLM DIRECTOR ROUTER
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                ACTIVE: {provider === 'ollama_strong' ? 'OLLAMA STRONG' : provider === 'ollama_weak' ? 'OLLAMA WEAK' : provider === 'groq' ? 'GROQ CLOUD' : 'GEMINI 3.8'}
              </span>
            </div>

            {/* Provider Radio Tabs (Ollama Strong & Weak, Groq, Gemini) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {[
                { id: 'ollama_strong', label: 'Ollama Strong', badge: 'Thinking ON' },
                { id: 'ollama_weak', label: 'Ollama Weak', badge: 'Thinking OFF' },
                { id: 'groq', label: 'Groq Cloud', badge: 'Llama-3.3' },
                { id: 'gemini', label: 'Gemini 3.8', badge: 'Google' }
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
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

            {/* Dual-Stage Pipeline Toggle for Ollama Strong & Weak */}
            {(provider === 'ollama_strong' || provider === 'ollama_weak') && (
              <div className="space-y-2 pt-1 bg-black/30 p-2.5 rounded-lg border border-slate-800/80">
                <div className="flex items-center justify-between">
                  <span className="text-purple-300 font-bold text-[11px] flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-purple-400" /> STAGE 2 ANIMATION COMPILER MODE
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {(creds.ollamaStage2Mode || 'dual_local') === 'hybrid_groq'
                      ? '~0.3s Groq'
                      : (creds.ollamaStage2Mode || 'dual_local') === 'hybrid_gemini'
                      ? '~1s Gemini'
                      : '100% Offline'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5" role="group" aria-label="Ollama Stage 2 Mode">
                  {[
                    {
                      id: 'dual_local',
                      label: 'Dual-Local',
                      sub: '100% offline • Stage 2 no-think'
                    },
                    {
                      id: 'hybrid_groq',
                      label: 'Hybrid Groq',
                      sub: 'Local S1 -> Groq S2'
                    },
                    {
                      id: 'hybrid_gemini',
                      label: 'Hybrid Gemini',
                      sub: 'Local S1 -> Gemini S2'
                    }
                  ].map((mode) => {
                    const active = (creds.ollamaStage2Mode || 'dual_local') === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          audioSynth.playButton();
                          handleCredentialChange('ollamaStage2Mode', mode.id);
                        }}
                        className={`px-2.5 py-2 rounded-lg border text-left transition-all flex flex-col gap-0.5 ${
                          active
                            ? 'bg-purple-500/20 border-purple-400 text-purple-200 font-bold shadow-md shadow-purple-500/10'
                            : 'bg-black/40 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        <span className="text-[11px] leading-tight">{mode.label}</span>
                        <span className="text-[9px] opacity-80 font-mono">{mode.sub}</span>
                      </button>
                    );
                  })}
                </div>

                {(creds.ollamaStage2Mode || 'dual_local') === 'hybrid_groq' && (
                  <div className="pt-1.5 space-y-1.5 border-t border-slate-800/80">
                    <div className="flex items-center justify-between">
                      <label htmlFor="hybrid-groq-api-key" className="text-slate-300 text-[11px]">
                        Groq API Key (Stage 2 Instant Animator):
                      </label>
                      <a
                        href="https://console.groq.com/keys"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] text-amber-400 underline hover:text-amber-300 flex items-center gap-1"
                      >
                        Get Free Key <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                    <div className="flex items-center gap-2">
                      <Key className="w-4 h-4 text-slate-500 shrink-0" />
                      <input
                        id="hybrid-groq-api-key"
                        type="password"
                        placeholder={`gsk_... (optional: falls back to local ${DEFAULT_OLLAMA_MODEL} offline)`}
                        value={creds.groqApiKey ?? safeGetSessionItem('genie_groqApiKey') ?? ''}
                        onChange={(e) => handleCredentialChange('groqApiKey', e.target.value)}
                        className="flex-1 bg-black/60 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 font-mono text-[11px] focus:outline-none focus:border-purple-400"
                      />
                    </div>
                  </div>
                )}

                {(creds.ollamaStage2Mode || 'dual_local') === 'hybrid_gemini' && (
                  <div className="pt-1.5 space-y-1.5 border-t border-slate-800/80">
                    <div className="flex items-center justify-between">
                      <label htmlFor="hybrid-gemini-api-key" className="text-slate-300 text-[11px]">
                        Gemini API Key (Stage 2 Animator):
                      </label>
                      <a
                        href="https://aistudio.google.com/app/apikey"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] text-amber-400 underline hover:text-amber-300 flex items-center gap-1"
                      >
                        Get Free Key <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                    <div className="flex items-center gap-2">
                      <Key className="w-4 h-4 text-slate-500 shrink-0" />
                      <input
                        id="hybrid-gemini-api-key"
                        type="password"
                        placeholder={`AIza... (optional: falls back to local ${DEFAULT_OLLAMA_MODEL} offline)`}
                        value={creds.geminiApiKey ?? safeGetSessionItem('genie_geminiApiKey') ?? ''}
                        onChange={(e) => handleCredentialChange('geminiApiKey', e.target.value)}
                        className="flex-1 bg-black/60 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 font-mono text-[11px] focus:outline-none focus:border-purple-400"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Credential Inputs based on Provider */}
            {provider === 'ollama_strong' && (
              <div className="space-y-2.5 pt-1 bg-black/30 p-2.5 rounded-lg border border-slate-800/80">
                <div className="flex items-center justify-between">
                  <span className="text-amber-300 font-bold text-[11px] flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5 text-amber-400" /> LOCAL OLLAMA (STRONG / THINKING ON)
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">think: true</span>
                </div>
                <div>
                  <label className="text-slate-300 block mb-1">Ollama Endpoint URL:</label>
                  <input
                    type="text"
                    placeholder="http://localhost:11434"
                    value={creds.endpoint || 'http://localhost:11434'}
                    onChange={(e) => handleCredentialChange('endpoint', e.target.value)}
                    className="w-full bg-black/60 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 font-mono text-[11px] focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-300">Strong Model Name (Thinking Enabled):</label>
                    <span className="text-[10px] text-amber-400 font-mono">Deep Loophole Reasoning</span>
                  </div>
                  <input
                    type="text"
                    placeholder={DEFAULT_OLLAMA_MODEL}
                    value={creds.ollamaStrongModel || DEFAULT_OLLAMA_MODEL}
                    onChange={(e) => handleCredentialChange('ollamaStrongModel', e.target.value)}
                    className="w-full bg-black/60 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 font-mono text-[11px] focus:outline-none focus:border-amber-400"
                  />
                </div>
                {/* Quick Model Selector Pills */}
                <div>
                  <span className="text-[10px] text-slate-400 block mb-1">Quick Select Model:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[DEFAULT_OLLAMA_MODEL].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleCredentialChange('ollamaStrongModel', m)}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono border transition-all ${
                          (creds.ollamaStrongModel || DEFAULT_OLLAMA_MODEL) === m
                            ? 'bg-amber-400/25 border-amber-400 text-amber-300 font-bold'
                            : 'bg-black/50 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {m} ★
                      </button>
                    ))}
                  </div>
                </div>
                <div className="p-2 rounded bg-amber-950/20 border border-amber-900/40 text-[10px] text-amber-300/80 font-mono">
                  &gt; Terminal command: <span className="text-amber-300 font-bold">ollama run {creds.ollamaStrongModel || DEFAULT_OLLAMA_MODEL}</span>
                </div>
              </div>
            )}

            {provider === 'ollama_weak' && (
              <div className="space-y-2.5 pt-1 bg-black/30 p-2.5 rounded-lg border border-slate-800/80">
                <div className="flex items-center justify-between">
                  <span className="text-emerald-300 font-bold text-[11px] flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-emerald-400" /> LOCAL OLLAMA (WEAK / THINKING OFF)
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">think: false</span>
                </div>
                <div>
                  <label className="text-slate-300 block mb-1">Ollama Endpoint URL:</label>
                  <input
                    type="text"
                    placeholder="http://localhost:11434"
                    value={creds.endpoint || 'http://localhost:11434'}
                    onChange={(e) => handleCredentialChange('endpoint', e.target.value)}
                    className="w-full bg-black/60 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 font-mono text-[11px] focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-300">Fast Model Name (Non-Thinking):</label>
                    <span className="text-[10px] text-emerald-400 font-mono">Instant Latency</span>
                  </div>
                  <input
                    type="text"
                    placeholder={DEFAULT_OLLAMA_MODEL}
                    value={creds.ollamaWeakModel || DEFAULT_OLLAMA_MODEL}
                    onChange={(e) => handleCredentialChange('ollamaWeakModel', e.target.value)}
                    className="w-full bg-black/60 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 font-mono text-[11px] focus:outline-none focus:border-amber-400"
                  />
                </div>
                {/* Quick Model Selector Pills */}
                <div>
                  <span className="text-[10px] text-slate-400 block mb-1">Quick Select Model:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[DEFAULT_OLLAMA_MODEL].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleCredentialChange('ollamaWeakModel', m)}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono border transition-all ${
                          (creds.ollamaWeakModel || DEFAULT_OLLAMA_MODEL) === m
                            ? 'bg-emerald-400/25 border-emerald-400 text-emerald-300 font-bold'
                            : 'bg-black/50 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {m} ★
                      </button>
                    ))}
                  </div>
                </div>
                <div className="p-2 rounded bg-emerald-950/20 border border-emerald-900/40 text-[10px] text-emerald-300/80 font-mono">
                  &gt; Terminal command: <span className="text-emerald-300 font-bold">ollama run {creds.ollamaWeakModel || DEFAULT_OLLAMA_MODEL}</span>
                </div>
              </div>
            )}

            {provider === 'groq' && (
              <div className="space-y-2 pt-1 bg-black/30 p-2.5 rounded-lg border border-slate-800/80">
                <div className="flex items-center justify-between">
                  <span className="text-amber-300 font-bold text-[11px]">GROQ CLOUD INFERENCE</span>
                  <a
                    href="https://console.groq.com/keys"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] text-amber-400 underline hover:text-amber-300 flex items-center gap-1"
                  >
                    Get Free Key <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
                <label className="text-slate-300 block">Groq API Key (gsk_...):</label>
                <div className="flex items-center gap-2">
                  <Key className="w-4 h-4 text-slate-500 shrink-0" />
                  <input
                    type="password"
                    placeholder="gsk_..."
                    value={creds.apiKey || ''}
                    onChange={(e) => handleCredentialChange('apiKey', e.target.value)}
                    className="flex-1 bg-black/60 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 font-mono text-[11px] focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>
            )}

            {provider === 'gemini' && (
              <div className="space-y-2 pt-1 bg-black/30 p-2.5 rounded-lg border border-slate-800/80">
                <div className="flex items-center justify-between">
                  <span className="text-amber-300 font-bold text-[11px]">GOOGLE GEMINI API</span>
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] text-amber-400 underline hover:text-amber-300 flex items-center gap-1"
                  >
                    Get Free Key <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
                <label className="text-slate-300 block">Google Gemini API Key (AIzaSy...):</label>
                <div className="flex items-center gap-2">
                  <Key className="w-4 h-4 text-slate-500 shrink-0" />
                  <input
                    type="password"
                    placeholder="AIzaSy..."
                    value={creds.apiKey || ''}
                    onChange={(e) => handleCredentialChange('apiKey', e.target.value)}
                    className="flex-1 bg-black/60 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 font-mono text-[11px] focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>
            )}

            {/* BYOK Storage Preference: Opt-in Remember on This Device */}
            <div className="pt-2 border-t border-slate-800/70 flex flex-wrap items-center justify-between gap-2">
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

              {(creds.groqApiKey || creds.geminiApiKey || creds.apiKey) && (
                <button
                  type="button"
                  onClick={handleClearSavedKeys}
                  className="text-[10px] px-2 py-0.5 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 transition-colors"
                >
                  Clear Saved Keys
                </button>
              )}
            </div>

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
          <div className="p-3.5 rounded-xl bg-black/40 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-300 flex items-center gap-1.5">
                <Volume2 className="w-4 h-4" /> RETRO AUDIO SYNTHESIZER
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
                  <span>Master Volume</span>
                  <span>{Math.round(settings.masterVolume * 100)}%</span>
                </div>
                <input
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
                  <span>SFX Synth Volume</span>
                  <span>{Math.round(settings.sfxVolume * 100)}%</span>
                </div>
                <input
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
                  <span>Ambient Scale Drone</span>
                  <span>{Math.round(settings.ambientVolume * 100)}%</span>
                </div>
                <input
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

          {/* 2b. Chamber Gravity Controls */}
          <div className="p-3.5 rounded-xl bg-black/40 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-300 flex items-center gap-1.5">
                <Gauge className="w-4 h-4" /> CHAMBER GRAVITY
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-sky-300 font-mono font-bold">
                {gravityVal.toFixed(1)}G
              </span>
            </div>

            <div>
              <input
                type="range"
                aria-label="Chamber gravity"
                min="-1.0"
                max="2.5"
                step="0.1"
                value={gravityVal}
                onChange={(e) => handleGravityChange(e.target.value)}
                className="w-full accent-amber-400 cursor-pointer"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {[
                  { label: 'Inverted (-0.5G)', value: -0.5 },
                  { label: 'Zero-G (0.0G)', value: 0.0 },
                  { label: 'Moon (0.2G)', value: 0.2 },
                  { label: 'Earth (1.0G)', value: 1.0 },
                  { label: 'Jupiter (2.2G)', value: 2.2 }
                ].map((preset) => {
                  const isActive = Math.abs(gravityVal - preset.value) < 0.05;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        audioSynth.playButton();
                        handleGravityChange(preset.value);
                      }}
                      className={`px-2 py-1 rounded text-[10px] font-mono border transition-colors ${
                        isActive
                          ? 'bg-amber-400/20 border-amber-400 text-amber-300 font-bold'
                          : 'bg-black/50 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-4 pt-3 border-t border-slate-700/60 flex justify-end">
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
