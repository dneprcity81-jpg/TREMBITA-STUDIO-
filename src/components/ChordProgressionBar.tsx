import React, { useEffect, useRef } from 'react';
import { ChordSegment, Language } from '../types/studio';
import { getTranslation } from '../i18n/translations';

interface ChordProgressionBarProps {
  chords: ChordSegment[];
  currentTime: number;
  duration: number;
  pitchSemitones: number;
  language: Language;
  onSeek: (time: number) => void;
}

const CHROMATIC_SCALE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function transposeRoot(root: string, semitones: number): string {
  if (semitones === 0) return root;
  const cleanRoot = root.replace('m', '').replace('7', '').trim();
  let index = CHROMATIC_SCALE.indexOf(cleanRoot);
  if (index === -1) return root;
  let newIndex = (index + semitones) % 12;
  if (newIndex < 0) newIndex += 12;
  return CHROMATIC_SCALE[newIndex];
}

export const ChordProgressionBar: React.FC<ChordProgressionBarProps> = React.memo(({
  chords,
  currentTime,
  duration,
  pitchSemitones,
  language,
  onSeek,
}) => {
  const t = (key: Parameters<typeof getTranslation>[1]) => getTranslation(language, key);
  const stripContainerRef = useRef<HTMLDivElement | null>(null);
  const chordBtnRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const manualScrollUntilRef = useRef<number>(0);
  const lastAutoScrolledIdxRef = useRef<number>(-1);

  const safeDuration = Math.max(1, Number.isFinite(duration) && duration > 0 ? duration : 32);

  // Find active chord safely even with gaps or at exact boundary
  const foundIdx = chords.findIndex(
    (c) => currentTime >= c.time && currentTime < c.time + c.duration
  );
  const activeIndex = foundIdx !== -1 ? foundIdx : chords.length > 0 && currentTime >= chords[chords.length - 1].time ? chords.length - 1 : 0;

  const needsScroll = chords.length > 8;
  const totalStripWidthPx = needsScroll ? chords.length * 60 : 0;

  // Pause auto-scroll briefly when user manually scrolls or swipes chords
  const markManualScroll = () => {
    manualScrollUntilRef.current = Date.now() + 2600;
  };

  // Automatic smooth horizontal centering on chord change & continuous playhead tracking
  useEffect(() => {
    const container = stripContainerRef.current;
    if (!container || !chords || chords.length === 0) return;
    if (Date.now() < manualScrollUntilRef.current) return;

    const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
    if (maxScroll <= 2) return;

    const activeEl = chordBtnRefs.current.get(activeIndex);
    const playheadRatio = Math.min(1, Math.max(0, currentTime / safeDuration));
    const playheadX = playheadRatio * container.scrollWidth;

    if (activeIndex !== lastAutoScrolledIdxRef.current && activeEl) {
      lastAutoScrolledIdxRef.current = activeIndex;
      const targetLeft = Math.max(
        0,
        Math.min(maxScroll, activeEl.offsetLeft - container.clientWidth / 2 + activeEl.offsetWidth / 2)
      );
      container.scrollTo({ left: targetLeft, behavior: 'smooth' });
      return;
    }

    // Keep playhead within comfortable visible center zone for wide/long segments
    const viewLeft = container.scrollLeft;
    const viewRight = viewLeft + container.clientWidth;
    const margin = Math.max(40, container.clientWidth * 0.2);
    if (playheadX < viewLeft + margin || playheadX > viewRight - margin) {
      const targetLeft = Math.max(0, Math.min(maxScroll, playheadX - container.clientWidth * 0.35));
      container.scrollTo({ left: targetLeft, behavior: 'smooth' });
    }
  }, [activeIndex, currentTime, safeDuration, chords]);

  if (!chords || chords.length === 0) return null;

  const activeChord = chords[activeIndex] || chords[0];
  const nextChord = activeIndex + 1 < chords.length ? chords[activeIndex + 1] : chords[0];

  const transposedActiveRoot = transposeRoot(activeChord.root, pitchSemitones);
  const transposedActiveName = activeChord.chord.replace(activeChord.root, transposedActiveRoot);

  const transposedNextRoot = transposeRoot(nextChord.root, pitchSemitones);
  const transposedNextName = nextChord.chord.replace(nextChord.root, transposedNextRoot);

  return (
    <div className="w-full bg-[#0d121f] border border-slate-800/80 rounded-2xl px-3 sm:px-4 py-2 flex flex-col gap-2">
      {/* Top row: Current Chord Lead Display + Next Chord Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
            {t('active_chord')}
          </span>
          <div className="flex items-baseline gap-1.5 px-2.5 py-0.5 bg-indigo-500/10 border border-indigo-500/30 rounded-lg">
            <span className="text-sm sm:text-base font-bold text-indigo-400 tracking-tight font-mono">
              {transposedActiveName}
            </span>
            <span className="text-[11px] text-slate-400 font-medium">
              ({activeChord.quality})
            </span>
          </div>

          {pitchSemitones !== 0 && (
            <span className="text-[10px] font-mono font-medium text-amber-400 bg-amber-950/40 border border-amber-800/40 px-1.5 py-0.5 rounded">
              {pitchSemitones > 0 ? `+${pitchSemitones}` : pitchSemitones} st {t('key_shift')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-slate-400">
          <span className="text-[11px] hidden sm:inline">{t('next')}:</span>
          <span className="text-xs font-mono font-semibold text-slate-200 px-2 py-0.5 rounded bg-slate-800 border border-slate-700">
            {transposedNextName}
          </span>
        </div>
      </div>

      {/* Synchronized Chord Timeline Strip — auto-scrolls smoothly with active chord & playhead */}
      <div
        ref={stripContainerRef}
        onWheel={markManualScroll}
        onTouchStart={markManualScroll}
        onPointerDown={markManualScroll}
        className="w-full overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 scroll-smooth"
      >
        <div
          className="relative h-10 flex items-stretch"
          style={needsScroll ? { width: `${totalStripWidthPx}px`, minWidth: '100%' } : { width: '100%' }}
        >
          {chords.map((seg, idx) => {
            const widthPct = Math.max(4, (seg.duration / safeDuration) * 100);
            const isActive = idx === activeIndex;
            const transposedName = seg.chord.replace(seg.root, transposeRoot(seg.root, pitchSemitones));
            const mins = Math.floor(seg.time / 60);
            const secs = Math.floor(seg.time % 60);
            const timeLabel = mins > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : `${secs}s`;

            return (
              <button
                key={`${seg.chord}-${idx}`}
                ref={(el) => {
                  if (el) chordBtnRefs.current.set(idx, el);
                  else chordBtnRefs.current.delete(idx);
                }}
                onClick={() => {
                  manualScrollUntilRef.current = 0;
                  onSeek(seg.time);
                }}
                style={needsScroll ? { minWidth: '60px', flex: '1 0 60px' } : { width: `${widthPct}%`, minWidth: '48px' }}
                className={`h-full relative px-1.5 flex flex-col items-center justify-center transition-colors border-r border-slate-800/80 last:border-r-0 ${
                  isActive
                    ? 'bg-gradient-to-b from-indigo-600/40 via-indigo-900/30 to-indigo-950/50 text-indigo-100 font-bold'
                    : 'hover:bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
                title={`${transposedName} (${timeLabel})`}
              >
                {isActive && (
                  <div className="w-full h-0.5 bg-cyan-400 rounded-full mb-0.5 shadow-[0_0_6px_rgba(34,211,238,0.8)]" />
                )}
                <span className="text-xs font-mono tracking-tight truncate w-full text-center leading-tight">
                  {transposedName}
                </span>
                <span className="text-[9px] font-mono text-slate-500 tabular-nums leading-none mt-0.5">
                  {timeLabel}
                </span>
              </button>
            );
          })}

          {/* Real-time playback head marker */}
          <div
            className="w-0.5 bg-cyan-400 pointer-events-none shadow-[0_0_8px_rgba(6,182,212,0.8)] z-10"
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: `${Math.min(100, Math.max(0, (currentTime / safeDuration) * 100))}%`,
            }}
          />
        </div>
      </div>
    </div>
  );
});
