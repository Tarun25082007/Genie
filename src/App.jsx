// Main Application Shell & Master Orchestrator for GENIE: The 2D Literal Monkey's Paw Sandbox
import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import GameCanvas from './components/GameCanvas';
import DialogueBox from './components/DialogueBox';
import WishInputBar from './components/WishInputBar';
import SettingsModal from './components/SettingsModal';
import CertificateModal from './components/CertificateModal';
import { CLASSIC_THEME, DEFAULT_CUSTOMIZATION, resolveDefaultGenieCustomization } from './data/themes';
import { audioSynth } from './engine/audioSynth';
import { choreographyRunner } from './engine/choreographyRunner';
import { vfxSystem } from './engine/vfxSystem';
import { interpretWishWithDirector, DEFAULT_OLLAMA_MODEL } from './services/llmDirector';
import { safeSetItem } from './utils/safeStorage';
import { loadInitialSettings } from './utils/settingsStorage';
import {
  Settings as SettingsIcon,
  RotateCcw,
  Volume2,
  VolumeX,
  CheckCircle2,
  Cpu,
  Zap,
  Key
} from 'lucide-react';

const FIXED_MAX_WISHES = 3;

export default function App() {
  const [customization] = useState(() => ({
    player: { ...DEFAULT_CUSTOMIZATION.player },
    genie: { ...resolveDefaultGenieCustomization(CLASSIC_THEME), maxWishes: FIXED_MAX_WISHES }
  }));

  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  const theme = CLASSIC_THEME;
  const maxWishes = FIXED_MAX_WISHES;
  const activeVoiceBaseFreq = customization?.genie?.voiceBaseFreq || theme.genieDefaults?.voiceBaseFreq || 135;

  // Dialogue & Choreography state
  const [currentDialogue, setCurrentDialogue] = useState(() => ({
    speaker: customization?.genie?.name || theme.name,
    text: customization?.genie?.introDialogue || theme.introDialogue,
    loopholeScore: 100,
    loopholeExplanation: 'State your wish carefully... or your vessel will be harvested.',
    voicePitch: 1.0,
    voiceBaseFreq: activeVoiceBaseFreq,
    survived: true
  }));
  const [isExecuting, setIsExecuting] = useState(false);
  const [activeCertificate, setActiveCertificate] = useState(null);
  const [isCertificateMinimized, setIsCertificateMinimized] = useState(false);
  const [wishNumber, setWishNumber] = useState(1);
  const [survivedWishesCount, setSurvivedWishesCount] = useState(0);
  const [wishHistory, setWishHistory] = useState([]);
  const [resetTrigger, setResetTrigger] = useState(0);
  const [executionStageLabel, setExecutionStageLabel] = useState('');
  const [executionElapsedSec, setExecutionElapsedSec] = useState(0);
  const [isWaitingForLlm, setIsWaitingForLlm] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const victoryTimeoutRef = useRef(null);
  const lastRunOutcomeRef = useRef(null);
  const pendingPreviousCertificateRef = useRef(null);
  const audioUnlockedRef = useRef(false);
  const wishRequestIdRef = useRef(0);
  const wishAbortControllerRef = useRef(null);

  const [settings, setSettings] = useState(loadInitialSettings);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Track elapsed seconds while waiting on the LLM Director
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

  const restorePendingPreviousCertificate = () => {
    const prevCert = pendingPreviousCertificateRef.current;
    if (!prevCert) return;
    pendingPreviousCertificateRef.current = null;
    setActiveCertificate(prevCert.certificate);
    setIsCertificateMinimized(prevCert.isMinimized);
  };

  const handleCancelWish = () => {
    if (!isWaitingForLlm) return;
    cancelPendingWishRequest();
    audioSynth.playButton();
    setIsWaitingForLlm(false);
    setExecutionStageLabel('');
    setIsExecuting(false);
    restorePendingPreviousCertificate();
    setLiveAnnouncement('Wish request cancelled.');
    setCurrentDialogue({
      speaker: customization?.genie?.name || theme.name,
      text: 'Wish cancelled. Open Settings (top-right) to switch between Local Model, Groq Cloud, or Gemini Cloud.',
      loopholeScore: 100,
      loopholeExplanation: 'Request cancelled by player.',
      voicePitch: 1.0,
      voiceBaseFreq: activeVoiceBaseFreq,
      survived: true
    });
  };

  useEffect(() => {
    return () => {
      cancelPendingWishRequest();
      if (victoryTimeoutRef.current) {
        clearTimeout(victoryTimeoutRef.current);
      }
    };
  }, []);

  // Audio start on first interaction
  useEffect(() => {
    if (audioUnlockedRef.current || (audioSynth.ctx && audioSynth.ctx.state === 'running')) {
      audioUnlockedRef.current = true;
      audioSynth.unlock();
      audioSynth.startAmbientMusic();
      return () => {
        audioSynth.stopAmbientMusic();
      };
    }

    const handleFirstInteraction = () => {
      audioUnlockedRef.current = true;
      audioSynth.unlock();
      audioSynth.startAmbientMusic();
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

  // Detect missing cloud key(s) for compact first-run onboarding banner
  const activeStage2Provider = settings.credentials?.stage2Provider || (
    settings.credentials?.ollamaStage2Mode === 'hybrid_groq'
      ? 'groq'
      : settings.credentials?.ollamaStage2Mode === 'hybrid_gemini'
      ? 'gemini'
      : settings.provider
  );
  const needsGroqSetup =
    (settings.provider === 'groq' || activeStage2Provider === 'groq') &&
    !String(settings.credentials?.groqApiKey || (settings.provider === 'groq' ? settings.credentials?.apiKey : '') || '').trim();
  const needsGeminiSetup =
    (settings.provider === 'gemini' || activeStage2Provider === 'gemini') &&
    !String(settings.credentials?.geminiApiKey || (settings.provider === 'gemini' ? settings.credentials?.apiKey : '') || '').trim();
  const needsFirstRunSetup = needsGroqSetup || needsGeminiSetup;

  // Wish Submission Handler
  const handleMakeWish = async (wishText) => {
    if (isExecuting) return;

    clearVictoryTimeout();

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
    setLiveAnnouncement(`Submitting wish ${effectiveWishNumber} of ${maxWishes}.`);
    pendingPreviousCertificateRef.current = activeCertificate
      ? { certificate: activeCertificate, isMinimized: isCertificateMinimized }
      : null;
    setActiveCertificate(null);
    setIsCertificateMinimized(false);
    vfxSystem.spawnEmote(480, 400, 'QUESTION');

    const weakName = settings.credentials?.ollamaWeakModel || DEFAULT_OLLAMA_MODEL;
    const isHybridGroq = settings.credentials?.ollamaStage2Mode === 'hybrid_groq';
    const isHybridGemini = settings.credentials?.ollamaStage2Mode === 'hybrid_gemini';
    const stage2Provider = settings.credentials?.stage2Provider || (
      isHybridGroq ? 'groq' : isHybridGemini ? 'gemini' : (settings.provider === 'groq' || settings.provider === 'gemini' ? settings.provider : 'ollama_weak')
    );
    const stage1LabelName = settings.provider === 'groq'
      ? 'Groq Cloud'
      : settings.provider === 'gemini'
      ? 'Gemini Cloud'
      : `${weakName} (no-think)`;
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

    try {
      const scenario = await interpretWishWithDirector(
        wishText,
        settings.provider,
        {
          ...settings.credentials,
          wishHistory: shouldResetRunState ? [] : wishHistory,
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
        pendingPreviousCertificateRef.current = null;
        if (shouldResetRunState) {
          setWishNumber(1);
          setSurvivedWishesCount(0);
          setWishHistory([]);
        } else if (shouldAdvanceWishNumber) {
          setWishNumber(effectiveWishNumber);
        }
        lastRunOutcomeRef.current = null;

        choreographyRunner.startScenario(
          {
            ...scenario,
            voice_base_freq: activeVoiceBaseFreq
          },
          { suppressInitialDialogue: true }
        );
        setCurrentDialogue({
          speaker: customization?.genie?.name || theme.name,
          text: scenario.opening_line || scenario.genie_taunt,
          loopholeScore: scenario.loophole_score,
          loopholeExplanation: 'Watch closely...',
          voicePitch: scenario.voice_pitch || 1.0,
          voiceBaseFreq: activeVoiceBaseFreq,
          survived: scenario.survived
        });
        setLiveAnnouncement('Wish sealed. Executing scene.');
        vfxSystem.spawnFloatingText(480, 360, '✨ WISH SEALED!', '#a855f7', 16);
      } else {
        restorePendingPreviousCertificate();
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
      setLiveAnnouncement(`Director error: ${errMsg}`);
      setCurrentDialogue({
        speaker: 'LLM Director Error',
        text: `Could not generate runtime wish via ${providerLabel}: ${errMsg}`,
        loopholeScore: 0,
        loopholeExplanation: `Action required: ${errMsg} Open Settings (gear icon) to verify your Ollama server, model, or cloud API key and try again.`,
        voicePitch: 0.75,
        survived: false
      });
      vfxSystem.spawnFloatingText(480, 360, '⚠️ DIRECTOR ERROR!', '#ef4444', 16);
      restorePendingPreviousCertificate();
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

    const speakerName = customization?.genie?.name || theme.name;
    const isTrueEnding = Boolean(scenario.is_true_ending);
    const aftermathText = scenario.aftermath_line || scenario.genie_taunt || scenario.loophole_explanation || '';

    if (typeof audioSynth.playOutcomeCue === 'function') {
      audioSynth.playOutcomeCue(scenario.outcome_mode, scenario.survived, isTrueEnding);
    }

    setLiveAnnouncement(
      isTrueEnding
        ? 'True ending unlocked! You outsmarted the third wish.'
        : scenario.survived
        ? `Wish survived with airtight score ${scenario.loophole_score} out of 100.`
        : `Wish twisted fatally with airtight score ${scenario.loophole_score} out of 100.`
    );

    setWishHistory((prev) => [
      ...prev.filter((entry) => entry.wishNumber !== wishNumber),
      {
        wishNumber,
        wishText: scenario.wishText,
        survived: Boolean(scenario.survived),
        outcomeMode: scenario.outcome_mode || (scenario.survived ? 'LITERAL' : 'LETHAL'),
        isTrueEnding,
        loopholeScore: scenario.loophole_score,
        loopholeExplanation: scenario.loophole_explanation || '',
        propName: scenario.custom_prop?.name || '',
        verbsUsed: [...new Set((scenario.choreography_timeline || []).map((s) => s?.verb).filter(Boolean))]
      }
    ].slice(-maxWishes));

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

      if (wishNumber >= maxWishes) {
        const reducedMotion =
          typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!reducedMotion) {
          confetti({
            particleCount: isTrueEnding ? 240 : 160,
            spread: isTrueEnding ? 100 : 80,
            origin: { y: 0.5 }
          });
        }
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
    pendingPreviousCertificateRef.current = null;
    audioSynth.playButton();
    choreographyRunner.reset();
    setActiveCertificate(null);
    setIsCertificateMinimized(false);
    setIsExecuting(false);
    setIsWaitingForLlm(false);
    setExecutionStageLabel('');
    setWishNumber(1);
    setSurvivedWishesCount(0);
    setWishHistory([]);
    setLiveAnnouncement('Sandbox reset to wish 1.');
    setCurrentDialogue({
      speaker: customization?.genie?.name || theme.name,
      text: customization?.genie?.introDialogue || theme.introDialogue,
      loopholeScore: 100,
      loopholeExplanation: 'State your wish carefully... or your vessel will be harvested.',
      voicePitch: 1.0,
      survived: true
    });
    setResetTrigger((prev) => prev + 1);
  };

  const handleOpenSettings = () => {
    audioSynth.playButton();
    setIsSettingsModalOpen(true);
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
      setWishHistory([]);
    }

    setCurrentDialogue({
      speaker: customization?.genie?.name || theme.name,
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
    if (activeCertificate && !activeCertificate.survived) {
      lastRunOutcomeRef.current = null;
      setWishNumber(1);
      setSurvivedWishesCount(0);
      setWishHistory([]);
    }
    setActiveCertificate(null);
    setIsCertificateMinimized(false);
  };

  const weakModelDisplay = settings.credentials?.ollamaWeakModel || DEFAULT_OLLAMA_MODEL;

  return (
    <div
      className="relative w-screen h-screen overflow-hidden text-slate-100 flex flex-col font-pixel select-none"
      style={{
        background: `radial-gradient(ellipse at 50% 45%, ${theme.chamberColors.bgTop || '#1b1433'} 0%, #090b16 70%, #04050b 100%)`
      }}
    >
      {/* Screen-reader live region for wish progress and outcomes */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* TOP HUD BAR & CONTROLS */}
      <header className="relative z-30 shrink-0 flex items-center justify-between gap-2 px-3 md:px-5 py-2 bg-black/75 backdrop-blur-md border-b border-slate-800/90">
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

        <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
          {survivedWishesCount > 0 && (
            <span
              title={`Consecutive wishes survived in current run: ${survivedWishesCount}/${maxWishes}`}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-bold shrink-0"
            >
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              <span className="hidden sm:inline">STREAK </span>
              <span>{survivedWishesCount}/{maxWishes}</span>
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
            onClick={handleOpenSettings}
            aria-label={`Active model: ${settings.provider} — open settings`}
            title={`Active Model: ${settings.provider === 'ollama_weak' ? `Local Model (${weakModelDisplay})` : settings.provider}. Click to open Settings.`}
            className={`flex items-center gap-1.5 px-2 md:px-2.5 py-1.5 rounded-xl border text-[10px] font-bold tracking-wider transition-all shadow-sm ${
              settings.provider === 'ollama_weak'
                ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-500/50 text-emerald-300'
                : 'bg-indigo-500/20 hover:bg-indigo-500/30 border-indigo-500/50 text-indigo-300'
            }`}
          >
            {settings.provider === 'ollama_weak' ? (
              <>
                <Zap className="w-3.5 h-3.5 text-emerald-400" />
                <span className="sm:hidden">LOCAL</span>
                <span className="hidden sm:inline">LOCAL MODEL</span>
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
            onClick={handleOpenSettings}
            aria-label="LLM Router & Audio Settings"
            title="LLM Router & Audio Settings"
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

      {/* First-Run Setup Onboarding Banner (shown only when an active cloud provider lacks an API key) */}
      {needsFirstRunSetup && !isSettingsModalOpen && (
        <div
          role="region"
          aria-label="AI Provider Setup Notice"
          className="relative z-30 shrink-0 px-3 md:px-5 py-1.5 bg-amber-500/15 border-b border-amber-500/40 flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px]"
        >
          <span className="flex items-center gap-1.5 text-amber-200 min-w-0">
            <Key className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              Add a free{' '}
              <strong>
                {needsGroqSetup && needsGeminiSetup ? 'Groq & Gemini' : needsGroqSetup ? 'Groq' : 'Gemini'}
              </strong>{' '}
              API key or switch to local Ollama to start making wishes.
            </span>
          </span>
          <button
            type="button"
            onClick={handleOpenSettings}
            className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold uppercase tracking-wider text-[10px] transition-colors"
          >
            Configure AI
          </button>
        </div>
      )}

      {/* MAIN VIEWPORT: DUAL-LAYER 960x540 CANVAS */}
      <main className="flex-1 min-h-0 w-full relative flex items-center justify-center overflow-hidden">
        <GameCanvas
          theme={theme}
          settings={settings}
          customization={customization}
          onDialogueUpdate={setCurrentDialogue}
          onWishCompleted={handleWishCompleted}
          resetTrigger={resetTrigger}
        />

        <DialogueBox
          dialogue={currentDialogue}
          theme={theme}
          voiceBaseFreq={activeVoiceBaseFreq}
          onDismiss={() => setCurrentDialogue(null)}
          isExecuting={isExecuting}
          suppressAutoExpand={Boolean(activeCertificate && !isCertificateMinimized)}
          resetTrigger={resetTrigger}
          wishHistory={wishHistory}
        />

        <CertificateModal
          certificate={activeCertificate}
          isMinimized={isCertificateMinimized}
          theme={theme}
          genieRole={customization?.genie?.role || theme.role}
          wishNumber={wishNumber}
          maxWishes={maxWishes}
          onMinimize={() => setIsCertificateMinimized(true)}
          onRestore={() => setIsCertificateMinimized(false)}
          onContinue={handleCertificateContinue}
          onDismiss={handleDismissCertificate}
        />
      </main>

      {/* Bottom Wish Input Bar Dock */}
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
