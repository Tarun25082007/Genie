// Main Application Shell & Master Orchestrator for GENIE: The 2D Literal Monkey's Paw Sandbox
import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import GameCanvas from './components/GameCanvas';
import DialogueBox from './components/DialogueBox';
import WishInputBar from './components/WishInputBar';
import SettingsModal from './components/SettingsModal';
import { THEME_SETS, DEFAULT_CUSTOMIZATION, resolveDefaultGenieCustomization } from './data/themes';
import { audioSynth } from './engine/audioSynth';
import { choreographyRunner } from './engine/choreographyRunner';
import { vfxSystem } from './engine/vfxSystem';
import { interpretWishWithDirector, DEFAULT_OLLAMA_MODEL, rollOutcomeMode } from './services/llmDirector';
import {
  safeGetItem,
  safeSetItem,
  safeRemoveItem,
  safeGetSessionItem,
  safeSetSessionItem,
  safeRemoveSessionItem
} from './utils/safeStorage';
import {
  Settings as SettingsIcon,
  RotateCcw,
  Volume2,
  VolumeX,
  Skull,
  Award,
  CheckCircle2,
  X,
  Eye,
  Cpu,
  Zap
} from 'lucide-react';

const CLASSIC_THEME = THEME_SETS.djinn_classic;
const FIXED_MAX_WISHES = 3;

