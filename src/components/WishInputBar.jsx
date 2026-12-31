// Freeform Wish Input + Wish Orb Counter + Action Controls
import React, { useState } from 'react';
import { audioSynth } from '../engine/audioSynth';
import { Send, RotateCcw, Sparkles, CircleDot, X } from 'lucide-react';

export default function WishInputBar({
  onMakeWish,
  onResetSandbox,
  isExecuting,
  executionLabel = '',
  onCancelWish,
  theme,
  wishNumber = 1,
  maxWishes = 3
}) {
  const [wishInput, setWishInput] = useState('');

  const handleSubmit = (e) => {
    e?.preventDefault();
    const clean = wishInput.trim();
    if (!clean || isExecuting) return;

    audioSynth.playButton();
    onMakeWish(clean);
    setWishInput('');
  };

  const isFinalWish = wishNumber >= maxWishes;
  const remainingOrbs = Math.max(0, maxWishes - (wishNumber - 1));
  const accentHex = isFinalWish ? '#f43f5e' : (theme?.chamberColors?.accentHex || '#ffd166');

  return (
    <div
      className="relative z-40 shrink-0 w-full px-3 sm:px-5 py-2.5 border-t border-slate-800/90 bg-black/75 backdrop-blur-md flex justify-center select-none transition-all duration-300"
    >
      {/* Main Bar: Input + Orb Counter + Grant + Reset Controls */}
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-4xl flex items-center gap-1.5 sm:gap-2 p-1.5 sm:p-2 rounded-2xl border-2 backdrop-blur-md shadow-2xl transition-all"
        style={{
          backgroundColor: theme?.chamberColors?.bgBottom
            ? `${theme.chamberColors.bgBottom}${isExecuting ? 'cc' : 'f2'}`
            : isExecuting ? 'rgba(15, 19, 37, 0.80)' : '#0f1325f2',
          borderColor: theme?.chamberColors?.accentHex || '#ffd166',
          boxShadow: `0 0 20px ${theme?.chamberColors?.accentHex ? theme.chamberColors.accentHex + '33' : 'rgba(255,209,102,0.2)'}`
        }}
      >
        {/* Wish Orb Counter Badge */}
        <div
          className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-black/70 border shrink-0 transition-colors ${
            isFinalWish ? 'border-rose-500/70 shadow-[0_0_12px_rgba(244,63,94,0.35)]' : 'border-slate-700/80'
          }`}
          title={isFinalWish ? `Final Wish (${wishNumber}/${maxWishes}) — Tread carefully!` : `Wish ${wishNumber} of ${maxWishes} (${remainingOrbs} remaining)`}
        >
          <Sparkles className={`w-3.5 h-3.5 shrink-0 ${isFinalWish ? 'animate-pulse' : ''}`} style={{ color: accentHex }} />
          <div className="flex gap-1 items-center">
            <div className="hidden sm:flex gap-1 items-center">
              {Array.from({ length: maxWishes }).map((_, i) => (
                <CircleDot
                  key={i}
                  className="w-3 h-3 transition-all"
                  style={{
                    color: i < remainingOrbs ? accentHex : '#475569',
                    opacity: i < remainingOrbs ? 1 : 0.35
                  }}
                />
              ))}
            </div>
            <span className={`text-[10px] font-pixel sm:ml-1 font-bold ${isFinalWish ? 'text-rose-300' : 'text-slate-300'}`}>
              {isFinalWish ? `FINAL ${wishNumber}/${maxWishes}` : `${wishNumber}/${maxWishes}`}
            </span>
          </div>
        </div>

        {/* Live Execution Indicator OR Text Input Field */}
        {isExecuting ? (
          <div
            role="status"
            aria-live="polite"
            className="flex-1 min-w-0 flex items-center justify-between gap-2 py-1.5 px-3 rounded-xl bg-black/40 border border-amber-400/30 text-xs font-pixel text-amber-300"
          >
            <div className="flex items-center justify-center gap-2 min-w-0 flex-1 animate-pulse">
              <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-spin shrink-0" />
              <span className="tracking-wider uppercase font-bold truncate">
                {executionLabel || 'Granting your wish...'}
              </span>
            </div>
            {onCancelWish && (
              <button
                type="button"
                aria-label="Cancel wish request"
                onClick={onCancelWish}
                className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-200 text-[10px] font-bold uppercase tracking-wider transition-colors"
              >
                <X className="w-3 h-3" />
                <span>Cancel</span>
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="relative flex-1 min-w-0">
              <input
                type="text"
                aria-label="Enter your wish"
                maxLength={280}
                value={wishInput}
                onChange={(e) => setWishInput(e.target.value)}
                placeholder={isFinalWish ? 'Final wish... choose every word wisely.' : 'Make a wish...'}
                className={`w-full bg-black/55 border rounded-xl pl-3 sm:pl-4 py-2 text-[11px] sm:text-xs md:text-sm font-pixel text-slate-100 placeholder:text-slate-500 focus:outline-none transition-colors ${
                  wishInput.length >= 220 ? 'pr-14' : 'pr-3 sm:pr-4'
                } ${
                  isFinalWish
                    ? 'border-rose-500/50 focus:border-rose-400'
                    : 'border-slate-700/70 focus:border-amber-400'
                }`}
              />
              {wishInput.length >= 220 && (
                <span
                  aria-live="polite"
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] font-mono pointer-events-none ${
                    wishInput.length >= 270 ? 'text-rose-400' : 'text-amber-300/80'
                  }`}
                >
                  {wishInput.length}/280
                </span>
              )}
            </div>

            {/* Submit Grant Button */}
            <button
              type="submit"
              aria-label="Grant wish"
              disabled={!wishInput.trim()}
              className="shrink-0 px-3 sm:px-5 py-2 rounded-xl font-pixel text-xs font-bold tracking-wider uppercase transition-all flex items-center gap-1.5 shadow-lg hover:brightness-110 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              style={{
                backgroundColor: accentHex,
                color: '#090d1c'
              }}
            >
              <span>GRANT</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        {/* Reset Sandbox Button */}
        <button
          type="button"
          aria-label="Reset world and respawn ragdoll"
          onClick={() => {
            audioSynth.playButton();
            onResetSandbox();
          }}
          title="Reset World & Respawn Ragdoll"
          className="shrink-0 p-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
