// Akinator-Style Typewriter Dialogue with Synced Voice Blips, Loophole Meter & Non-Obstructive HUD
import React, { useState, useEffect, useRef } from 'react';
import { audioSynth } from '../engine/audioSynth';
import { safeGetItem, safeSetItem } from '../utils/safeStorage';
import {
  ShieldAlert,
  Scale,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Minimize2,
  Maximize2,
  X,
  Compass,
  MessageSquare,
  History
} from 'lucide-react';

export default function DialogueBox({
  dialogue,
  theme,
  voiceBaseFreq: propVoiceBaseFreq,
  onDismiss,
  isExecuting = false,
  suppressAutoExpand = false,
  resetTrigger = 0,
  wishHistory = []
}) {
  const [displayedText, setDisplayedText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showLegalBreakdown, setShowLegalBreakdown] = useState(false);
  const [showWishLog, setShowWishLog] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [positionMode, setPositionMode] = useState(() => {
    return safeGetItem('genie_dialogue_pos') || 'top-right';
  });

  const typingTimerRef = useRef(null);

  const speaker = dialogue?.speaker || 'The Genie';
  const shortSpeaker = speaker.replace(/\s*\([^)]*\)\s*/g, '').trim() || speaker;
  const fullText = dialogue?.text || '';
  const rawScore = Number(dialogue?.loopholeScore);
  const loopholeScore = Number.isFinite(rawScore) ? Math.max(0, Math.min(100, rawScore)) : 95;
  const loopholeExplanation = dialogue?.loopholeExplanation || '';
  const survived = dialogue?.survived ?? (loopholeScore >= 50);
  const rawPitch = Number(dialogue?.voicePitch);
  const voicePitch = Number.isFinite(rawPitch) ? Math.max(0.5, Math.min(1.8, rawPitch)) : 1.0;
  const rawBaseFreq = Number(dialogue?.voiceBaseFreq ?? propVoiceBaseFreq ?? theme?.voiceBaseFreq ?? 130);
  const voiceBaseFreq = Number.isFinite(rawBaseFreq) ? Math.max(40, Math.min(600, rawBaseFreq)) : 130;

  // Collapse legal ruling & history drawers whenever sandbox resets or dialogue changes
  useEffect(() => {
    setShowLegalBreakdown(false);
    setShowWishLog(false);
    if (resetTrigger > 0) {
      setIsMinimized(false);
    }
  }, [resetTrigger, fullText, loopholeExplanation]);

  // Auto-collapse and minimize dialogue during active choreography execution
  // so the player gets a 100% unobstructed view of the physics slapstick and animations
  useEffect(() => {
    if (isExecuting || suppressAutoExpand) {
      setShowLegalBreakdown(false);
      setShowWishLog(false);
      setIsMinimized(true);
    } else if (dialogue) {
      setIsMinimized(false);
    }
  }, [isExecuting, suppressAutoExpand, dialogue]);

  useEffect(() => {
    if (!fullText) {
      setDisplayedText('');
      setIsTyping(false);
      return;
    }

    setDisplayedText('');
    setIsTyping(true);
    let charIdx = 0;

    if (typingTimerRef.current) clearInterval(typingTimerRef.current);

    typingTimerRef.current = setInterval(() => {
      charIdx++;
      setDisplayedText(fullText.substring(0, charIdx));

      if (charIdx % 2 === 0 && charIdx < fullText.length) {
        audioSynth.playVoiceBlip(voiceBaseFreq * voicePitch, charIdx);
      }

      if (charIdx >= fullText.length) {
        clearInterval(typingTimerRef.current);
        setIsTyping(false);
      }
    }, 22);

    return () => {
      if (typingTimerRef.current) clearInterval(typingTimerRef.current);
    };
  }, [fullText, voicePitch, voiceBaseFreq]);

  const handleClick = () => {
    if (isTyping) {
      if (typingTimerRef.current) clearInterval(typingTimerRef.current);
      setDisplayedText(fullText);
      setIsTyping(false);
    }
  };

  const cyclePosition = (e) => {
    e?.stopPropagation();
    const modes = ['top-right', 'top-center', 'bottom-right'];
    const current = positionMode === 'bottom' ? 'bottom-right' : positionMode;
    const nextIdx = (modes.indexOf(current) + 1) % modes.length;
    const nextMode = modes[nextIdx];
    setPositionMode(nextMode);
    safeSetItem('genie_dialogue_pos', nextMode);
  };

  if (!dialogue || !fullText) return null;

  const scoreColor = !survived
    ? '#ef4444'
    : loopholeScore >= 65
    ? '#10b981'
    : '#f59e0b';

  // Coordinate classes based on user position preference (no left/right transition jitter!)
  const resolvedPosMode = positionMode === 'bottom' ? 'bottom-right' : positionMode;
  const positionClasses = isMinimized
    ? 'top-2.5 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-sm md:max-w-md'
    : ({
        'top-right': 'top-2.5 right-3 md:right-4 w-[calc(100%-1.5rem)] max-w-sm lg:max-w-[400px]',
        'top-center': 'top-2.5 left-1/2 -translate-x-1/2 w-[calc(100%-1.5rem)] max-w-md lg:max-w-lg',
        'bottom-right': 'bottom-2.5 right-3 md:right-4 w-[calc(100%-1.5rem)] max-w-[300px] sm:max-w-[330px] lg:max-w-[390px]'
      }[resolvedPosMode] || 'top-2.5 right-3 md:right-4 w-[calc(100%-1.5rem)] max-w-sm lg:max-w-[400px]');

  // Minimized Compact Pill Mode (no nested <button> controls)
  if (isMinimized) {
    return (
      <div
        className={`absolute ${positionClasses} z-30 select-none animate-in fade-in`}
      >
        <div
          className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border-2 backdrop-blur-md shadow-2xl transition-opacity"
          style={{
            backgroundColor: theme?.chamberColors?.bgBottom
              ? `${theme.chamberColors.bgBottom}dd`
              : 'rgba(15, 19, 37, 0.88)',
            borderColor: theme?.chamberColors?.accentHex || '#ffd166',
            boxShadow: `0 0 20px ${theme?.chamberColors?.accentHex ? theme.chamberColors.accentHex + '40' : 'rgba(255,209,102,0.25)'}`
          }}
        >
          <button
            type="button"
            onClick={() => setIsMinimized(false)}
            aria-label={`Expand dialogue from ${shortSpeaker}`}
            className="flex-1 min-w-0 flex items-center gap-1.5 text-left hover:brightness-110 transition-all overflow-hidden"
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" style={{ color: theme?.chamberColors?.accentHex || '#ffd166' }} />
            <span
              className="font-pixel text-[10px] font-bold uppercase shrink-0 whitespace-nowrap"
              style={{ color: theme?.chamberColors?.accentHex || '#ffd166' }}
            >
              {shortSpeaker}:
            </span>
            <span className="font-pixel text-[10px] text-slate-200 min-w-0 truncate">
              {(() => {
                const clean = displayedText.replace(/^["']+|["']+$/g, '');
                return clean.length > 42 ? `"${clean.slice(0, 42)}..."` : `"${clean}"`;
              })()}
            </span>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMinimized(false);
              }}
              aria-label="Expand dialogue"
              title="Expand Dialogue"
              className="p-1 rounded bg-black/40 hover:bg-black/60 text-slate-300 hover:text-white"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
            {onDismiss && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDismiss();
                }}
                aria-label="Dismiss dialogue"
                title="Dismiss"
                className="p-1 rounded bg-black/40 hover:bg-black/60 text-slate-300 hover:text-white"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Full Non-Obstructive Floating Dialogue Card
  return (
    <div
      onClick={handleClick}
      className={`absolute ${positionClasses} max-h-[calc(100%-1.25rem)] z-30 select-none flex flex-col`}
    >
      <div
        className="p-2.5 md:p-3 rounded-2xl shadow-2xl border-2 backdrop-blur-md transition-all relative overflow-x-hidden overflow-y-auto max-h-full"
        style={{
          backgroundColor: theme?.chamberColors?.bgBottom
            ? `${theme.chamberColors.bgBottom}${isExecuting ? 'd0' : 'e8'}`
            : isExecuting ? 'rgba(15, 19, 37, 0.82)' : 'rgba(15, 19, 37, 0.94)',
          borderColor: theme?.chamberColors?.accentHex || '#ffd166',
          boxShadow: `0 0 26px ${theme?.chamberColors?.accentHex ? theme.chamberColors.accentHex + '33' : 'rgba(255,209,102,0.2)'}`
        }}
      >
        {/* Subtle accent corner glow */}
        <div
          className="absolute -top-10 -right-10 w-24 h-24 rounded-full blur-2xl pointer-events-none opacity-20"
          style={{ backgroundColor: theme?.chamberColors?.accentHex || '#ffd166' }}
        />

        {/* Header Row 1: Speaker Badge (unclipped) + Action Controls */}
        <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
          <span
            className="font-pixel text-[10px] font-bold tracking-wider uppercase px-1.5 py-0.5 rounded bg-black/60 border shrink-0 whitespace-nowrap"
            style={{
              color: theme?.chamberColors?.accentHex || '#ffd166',
              borderColor: theme?.chamberColors?.accentHex || '#ffd166'
            }}
            title={speaker}
          >
            {shortSpeaker}
          </span>

          {/* Action Icons: Legal Toggle, Pact Log Toggle, Position Switcher, Minimize, Close */}
          <div className="flex items-center gap-1 shrink-0 ml-auto">
            {Array.isArray(wishHistory) && wishHistory.length > 0 && (
              <button
                type="button"
                aria-label={showWishLog ? 'Hide wish history log' : 'View wish history log'}
                aria-expanded={showWishLog}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowWishLog((prev) => !prev);
                  setShowLegalBreakdown(false);
                }}
                title="View Pact Log (previous wishes in this run)"
                className="flex items-center gap-1 text-[9px] font-pixel text-slate-300 hover:text-white bg-slate-800/80 px-1.5 py-0.5 rounded border border-slate-700 transition-colors"
              >
                <History className="w-3 h-3 text-cyan-400 shrink-0" />
                <span className="hidden md:inline">LOG</span>
                <span>({wishHistory.length})</span>
              </button>
            )}

            {loopholeExplanation && (
              <button
                type="button"
                aria-label={showLegalBreakdown ? 'Hide legal ruling' : 'View legal ruling'}
                aria-expanded={showLegalBreakdown}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowLegalBreakdown((prev) => !prev);
                  setShowWishLog(false);
                }}
                title={showLegalBreakdown ? 'Hide Legal Ruling' : 'View Legal Ruling'}
                className="flex items-center gap-1 text-[9px] font-pixel text-slate-300 hover:text-white bg-slate-800/80 px-1.5 py-0.5 rounded border border-slate-700 transition-colors"
              >
                <Scale className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="hidden md:inline">RULING</span>
                {showLegalBreakdown ? (
                  <ChevronUp className="w-3 h-3 shrink-0" />
                ) : (
                  <ChevronDown className="w-3 h-3 shrink-0" />
                )}
              </button>
            )}

            {/* Cycle Position Button */}
            <button
              type="button"
              onClick={cyclePosition}
              aria-label={`Cycle dialogue dock position (${resolvedPosMode})`}
              title={`Dock Position: ${resolvedPosMode.toUpperCase()} (Click to cycle)`}
              className="p-1 rounded bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition-colors"
            >
              <Compass className="w-3 h-3" />
            </button>

            {/* Minimize to Pill Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMinimized(true);
              }}
              aria-label="Minimize dialogue"
              title="Minimize Dialogue"
              className="p-1 rounded bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition-colors"
            >
              <Minimize2 className="w-3 h-3" />
            </button>

            {/* Dismiss Button */}
            {onDismiss && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDismiss();
                }}
                aria-label="Dismiss dialogue"
                title="Dismiss Dialogue"
                className="p-1 rounded bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Status Row 2: Compact Airtight Score + Visual Progress Bar */}
        <div className="flex items-center gap-2 mb-2 pb-1.5 border-b border-slate-700/60">
          <div
            className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-pixel font-bold bg-black/40 border shrink-0 whitespace-nowrap"
            style={{ color: scoreColor, borderColor: scoreColor + '66' }}
            title="Cosmic loophole & airtightness rating"
          >
            {survived ? (
              <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
            ) : (
              <ShieldAlert className="w-2.5 h-2.5 text-rose-400 shrink-0" />
            )}
            <span>AIRTIGHT: {loopholeScore}/100</span>
          </div>
          <div className="flex-1 min-w-[2.5rem] h-1.5 bg-black/60 rounded-full overflow-hidden border border-slate-800">
            <div
              className="h-full transition-all duration-500 rounded-full"
              style={{
                width: `${Math.max(0, Math.min(100, Number(loopholeScore) || 0))}%`,
                backgroundColor: scoreColor,
                boxShadow: `0 0 8px ${scoreColor}`
              }}
            />
          </div>
        </div>

        {/* Main Dialogue Text */}
        <p className="font-pixel text-[11px] leading-relaxed text-slate-100 min-h-[32px]">
          {displayedText}
          {isTyping && <span className="inline-block w-1.5 h-3 bg-amber-400 ml-1 animate-pulse" />}
        </p>
        {isTyping && (
          <div className="mt-1 flex justify-end">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleClick();
              }}
              aria-label="Skip typing animation"
              className="text-[9px] font-pixel px-1.5 py-0.5 rounded bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition-colors"
            >
              SKIP
            </button>
          </div>
        )}

        {/* Legal Explanation Drawer */}
        {showLegalBreakdown && loopholeExplanation && (
          <div className="mt-2.5 pt-2 border-t border-slate-700/60 bg-black/60 p-2.5 rounded-xl border border-slate-800 text-xs font-pixel space-y-1 animate-in fade-in duration-200">
            <span className="text-amber-300 font-bold uppercase text-[10px] block">
              LEGAL & PHYSICAL POST-MORTEM:
            </span>
            <p className="text-slate-300 text-[11px] leading-relaxed">{loopholeExplanation}</p>
          </div>
        )}

        {/* Run Wish History / Pact Log Drawer */}
        {showWishLog && Array.isArray(wishHistory) && wishHistory.length > 0 && (
          <div className="mt-2.5 pt-2 border-t border-slate-700/60 bg-black/65 p-2.5 rounded-xl border border-slate-800 text-[10px] font-pixel space-y-1.5 max-h-36 overflow-y-auto animate-in fade-in duration-200">
            <span className="text-cyan-300 font-bold uppercase block">
              PACT LOG (THIS RUN):
            </span>
            {wishHistory.map((entry) => (
              <div key={entry.wishNumber} className="p-1.5 rounded-lg bg-black/45 border border-slate-800/80 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-amber-300 font-bold truncate">
                    #{entry.wishNumber}: "{entry.wishText}"
                  </span>
                  <span className={entry.survived ? 'text-emerald-400 shrink-0' : 'text-rose-400 shrink-0'}>
                    {entry.survived ? `✓ ${entry.loopholeScore}` : `✗ ${entry.loopholeScore}`}
                  </span>
                </div>
                {entry.loopholeExplanation && (
                  <p className="text-slate-400 text-[10px] leading-snug">{entry.loopholeExplanation}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