export default function App() {
  const [customization] = useState(() => ({
    player: { ...DEFAULT_CUSTOMIZATION.player },
    genie: { ...resolveDefaultGenieCustomization(CLASSIC_THEME), maxWishes: FIXED_MAX_WISHES }
  }));

  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  // Dialogue & Choreography state
  const [currentDialogue, setCurrentDialogue] = useState(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [activeCertificate, setActiveCertificate] = useState(null);
  const [isCertificateMinimized, setIsCertificateMinimized] = useState(false);
  const [wishNumber, setWishNumber] = useState(1);
  const [survivedWishesCount, setSurvivedWishesCount] = useState(0);
  const [resetTrigger, setResetTrigger] = useState(0);
  const [executionStageLabel, setExecutionStageLabel] = useState('');
  const [executionElapsedSec, setExecutionElapsedSec] = useState(0);
  const [isWaitingForLlm, setIsWaitingForLlm] = useState(false);

  const victoryTimeoutRef = useRef(null);
  const lastRunOutcomeRef = useRef(null);
  const audioUnlockedRef = useRef(false);
  const wishRequestIdRef = useRef(0);
  const wishAbortControllerRef = useRef(null);

  // Settings state
  const [settings, setSettings] = useState(() => {
    const readClampedNumber = (key, fallback, min, max) => {
      const raw = safeGetItem(key);
      if (raw === null || raw === '') return fallback;
      const parsed = parseFloat(raw);
      return Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : fallback;
    };

    const VALID_PROVIDERS = new Set(['ollama_strong', 'ollama_weak', 'groq', 'gemini']);
    let savedProvider = safeGetItem('genie_provider');
    if (!savedProvider || !VALID_PROVIDERS.has(savedProvider)) {
      savedProvider = 'ollama_strong';
      safeSetItem('genie_provider', 'ollama_strong');
    }

    const migratedModelsV2 = safeGetItem('genie_model_migrated_v2') === 'true';
    const LEGACY_MODELS = new Set(['llama3.3', 'llama3.2', 'qwen2.5:7b', 'llama3.2:3b']);
    let strongModel = safeGetItem('genie_ollamaStrongModel');
    if (!strongModel || (!migratedModelsV2 && LEGACY_MODELS.has(strongModel))) {
      strongModel = DEFAULT_OLLAMA_MODEL;
      safeSetItem('genie_ollamaStrongModel', DEFAULT_OLLAMA_MODEL);
    }

    let weakModel = safeGetItem('genie_ollamaWeakModel');
    if (!weakModel || (!migratedModelsV2 && LEGACY_MODELS.has(weakModel))) {
      weakModel = DEFAULT_OLLAMA_MODEL;
      safeSetItem('genie_ollamaWeakModel', DEFAULT_OLLAMA_MODEL);
    }
    if (!migratedModelsV2) {
      safeSetItem('genie_model_migrated_v2', 'true');
    }

    const rememberApiKeys = safeGetItem('genie_rememberApiKeys') === 'true';
    const rawStage2Mode = safeGetItem('genie_ollamaStage2Mode');
    const savedStage2Mode = (rawStage2Mode === 'hybrid_groq' || rawStage2Mode === 'hybrid_gemini') ? rawStage2Mode : 'dual_local';
    const rawStage2Provider = safeGetItem('genie_stage2Provider');
    const VALID_STAGE2 = new Set(['ollama_weak', 'groq', 'gemini']);
    const savedStage2Provider = VALID_STAGE2.has(rawStage2Provider)
      ? rawStage2Provider
      : savedProvider === 'groq'
      ? 'groq'
      : savedProvider === 'gemini'
      ? 'gemini'
      : savedStage2Mode === 'hybrid_groq'
      ? 'groq'
      : savedStage2Mode === 'hybrid_gemini'
      ? 'gemini'
      : 'ollama_weak';
    // Load keys from sessionStorage first; fall back to localStorage when opted in (or legacy migration)
    const legacySharedKey = safeGetItem('genie_apiKey') || '';
    const storedGroqKey = safeGetItem('genie_groqApiKey') || '';
    const storedGeminiKey = safeGetItem('genie_geminiApiKey') || '';
    const savedGroqKey =
      safeGetSessionItem('genie_groqApiKey') ||
      storedGroqKey ||
      (legacySharedKey.startsWith('gsk_') ? legacySharedKey : '') ||
      '';
    const savedGeminiKey =
      safeGetSessionItem('genie_geminiApiKey') ||
      storedGeminiKey ||
      (legacySharedKey.startsWith('AIza') ? legacySharedKey : '') ||
      '';
    if (savedGroqKey) safeSetSessionItem('genie_groqApiKey', savedGroqKey);
    else safeRemoveSessionItem('genie_groqApiKey');
    if (savedGeminiKey) safeSetSessionItem('genie_geminiApiKey', savedGeminiKey);
    else safeRemoveSessionItem('genie_geminiApiKey');
    if (legacySharedKey) safeRemoveItem('genie_apiKey');
    if (rememberApiKeys) {
      if (savedGroqKey) safeSetItem('genie_groqApiKey', savedGroqKey);
      if (savedGeminiKey) safeSetItem('genie_geminiApiKey', savedGeminiKey);
    } else {
      if (storedGroqKey) safeRemoveItem('genie_groqApiKey');
      if (storedGeminiKey) safeRemoveItem('genie_geminiApiKey');
    }

    return {
      masterVolume: readClampedNumber('genie_masterVolume', 0.7, 0, 1),
      sfxVolume: readClampedNumber('genie_sfxVolume', 0.8, 0, 1),
      ambientVolume: readClampedNumber('genie_ambientVolume', 0.3, 0, 1),
      isMuted: safeGetItem('genie_isMuted') === 'true',
      rememberApiKeys,
      provider: savedProvider,
      credentials: {
        apiKey: savedProvider === 'gemini' ? savedGeminiKey : savedProvider === 'groq' ? savedGroqKey : '',
        geminiApiKey: savedGeminiKey,
        groqApiKey: savedGroqKey,
        endpoint: safeGetItem('genie_endpoint') || import.meta.env?.VITE_OLLAMA_ENDPOINT || 'http://localhost:11434',
        model: safeGetItem('genie_model') || import.meta.env?.VITE_OLLAMA_MODEL || '',
        ollamaStrongModel: strongModel,
        ollamaWeakModel: weakModel,
        ollamaStage2Mode: savedStage2Mode,
        stage2Provider: savedStage2Provider
      }
    };
  });

  const theme = CLASSIC_THEME;
  const maxWishes = FIXED_MAX_WISHES;
  const activeVoiceBaseFreq = customization?.genie?.voiceBaseFreq || theme.voiceBaseFreq || 130;

  // Initial intro dialogue on realm entry or variant switch
  useEffect(() => {
    setCurrentDialogue({
      speaker: customization?.genie?.name || theme.name.split(':')[1]?.trim() || theme.name,
      text: customization?.genie?.introDialogue || theme.introDialogue,
      loopholeScore: 100,
      loopholeExplanation: 'State your wish carefully... or your vessel will be harvested.',
      voicePitch: 1.0,
      voiceBaseFreq: activeVoiceBaseFreq,
      survived: true
    });
  }, [customization?.genie?.variant]);

  // Global Escape handler for modals & certificate overlay
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (isSettingsModalOpen) {
        setIsSettingsModalOpen(false);
      } else if (activeCertificate && !isCertificateMinimized) {
        setIsCertificateMinimized(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSettingsModalOpen, activeCertificate, isCertificateMinimized]);

  const cancelPendingWishRequest = () => {
    wishRequestIdRef.current += 1;
    if (wishAbortControllerRef.current) {
      wishAbortControllerRef.current.abort();
      wishAbortControllerRef.current = null;
    }
  };

  // Sync persisted audio preferences to Web Audio synthesizer on mount
  useEffect(() => {
    audioSynth.setMasterVolume(settings.masterVolume);
    audioSynth.setSfxVolume(settings.sfxVolume);
    audioSynth.setAmbientVolume(settings.ambientVolume);
    audioSynth.setMuted(Boolean(settings.isMuted));
  }, []);

  // Track elapsed seconds while waiting on the LLM Director so the user sees live progress
  useEffect(() => {
    if (!isWaitingForLlm) {
      setExecutionElapsedSec(0);
      return undefined;
    }
    const startedAt = Date.now();
    setExecutionElapsedSec(0);
    const intervalId = setInterval(() => {
      setExecutionElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => clearInterval(intervalId);
  }, [isWaitingForLlm]);

  const handleCancelWish = () => {
    if (!isWaitingForLlm) return;
    cancelPendingWishRequest();
    audioSynth.playButton();
    setIsWaitingForLlm(false);
    setExecutionStageLabel('');
    setIsExecuting(false);
    setCurrentDialogue({
      speaker: customization?.genie?.name || theme.name.split(':')[1]?.trim() || theme.name,
      text: 'Wish cancelled. Try Fast mode (top-right) or a cloud provider in Settings for instant responses.',
      loopholeScore: 100,
      loopholeExplanation: 'Request cancelled by player.',
      voicePitch: 1.0,
      voiceBaseFreq: activeVoiceBaseFreq,
      survived: true
    });
  };

  // Clear pending victory timeout and in-flight wish request on unmount
  useEffect(() => {
    return () => {
      cancelPendingWishRequest();
      if (victoryTimeoutRef.current) {
        clearTimeout(victoryTimeoutRef.current);
      }
    };
  }, []);

  // Audio start on first interaction & seamless theme scale sync afterward
  useEffect(() => {
    if (audioUnlockedRef.current || (audioSynth.ctx && audioSynth.ctx.state === 'running')) {
      audioUnlockedRef.current = true;
      audioSynth.unlock();
      audioSynth.startAmbientMusic('djinn_classic');
      return () => {
        audioSynth.stopAmbientMusic();
      };
    }

    const handleFirstInteraction = () => {
      audioUnlockedRef.current = true;
      audioSynth.unlock();
      audioSynth.startAmbientMusic('djinn_classic');
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };

    window.addEventListener('click', handleFirstInteraction);
    window.addEventListener('keydown', handleFirstInteraction);

    return () => {
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
      audioSynth.stopAmbientMusic();
    };
  }, []);

  const clearVictoryTimeout = () => {
    if (victoryTimeoutRef.current) {
      clearTimeout(victoryTimeoutRef.current);
      victoryTimeoutRef.current = null;
    }
  };

  // Wish Submission Handler
  const handleMakeWish = async (wishText) => {
    if (isExecuting) return;

    clearVictoryTimeout();

    // Compute next wish number without resetting active streak until LLM director succeeds
    const prevRunOutcome = lastRunOutcomeRef.current;
    let effectiveWishNumber = wishNumber;
    let shouldResetRunState = false;
    let shouldAdvanceWishNumber = false;
    if (prevRunOutcome === 'died') {
      effectiveWishNumber = 1;
      shouldResetRunState = true;
    } else if (prevRunOutcome === 'survived') {
      if (wishNumber >= maxWishes) {
        effectiveWishNumber = 1;
        shouldResetRunState = true;
      } else {
        effectiveWishNumber = wishNumber + 1;
        shouldAdvanceWishNumber = true;
      }
    }

    setIsExecuting(true);
    setIsWaitingForLlm(true);
    setExecutionStageLabel('Weaving your wish...');
    setActiveCertificate(null);
    setIsCertificateMinimized(false);
    vfxSystem.spawnEmote(480, 400, 'QUESTION');

    const strongName = settings.credentials?.ollamaStrongModel || DEFAULT_OLLAMA_MODEL;
    const weakName = settings.credentials?.ollamaWeakModel || DEFAULT_OLLAMA_MODEL;
    const isHybridGroq = settings.credentials?.ollamaStage2Mode === 'hybrid_groq';
    const isHybridGemini = settings.credentials?.ollamaStage2Mode === 'hybrid_gemini';
    const stage2Provider = settings.credentials?.stage2Provider || (
      isHybridGroq ? 'groq' : isHybridGemini ? 'gemini' : (settings.provider === 'groq' || settings.provider === 'gemini' ? settings.provider : 'ollama_weak')
    );
    const stage1LabelName = settings.provider === 'ollama_weak'
      ? `${weakName} (no-think)`
      : settings.provider === 'groq'
      ? 'Groq Cloud'
      : settings.provider === 'gemini'
      ? 'Gemini Cloud'
      : `${strongName} (think)`;
    const stage2LabelName = stage2Provider === 'groq'
      ? 'Groq Cloud'
      : stage2Provider === 'gemini'
      ? 'Gemini Cloud'
      : `Ollama (${weakName})`;
    const providerLabel = settings.provider === stage2Provider
      ? stage1LabelName
      : `${stage1LabelName} -> ${stage2LabelName}`;

    setCurrentDialogue({
      speaker: customization?.player?.name || 'Player',
      text: `"${wishText}"`,
      loopholeScore: 90,
      loopholeExplanation: 'The lamp hums as your words take shape...',
      voicePitch: 1.0,
      survived: true
    });

    const requestId = ++wishRequestIdRef.current;
    const abortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    wishAbortControllerRef.current = abortController;

    const rolledOutcomeMode = rollOutcomeMode(effectiveWishNumber, maxWishes);

    try {
      const scenario = await interpretWishWithDirector(
        wishText,
        settings.provider,
        {
          ...settings.credentials,
          outcomeMode: rolledOutcomeMode,
          onProgress: (label) => {
            if (requestId === wishRequestIdRef.current) {
              setExecutionStageLabel(label);
            }
          },
          ...(abortController ? { signal: abortController.signal } : {})
        },
        {
          ...theme,
          name: customization?.genie?.name || theme.name,
          role: customization?.genie?.role || theme.role,
          personaPrompt: theme.personaPrompt,
          maxWishes
        },
        effectiveWishNumber
      );

      if (wishAbortControllerRef.current === abortController) {
        wishAbortControllerRef.current = null;
      }
      if (requestId !== wishRequestIdRef.current || abortController?.signal?.aborted) {
        return;
      }

      setIsWaitingForLlm(false);
      setExecutionStageLabel('');

      if (scenario) {
        if (shouldResetRunState) {
          setWishNumber(1);
          setSurvivedWishesCount(0);
        } else if (shouldAdvanceWishNumber) {
          setWishNumber(effectiveWishNumber);
        }
        lastRunOutcomeRef.current = null;

        // Start scenario first so onScenarioStart resets the previous stage before spawning source banner VFX
        choreographyRunner.startScenario(
          {
            ...scenario,
            voice_base_freq: activeVoiceBaseFreq
          },
          { suppressInitialDialogue: true }
        );
        setCurrentDialogue({
          speaker: customization?.genie?.name || theme.name.split(':')[1]?.trim() || theme.name,
          text: scenario.opening_line || scenario.genie_taunt,
          loopholeScore: scenario.loophole_score,
          loopholeExplanation: 'Watch closely...',
          voicePitch: scenario.voice_pitch || 1.0,
          voiceBaseFreq: activeVoiceBaseFreq,
          survived: scenario.survived
        });
        vfxSystem.spawnFloatingText(480, 360, '✨ WISH SEALED!', '#a855f7', 16);
      } else {
        setIsExecuting(false);
      }
    } catch (err) {
      if (wishAbortControllerRef.current === abortController) {
        wishAbortControllerRef.current = null;
      }
      if (err?.name === 'AbortError' || requestId !== wishRequestIdRef.current) {
        return;
      }
      console.error('Failed to interpret wish:', err);
      const errMsg = err?.message || 'LLM Director unavailable.';
      setCurrentDialogue({
        speaker: 'LLM Director Error',
        text: `Could not generate runtime wish via ${providerLabel}: ${errMsg}`,
        loopholeScore: 0,
        loopholeExplanation: `Action required: ${errMsg} Open Settings (gear icon) to verify your Ollama server, model, or cloud API key and try again.`,
        voicePitch: 0.75,
        survived: false
      });
      vfxSystem.spawnFloatingText(480, 360, '⚠️ DIRECTOR ERROR!', '#ef4444', 16);
      setIsWaitingForLlm(false);
      setExecutionStageLabel('');
      setIsExecuting(false);
    }
  };

  const handleWishCompleted = (scenario) => {
    setIsExecuting(false);
    setIsWaitingForLlm(false);
    setExecutionStageLabel('');
    setIsCertificateMinimized(false);
    setActiveCertificate(scenario);

    const speakerName = customization?.genie?.name || theme.name.split(':')[1]?.trim() || theme.name;
    const isTrueEnding = Boolean(scenario.is_true_ending);
    const aftermathText = scenario.aftermath_line || (
      isTrueEnding
        ? 'Impossible... the pact is broken. You outsmarted the third wish!'
        : scenario.survived
        ? 'Still breathing? Enjoy your technically accurate prize.'
        : 'Signed, sealed, and thoroughly flattened. Next mortal, please.'
    );

    if (typeof audioSynth.playOutcomeCue === 'function') {
      audioSynth.playOutcomeCue(scenario.outcome_mode, scenario.survived, isTrueEnding);
    }

    // Beat 3: Genie reacts to the aftermath
    setCurrentDialogue({
      speaker: speakerName,
      text: aftermathText,
      loopholeScore: scenario.loophole_score,
      loopholeExplanation: scenario.loophole_explanation,
      voicePitch: scenario.voice_pitch || 1.0,
      voiceBaseFreq: activeVoiceBaseFreq,
      survived: scenario.survived
    });

    if (scenario.survived) {
      lastRunOutcomeRef.current = 'survived';
      vfxSystem.spawnEmote(480, 400, 'HEART');
      vfxSystem.spawnFloatingText(
        480,
        360,
        isTrueEnding ? 'TRUE ENDING!' : 'WISH SURVIVED!',
        isTrueEnding ? '#fbbf24' : '#10b981',
        18
      );
      setSurvivedWishesCount((prev) => prev + 1);

      // Check if final wish of this run was survived -> SECRET TRUE ENDING / VICTORY!
      if (wishNumber >= maxWishes) {
        confetti({
          particleCount: isTrueEnding ? 240 : 160,
          spread: isTrueEnding ? 100 : 80,
          origin: { y: 0.5 }
        });
        clearVictoryTimeout();
        victoryTimeoutRef.current = setTimeout(() => {
          setCurrentDialogue({
            speaker: speakerName,
            text: isTrueEnding
              ? 'TRUE ENDING UNLOCKED: You outwitted the Monkey’s Paw and broke the third-wish curse!'
              : (customization?.genie?.victoryDialogue || theme.victoryDialogue),
            loopholeScore: 100,
            loopholeExplanation: isTrueEnding
              ? 'META-WISH LOOPHOLE: You beat the guaranteed lethal third wish!'
              : 'CONGRATULATIONS: You survived every wish!',
            voicePitch: 1.3,
            survived: true
          });
        }, 1200);
      }
    } else {
      lastRunOutcomeRef.current = 'died';
      vfxSystem.spawnFloatingText(480, 360, 'WISH TWISTED!', '#ef233c', 18);
    }
  };

  const handleResetSandbox = () => {
    cancelPendingWishRequest();
    clearVictoryTimeout();
    lastRunOutcomeRef.current = null;
    audioSynth.playButton();
    choreographyRunner.reset();
    setActiveCertificate(null);
    setIsCertificateMinimized(false);
    setIsExecuting(false);
    setIsWaitingForLlm(false);
    setExecutionStageLabel('');
    setWishNumber(1);
    setSurvivedWishesCount(0);
    setCurrentDialogue({
      speaker: customization?.genie?.name || theme.name.split(':')[1]?.trim() || theme.name,
      text: customization?.genie?.introDialogue || theme.introDialogue,
      loopholeScore: 100,
      loopholeExplanation: 'State your wish carefully... or your vessel will be harvested.',
      voicePitch: 1.0,
      survived: true
    });
    setResetTrigger((prev) => prev + 1);
  };

  const handleToggleOllama = () => {
    audioSynth.playButton();
    setSettings((prev) => {
      const nextProvider = prev.provider === 'ollama_strong' ? 'ollama_weak' : 'ollama_strong';
      safeSetItem('genie_provider', nextProvider);
      return { ...prev, provider: nextProvider };
    });
  };

  const handleCertificateContinue = () => {
    if (!activeCertificate) return;
    audioSynth.playButton();
    cancelPendingWishRequest();
    clearVictoryTimeout();

    const wasSurvived = activeCertificate.survived;
    const completedAll = wasSurvived && wishNumber >= maxWishes;
    const nextWish = wasSurvived && !completedAll ? wishNumber + 1 : 1;

    lastRunOutcomeRef.current = null;
    setActiveCertificate(null);
    setIsCertificateMinimized(false);
    setIsExecuting(false);
    setWishNumber(nextWish);
    if (!wasSurvived || completedAll) {
      setSurvivedWishesCount(0);
    }

    setCurrentDialogue({
      speaker: customization?.genie?.name || theme.name.split(':')[1]?.trim() || theme.name,
      text: nextWish > 1
        ? `Wish ${nextWish} of ${maxWishes} awaits, mortal. Mind every clause of your next wish...`
        : (customization?.genie?.introDialogue || theme.introDialogue),
      loopholeScore: 100,
      loopholeExplanation: 'State your wish carefully... or your vessel will be harvested.',
      voicePitch: 1.0,
      survived: true
    });
    setResetTrigger((prev) => prev + 1);
  };

  const handleDismissCertificate = () => {
    if (wishNumber >= maxWishes) {
      handleCertificateContinue();
      return;
    }
    audioSynth.playButton();
    setActiveCertificate(null);
    setIsCertificateMinimized(false);
  };

  const renderSourceBadge = (cert) => {
    if (cert.generation_source === 'groq') {
      return (
        <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold shrink-0">
          ☁️ GROQ CLOUD
        </span>
      );
    }
    if (cert.generation_source === 'gemini') {
      return (
        <span className="text-[9px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/40 font-bold shrink-0">
          ✨ GEMINI CLOUD
        </span>
      );
    }
    if (cert.pipeline === 'hybrid_groq' || cert.pipeline === 'hybrid_gemini') {
      const label = cert.pipeline === 'hybrid_gemini' ? '⚡ HYBRID GEMINI' : '⚡ HYBRID GROQ';
      return (
        <span
          title={`${cert.stage1_model || DEFAULT_OLLAMA_MODEL} + ${cert.stage2_model || (cert.pipeline === 'hybrid_gemini' ? 'gemini' : 'groq:llama-3.1-8b-instant')}`}
          className="text-[9px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 font-bold shrink-0"
        >
          {label}
        </span>
      );
    }
    return (
      <span className="text-[9px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 font-bold shrink-0">
        🧠 LOCAL LLM
      </span>
    );
  };

  const strongModelDisplay = settings.credentials?.ollamaStrongModel || DEFAULT_OLLAMA_MODEL;
  const weakModelDisplay = settings.credentials?.ollamaWeakModel || DEFAULT_OLLAMA_MODEL;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black text-slate-100 flex flex-col font-pixel select-none">
      {/* ======================================================== */}
      {/* TOP HUD BAR & CONTROLS                                   */}
      {/* ======================================================== */}
      <header className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between gap-2 px-3 md:px-5 py-2.5 bg-black/60 backdrop-blur-md border-b border-slate-800">
        {/* Title & Brand */}
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-3.5 h-3.5 rounded-full animate-pulse shadow-md shrink-0"
            style={{ backgroundColor: theme.chamberColors.accentHex }}
          />
          <div className="min-w-0">
            <h1
              className="text-xs md:text-sm font-bold tracking-wider uppercase text-slate-100 flex items-center gap-2 truncate"
              style={{ textShadow: `0 0 10px ${theme.chamberColors.accentHex}80` }}
            >
              <span>GENIE</span>
              <span className="text-[10px] text-slate-400 font-normal hidden sm:inline truncate">
                {theme.name}
              </span>
            </h1>
          </div>
        </div>

        {/* Action Controls (Streak, Mute, Theme, Ollama Switch, Settings, Reset) */}
        <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
          {survivedWishesCount > 0 && (
            <span
              title={`Consecutive wishes survived in current run: ${survivedWishesCount}/${maxWishes}`}
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-bold"
            >
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              <span>STREAK {survivedWishesCount}/{maxWishes}</span>
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              setSettings((prev) => {
                const nextMuted = !prev.isMuted;
                audioSynth.setMuted(nextMuted);
                safeSetItem('genie_isMuted', String(nextMuted));
                return { ...prev, isMuted: nextMuted };
              });
            }}
            aria-label={settings.isMuted ? 'Unmute audio' : 'Mute audio'}
            title={settings.isMuted ? 'Unmute' : 'Mute'}
            className="p-1.5 rounded-xl bg-black/40 hover:bg-black/60 border border-slate-800 text-slate-300 hover:text-white transition-colors"
          >
            {settings.isMuted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleOllama}
            aria-label={`Switch local model (currently ${settings.provider})`}
            title={`Active Local Model: ${settings.provider === 'ollama_strong' ? `Strong / Think (${strongModelDisplay})` : settings.provider === 'ollama_weak' ? `Weak / No-Think (${weakModelDisplay})` : settings.provider}. Click to toggle Ollama Strong (Think) / Weak (No-Think).`}
            className={`flex items-center gap-1.5 px-2 md:px-2.5 py-1.5 rounded-xl border text-[10px] font-bold tracking-wider transition-all shadow-sm ${
              settings.provider === 'ollama_strong'
                ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-500/50 text-amber-300'
                : settings.provider === 'ollama_weak'
                ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-500/50 text-emerald-300'
                : 'bg-indigo-500/20 hover:bg-indigo-500/30 border-indigo-500/50 text-indigo-300'
            }`}
          >
            {settings.provider === 'ollama_strong' ? (
              <>
                <Cpu className="w-3.5 h-3.5 text-amber-400" />
                <span className="sm:hidden">THINK</span>
                <span className="hidden sm:inline">STRONG · THINK</span>
              </>
            ) : settings.provider === 'ollama_weak' ? (
              <>
                <Zap className="w-3.5 h-3.5 text-emerald-400" />
                <span className="sm:hidden">FAST</span>
                <span className="hidden sm:inline">WEAK · NO-THINK</span>
              </>
            ) : (
              <>
                <Cpu className="w-3.5 h-3.5 text-indigo-400" />
                <span>{settings.provider.toUpperCase()}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              audioSynth.playButton();
              setIsSettingsModalOpen(true);
            }}
            aria-label="Open LLM router and physics settings"
            title="LLM Router & Physics Settings"
            className="p-1.5 rounded-xl bg-black/40 hover:bg-black/60 border border-slate-800 text-slate-300 hover:text-white transition-colors"
          >
            <SettingsIcon className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleResetSandbox}
            aria-label="Reset sandbox"
            title="Reset Sandbox"
            className="p-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ======================================================== */}
      {/* MAIN VIEWPORT: DUAL-LAYER 960x540 CANVAS                 */}
      {/* ======================================================== */}
      <main className="flex-1 w-full h-full relative flex items-center justify-center overflow-hidden">
        <GameCanvas
          theme={theme}
          settings={settings}
          customization={customization}
          onDialogueUpdate={setCurrentDialogue}
          onWishCompleted={handleWishCompleted}
          resetTrigger={resetTrigger}
        />

        {/* Dialogue Box Overlay */}
        <DialogueBox
          dialogue={currentDialogue}
          theme={theme}
          voiceBaseFreq={activeVoiceBaseFreq}
          onDismiss={() => setCurrentDialogue(null)}
          isExecuting={isExecuting}
        />

        {/* Wish Input Bar Overlay */}
        <WishInputBar
          onMakeWish={handleMakeWish}
          onResetSandbox={handleResetSandbox}
          isExecuting={isExecuting}
          executionLabel={isWaitingForLlm ? `${executionStageLabel || 'Weaving your wish...'} (${executionElapsedSec}s)` : ''}
          onCancelWish={isWaitingForLlm ? handleCancelWish : undefined}
          theme={theme}
          wishNumber={wishNumber}
          maxWishes={maxWishes}
        />

        {/* ======================================================== */}
        {/* MONKEY'S PAW OUTCOME CERTIFICATE: MODAL & MINIMIZED PILL */}
        {/* ======================================================== */}
        {activeCertificate && (
          isCertificateMinimized ? (
            <div
              key="certificate-pill-wrapper"
              className="fixed bottom-[6.25rem] inset-x-0 z-50 flex justify-center px-3 pointer-events-none select-none"
            >
              <div
                className="pointer-events-auto flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 rounded-2xl border-2 backdrop-blur-md shadow-2xl animate-in slide-in-from-bottom duration-200 max-w-full"
                style={{
                  backgroundColor: theme.chamberColors.bgBottom ? `${theme.chamberColors.bgBottom}ee` : '#0f1325ee',
                  borderColor: activeCertificate.survived ? '#10b981' : theme.chamberColors.accentHex,
                  boxShadow: `0 0 25px ${activeCertificate.survived ? '#10b98144' : theme.chamberColors.accentHex + '44'}`
                }}
              >
                <div className="flex items-center gap-2 text-xs font-pixel font-bold min-w-0">
                  {activeCertificate.survived ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <Skull className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span className={`${activeCertificate.survived ? 'text-emerald-300' : 'text-rose-300'} truncate`}>
                    {activeCertificate.survived ? 'WISH SURVIVED!' : 'RAGDOLL SLAIN!'} ({activeCertificate.loophole_score}/100)
                  </span>
                </div>

                <button
                  type="button"
                  aria-label="Open wish outcome certificate"
                  onClick={() => setIsCertificateMinimized(false)}
                  className="px-2.5 sm:px-3 py-1 rounded-xl text-xs font-pixel font-bold tracking-wider uppercase transition-all shadow-md active:scale-95 flex items-center gap-1.5 shrink-0"
                  style={{
                    backgroundColor: theme.chamberColors.accentHex,
                    color: '#0a0d1b'
                  }}
                >
                  <Eye className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden">VIEW</span>
                  <span className="hidden sm:inline">CERTIFICATE</span>
                </button>

                <button
                  type="button"
                  onClick={handleDismissCertificate}
                  aria-label="Dismiss outcome pill"
                  title={wishNumber >= maxWishes ? 'Dismiss & Reset to Wish 1' : 'Dismiss'}
                  className="p-1 rounded-lg bg-black/40 hover:bg-black/60 border border-slate-700 text-slate-400 hover:text-white shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div
              key="certificate-modal"
              role="dialog"
              aria-modal="true"
              aria-label="Wish Outcome Certificate"
              onClick={() => setIsCertificateMinimized(true)}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm select-none animate-in fade-in zoom-in-95 duration-200"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg rounded-2xl border-2 p-5 md:p-6 shadow-2xl relative max-h-[92vh] overflow-y-auto"
                style={{
                  backgroundColor: theme.chamberColors.bgBottom ? `${theme.chamberColors.bgBottom}f6` : '#0f1325f6',
                  borderColor: theme.chamberColors.accentHex,
                  boxShadow: `0 0 45px ${theme.chamberColors.accentHex}55`
                }}
              >
                {/* Header Controls: View Arena (Minimize) & Close */}
                <div className="flex items-center justify-end gap-1.5 mb-2">
                  <button
                    type="button"
                    onClick={() => setIsCertificateMinimized(true)}
                    title="View Arena & Physics Playground"
                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-black/40 hover:bg-black/60 border border-slate-700 text-slate-300 hover:text-white text-xs font-pixel"
                  >
                    <Eye className="w-3.5 h-3.5 text-amber-400" />
                    <span>VIEW ARENA</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDismissCertificate}
                    aria-label="Close certificate"
                    title={wishNumber >= maxWishes ? 'Close & Reset to Wish 1' : 'Close'}
                    className="p-1 rounded-lg bg-black/40 hover:bg-black/60 border border-slate-700 text-slate-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Seal */}
                <div className="flex flex-col items-center text-center pb-3 mb-3 border-b border-slate-700/60">
                  <div
                    className="w-12 h-12 md:w-14 md:h-14 rounded-full p-2 border-2 flex items-center justify-center mb-2 bg-black/60"
                    style={{ borderColor: theme.chamberColors.accentHex }}
                  >
                    {activeCertificate.survived ? (
                      <CheckCircle2 className="w-7 h-7 text-emerald-400" />
                    ) : (
                      <Award className="w-7 h-7" style={{ color: theme.chamberColors.accentHex }} />
                    )}
                  </div>
                  <span className="text-[10px] tracking-widest uppercase font-bold text-slate-400">
                    {customization?.genie?.role || theme.role}
                  </span>
                  <h2 className="text-base md:text-lg font-bold text-slate-100 mt-1 uppercase">
                    {activeCertificate.is_true_ending
                      ? 'TRUE ENDING — CURSE BROKEN!'
                      : activeCertificate.survived
                      ? (activeCertificate.outcome_mode === 'CINEMATIC' ? 'MOVIE MIRACLE — YOU SURVIVED!' : 'WISH GRANTED LITERALLY — YOU SURVIVED!')
                      : 'WISH GRANTED LITERALLY — YOU DIED'}
                  </h2>
                  {activeCertificate.outcome_mode && (
                    <span className={`mt-1.5 text-[10px] px-2.5 py-0.5 rounded-full border font-bold tracking-wider uppercase ${
                      activeCertificate.is_true_ending
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                        : activeCertificate.outcome_mode === 'CINEMATIC'
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : activeCertificate.outcome_mode === 'LETHAL'
                        ? 'bg-rose-500/20 border-rose-500 text-rose-200'
                        : 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    }`}>
                      {activeCertificate.is_true_ending
                        ? '👑 TRUE ENDING'
                        : activeCertificate.outcome_mode === 'CINEMATIC'
                        ? '🎬 10% MOVIE MIRACLE'
                        : activeCertificate.outcome_mode === 'LETHAL'
                        ? '💀 LETHAL PAW'
                        : '⚖️ 80% LITERAL TWIST'}
                    </span>
                  )}
                </div>

                {/* Certificate Details */}
                <div className="space-y-2.5 text-xs font-pixel">
                  <div className="p-2.5 rounded-lg bg-black/40 border border-slate-800 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-slate-400 uppercase text-[10px] block font-bold">WISH COVENANT:</span>
                      <span className="text-sm font-bold text-amber-300 break-words">
                        "{activeCertificate.wishText}"
                      </span>
                    </div>
                    {renderSourceBadge(activeCertificate)}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className={`p-2.5 rounded-lg border ${activeCertificate.survived ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-rose-500/10 border-rose-500/30'}`}>
                      <span className={`uppercase text-[10px] block font-bold ${activeCertificate.survived ? 'text-emerald-400' : 'text-rose-400'}`}>
                        AIRTIGHT SCORE:
                      </span>
                      <span className={`font-bold text-sm ${activeCertificate.survived ? 'text-emerald-300' : 'text-rose-300'}`}>
                        {activeCertificate.loophole_score}/100
                      </span>
                    </div>

                    <div className={`p-2.5 rounded-lg border ${activeCertificate.survived ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-amber-500/10 border-amber-500/30'}`}>
                      <span className={`uppercase text-[10px] block font-bold ${activeCertificate.survived ? 'text-emerald-400' : 'text-amber-400'}`}>
                        VESSEL STATUS:
                      </span>
                      <span className={`font-bold text-xs ${activeCertificate.survived ? 'text-emerald-300' : 'text-amber-300'}`}>
                        {activeCertificate.survived ? (activeCertificate.loophole_score >= 80 ? 'ALIVE & TRIUMPHANT' : 'ALIVE & DUPED') : 'DISARTICULATED'}
                      </span>
                    </div>
                  </div>

                  {activeCertificate.loophole_explanation && (
                    <div className="p-2.5 rounded-lg bg-black/60 border border-slate-800 text-[11px] space-y-1">
                      <span className="text-amber-300 font-bold block">LEGAL EXPLANATION:</span>
                      <p className="text-slate-300 leading-relaxed">{activeCertificate.loophole_explanation}</p>
                    </div>
                  )}

                  <div className="p-2.5 rounded-lg bg-black/70 border border-slate-700/80 text-center">
                    <p className="text-slate-300 italic text-xs">
                      "{activeCertificate.genie_taunt}"
                    </p>
                  </div>
                </div>

                {/* Action Buttons: Continue + Inspect Arena */}
                <div className="mt-4 pt-3 border-t border-slate-700/60 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsCertificateMinimized(true)}
                    className="px-4 py-2 rounded-xl font-pixel text-xs font-bold tracking-wider uppercase transition-all bg-black/50 hover:bg-black/70 border border-slate-700 text-slate-300 hover:text-white"
                  >
                    INSPECT ARENA
                  </button>

                  <button
                    type="button"
                    onClick={handleCertificateContinue}
                    className="px-6 py-2 rounded-xl font-pixel text-xs font-bold tracking-wider uppercase transition-all shadow-lg active:scale-95"
                    style={{
                      backgroundColor: theme.chamberColors.accentHex,
                      color: '#0a0d1b'
                    }}
                  >
                    {activeCertificate.survived
                      ? (wishNumber >= maxWishes ? 'CLAIM VICTORY (NEW RUN)' : `PROCEED TO WISH (${wishNumber + 1}/${maxWishes})`)
                      : 'TRY AGAIN (RESET TO WISH 1)'}
                  </button>
                </div>
              </div>
            </div>
          )
        )}
      </main>

      {/* Settings Modal */}
      {isSettingsModalOpen && (
        <SettingsModal
          settings={settings}
          onUpdateSettings={setSettings}
          onClose={() => setIsSettingsModalOpen(false)}
          theme={theme}
        />
      )}
    </div>
  );
}
