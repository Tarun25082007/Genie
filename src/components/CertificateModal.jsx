// Wish Outcome Certificate Modal & Minimized Pill
import React, { useRef } from 'react';
import { Award, CheckCircle2, Eye, Skull, X } from 'lucide-react';
import { DEFAULT_OLLAMA_MODEL } from '../services/llmDirector';
import { useFocusTrap } from '../hooks/useFocusTrap';

function renderSourceBadge(cert) {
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
}

export default function CertificateModal({
  certificate,
  isMinimized,
  theme,
  genieRole,
  wishNumber,
  maxWishes,
  onMinimize,
  onRestore,
  onContinue,
  onDismiss
}) {
  const modalRef = useRef(null);
  useFocusTrap(modalRef, Boolean(certificate && !isMinimized));

  if (!certificate) return null;

  if (isMinimized) {
    return (
      <div
        key="certificate-pill-wrapper"
        className="absolute bottom-3 inset-x-0 z-50 flex justify-center px-3 pointer-events-none select-none"
      >
        <div
          className="pointer-events-auto flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 rounded-2xl border-2 backdrop-blur-md shadow-2xl animate-in slide-in-from-bottom duration-200 max-w-full"
          style={{
            backgroundColor: theme.chamberColors.bgBottom ? `${theme.chamberColors.bgBottom}ee` : '#0f1325ee',
            borderColor: certificate.survived ? '#10b981' : theme.chamberColors.accentHex,
            boxShadow: `0 0 25px ${certificate.survived ? '#10b98144' : theme.chamberColors.accentHex + '44'}`
          }}
        >
          <div className="flex items-center gap-2 text-xs font-pixel font-bold min-w-0">
            {certificate.survived ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <Skull className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span className={`${certificate.survived ? 'text-emerald-300' : 'text-rose-300'} truncate`}>
              {certificate.survived ? 'WISH SURVIVED!' : 'RAGDOLL SLAIN!'} ({certificate.loophole_score}/100)
            </span>
          </div>

          <button
            type="button"
            aria-label="Open wish outcome certificate"
            onClick={onRestore}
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
            onClick={onDismiss}
            aria-label="Dismiss outcome pill"
            title={wishNumber >= maxWishes ? 'Dismiss & Reset to Wish 1' : 'Dismiss'}
            className="p-1 rounded-lg bg-black/40 hover:bg-black/60 border border-slate-700 text-slate-400 hover:text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      key="certificate-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Wish Outcome Certificate"
      onClick={onMinimize}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm select-none animate-in fade-in zoom-in-95 duration-200"
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border-2 shadow-2xl relative max-h-[88vh] flex flex-col overflow-hidden"
        style={{
          backgroundColor: theme.chamberColors.bgBottom ? `${theme.chamberColors.bgBottom}f6` : '#0f1325f6',
          borderColor: theme.chamberColors.accentHex,
          boxShadow: `0 0 45px ${theme.chamberColors.accentHex}55`
        }}
      >
        {/* Header Controls: View Arena (Minimize) & Close */}
        <div className="shrink-0 flex items-center justify-end gap-1.5 px-5 pt-4 pb-2">
          <button
            type="button"
            onClick={onMinimize}
            title="View Arena & Physics Playground"
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-black/40 hover:bg-black/60 border border-slate-700 text-slate-300 hover:text-white text-xs font-pixel"
          >
            <Eye className="w-3.5 h-3.5 text-amber-400" />
            <span>VIEW ARENA</span>
          </button>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close certificate"
            title={wishNumber >= maxWishes ? 'Close & Reset to Wish 1' : 'Close'}
            className="p-1 rounded-lg bg-black/40 hover:bg-black/60 border border-slate-700 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 md:px-6 pb-3">
          {/* Seal */}
          <div className="flex flex-col items-center text-center pb-3 mb-3 border-b border-slate-700/60">
            <div
              className="w-12 h-12 md:w-14 md:h-14 rounded-full p-2 border-2 flex items-center justify-center mb-2 bg-black/60"
              style={{ borderColor: theme.chamberColors.accentHex }}
            >
              {certificate.survived ? (
                <CheckCircle2 className="w-7 h-7 text-emerald-400" />
              ) : (
                <Award className="w-7 h-7" style={{ color: theme.chamberColors.accentHex }} />
              )}
            </div>
            <span className="text-[10px] tracking-widest uppercase font-bold text-slate-400">
              {genieRole}
            </span>
            <h2 className="text-base md:text-lg font-bold text-slate-100 mt-1 uppercase">
              {certificate.is_true_ending
                ? 'TRUE ENDING — CURSE BROKEN!'
                : certificate.survived
                ? (certificate.outcome_mode === 'CINEMATIC' ? 'MOVIE MIRACLE — YOU SURVIVED!' : 'WISH GRANTED LITERALLY — YOU SURVIVED!')
                : 'WISH GRANTED LITERALLY — YOU DIED'}
            </h2>
            {certificate.outcome_mode && (
              <span className={`mt-1.5 text-[10px] px-2.5 py-0.5 rounded-full border font-bold tracking-wider uppercase ${
                certificate.is_true_ending
                  ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                  : certificate.outcome_mode === 'CINEMATIC'
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                  : certificate.outcome_mode === 'LETHAL'
                  ? 'bg-rose-500/20 border-rose-500 text-rose-200'
                  : 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
              }`}>
                {certificate.is_true_ending
                  ? '👑 TRUE ENDING'
                  : certificate.outcome_mode === 'CINEMATIC'
                  ? '🎬 MOVIE MIRACLE'
                  : certificate.outcome_mode === 'LETHAL'
                  ? '💀 LETHAL PAW'
                  : '⚖️ LITERAL TWIST'}
              </span>
            )}
          </div>

          {/* Certificate Details */}
          <div className="space-y-2.5 text-xs font-pixel">
            <div className="p-2.5 rounded-lg bg-black/40 border border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-slate-400 uppercase text-[10px] block font-bold">WISH COVENANT:</span>
                <span className="text-sm font-bold text-amber-300 break-words">
                  "{certificate.wishText}"
                </span>
              </div>
              {renderSourceBadge(certificate)}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className={`p-2.5 rounded-lg border ${certificate.survived ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-rose-500/10 border-rose-500/30'}`}>
                <span className={`uppercase text-[10px] block font-bold ${certificate.survived ? 'text-emerald-400' : 'text-rose-400'}`}>
                  AIRTIGHT SCORE:
                </span>
                <span className={`font-bold text-sm ${certificate.survived ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {certificate.loophole_score}/100
                </span>
              </div>

              <div className={`p-2.5 rounded-lg border ${certificate.survived ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-amber-500/10 border-amber-500/30'}`}>
                <span className={`uppercase text-[10px] block font-bold ${certificate.survived ? 'text-emerald-400' : 'text-amber-400'}`}>
                  VESSEL STATUS:
                </span>
                <span className={`font-bold text-xs ${certificate.survived ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {certificate.survived ? (certificate.loophole_score >= 80 ? 'ALIVE & TRIUMPHANT' : 'ALIVE & DUPED') : 'DISARTICULATED'}
                </span>
              </div>
            </div>

            {certificate.loophole_explanation && (
              <div className="p-2.5 rounded-lg bg-black/60 border border-slate-800 text-[11px] space-y-1">
                <span className="text-amber-300 font-bold block">LEGAL EXPLANATION:</span>
                <p className="text-slate-300 leading-relaxed">{certificate.loophole_explanation}</p>
              </div>
            )}

            <div className="p-2.5 rounded-lg bg-black/70 border border-slate-700/80 text-center">
              <p className="text-slate-300 italic text-xs">
                "{certificate.genie_taunt}"
              </p>
            </div>
          </div>
        </div>

        {/* Pinned Footer Action Button */}
        <div className="shrink-0 px-5 md:px-6 py-3.5 border-t border-slate-700/60 bg-black/25 flex items-center justify-center">
          <button
            type="button"
            onClick={onContinue}
            className="px-6 py-2 rounded-xl font-pixel text-xs font-bold tracking-wider uppercase transition-all shadow-lg active:scale-95"
            style={{
              backgroundColor: theme.chamberColors.accentHex,
              color: '#0a0d1b'
            }}
          >
            {certificate.survived
              ? (wishNumber >= maxWishes ? 'CLAIM VICTORY (NEW RUN)' : `PROCEED TO WISH (${wishNumber + 1}/${maxWishes})`)
              : 'TRY AGAIN (RESET TO WISH 1)'}
          </button>
        </div>
      </div>
    </div>
  );
}
