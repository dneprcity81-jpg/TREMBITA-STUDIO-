import React, { useRef, useEffect, useState, useMemo } from 'react';
import { StemChannel, LoopRegion, Language } from '../types/studio';
import { Repeat, ZoomIn, ZoomOut } from 'lucide-react';
import { getTranslation } from '../i18n/translations';
import { audioEngine } from '../audio/AudioEngine';

interface WaveformViewProps {
  stems: StemChannel[];
  currentTime: number;
  duration: number;
  loopRegion: LoopRegion;
  bpm: number;
  language: Language;
  onSeek: (time: number) => void;
  onSetLoopRegion: (loop: LoopRegion) => void;
}

export const WaveformView: React.FC<WaveformViewProps> = React.memo(({
  stems,
  currentTime,
  duration,
  loopRegion,
  bpm,
  language,
  onSeek,
  onSetLoopRegion,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playheadRef = useRef<HTMLDivElement | null>(null);
  const t = (key: Parameters<typeof getTranslation>[1]) => getTranslation(language, key);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);
  const [draggingHandle, setDraggingHandle] = useState<'A' | 'B' | null>(null);

  const latestTimeRef = useRef<number>(currentTime);
  latestTimeRef.current = currentTime;
  const durationRef = useRef<number>(duration);
  durationRef.current = duration;

  const peaks = useMemo(() => {
    if (!stems || stems.length === 0) return [];
    const maxStemPeaksLen = stems.reduce(
      (maxLen, s) => Math.max(maxLen, s.waveformPeaks?.length || 0),
      240
    );
    const peakLength = Math.min(720, Math.max(240, maxStemPeaksLen));
    const combined = new Array(peakLength).fill(0);
    const anySoloed = stems.some((s) => s.soloed);
    let audibleCount = 0;

    stems.forEach((stem) => {
      const isAudible = anySoloed ? stem.soloed && !stem.muted : !stem.muted;
      if (!isAudible || !stem.waveformPeaks || stem.waveformPeaks.length === 0) return;
      audibleCount++;
      const p = stem.waveformPeaks;
      for (let i = 0; i < peakLength; i++) {
        const pos = (i / Math.max(1, peakLength - 1)) * (p.length - 1);
        const lo = Math.floor(pos);
        const hi = Math.min(p.length - 1, lo + 1);
        const frac = pos - lo;
        const val = (p[lo] || 0) * (1 - frac) + (p[hi] || 0) * frac;
        combined[i] += val * stem.volume;
      }
    });

    if (audibleCount === 0) {
      return new Array(peakLength).fill(0.03);
    }

    const maxVal = Math.max(...combined, 0.25);
    return combined.map((v) => Math.min(0.98, Math.max(0.025, v / maxVal)));
  }, [stems]);

  // Draw continuous solid-filled mirrored cyan waveform silhouette (CapCut-style)
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssWidth = Math.max(320, Math.round(container.clientWidth * zoomLevel));
    const cssHeight = Math.max(110, container.clientHeight || 136);

    if (
      canvas.width !== Math.round(cssWidth * dpr) ||
      canvas.height !== Math.round(cssHeight * dpr)
    ) {
      canvas.width = Math.round(cssWidth * dpr);
      canvas.height = Math.round(cssHeight * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssWidth, cssHeight);

    const centerY = cssHeight / 2;

    // Subtle dark-teal background grid by bars
    const beatsPerSecond = Math.max(40, bpm) / 60;
    const totalBeats = Math.max(1, duration) * beatsPerSecond;
    ctx.strokeStyle = 'rgba(21, 210, 223, 0.08)';
    ctx.lineWidth = 1;
    for (let b = 0; b < totalBeats; b += 4) {
      const beatX = (b / totalBeats) * cssWidth;
      ctx.beginPath();
      ctx.moveTo(beatX, 0);
      ctx.lineTo(beatX, cssHeight);
      ctx.stroke();
    }

    // Horizontal center zero axis
    ctx.strokeStyle = 'rgba(21, 210, 223, 0.2)';
    ctx.beginPath();
    ctx.moveTo(0, centerY);
    ctx.lineTo(cssWidth, centerY);
    ctx.stroke();

    // A-B Loop region
    if (loopRegion.enabled && duration > 0) {
      const loopStartX = (loopRegion.start / duration) * cssWidth;
      const loopEndX = (loopRegion.end / duration) * cssWidth;
      const loopW = Math.max(4, loopEndX - loopStartX);
      ctx.fillStyle = 'rgba(249, 115, 22, 0.14)';
      ctx.fillRect(loopStartX, 0, loopW, cssHeight);
    }

    // Continuous solid-filled mirrored cyan waveform silhouette
    const samplesCount = Math.max(180, Math.floor(cssWidth / 2));
    const srcPeaks = peaks.length > 0 ? peaks : [0.3, 0.6, 0.45, 0.78, 0.5, 0.82];
    const maxHalfH = cssHeight * 0.42;

    const getAmpAt = (idx: number) => {
      const pos = (idx / Math.max(1, samplesCount - 1)) * (srcPeaks.length - 1);
      const lo = Math.floor(pos);
      const hi = Math.min(srcPeaks.length - 1, lo + 1);
      const frac = pos - lo;
      const base = (srcPeaks[lo] || 0) * (1 - frac) + (srcPeaks[hi] || 0) * frac;
      return Math.max(0.025, Math.min(0.98, Number.isFinite(base) ? base : 0.03));
    };

    const buildMirrorPath = () => {
      ctx.beginPath();
      ctx.moveTo(0, centerY);
      for (let i = 0; i < samplesCount; i++) {
        const x = (i / Math.max(1, samplesCount - 1)) * cssWidth;
        const h = getAmpAt(i) * maxHalfH;
        ctx.lineTo(x, centerY - h);
      }
      for (let i = samplesCount - 1; i >= 0; i--) {
        const x = (i / Math.max(1, samplesCount - 1)) * cssWidth;
        const h = getAmpAt(i) * maxHalfH;
        ctx.lineTo(x, centerY + h);
      }
      ctx.closePath();
    };

    buildMirrorPath();
    ctx.fillStyle = '#15d2df';
    ctx.fill();

    // Subtle brighter center core ridge for depth
    ctx.beginPath();
    ctx.moveTo(0, centerY);
    for (let i = 0; i < samplesCount; i++) {
      const x = (i / Math.max(1, samplesCount - 1)) * cssWidth;
      const h = getAmpAt(i) * maxHalfH * 0.45;
      ctx.lineTo(x, centerY - h);
    }
    for (let i = samplesCount - 1; i >= 0; i--) {
      const x = (i / Math.max(1, samplesCount - 1)) * cssWidth;
      const h = getAmpAt(i) * maxHalfH * 0.45;
      ctx.lineTo(x, centerY + h);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(165, 243, 252, 0.25)';
    ctx.fill();

    ctx.restore();
  }, [duration, loopRegion, bpm, peaks, zoomLevel]);

  // Super smooth 60/120fps white playhead cursor animated on GPU translate3d
  useEffect(() => {
    let rafId: number;
    const tick = () => {
      const container = containerRef.current;
      const cursor = playheadRef.current;
      const dur = durationRef.current;
      if (container && cursor && dur > 0) {
        const tPos = audioEngine.getIsPlaying()
          ? audioEngine.getSmoothCurrentTime()
          : latestTimeRef.current;
        const x = Math.max(0, Math.min(container.clientWidth, (tPos / dur) * container.clientWidth));
        cursor.style.transform = `translate3d(${x}px, 0, 0)`;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handlePositionFromEvent = (e: React.MouseEvent | React.TouchEvent | React.PointerEvent) => {
    if (!containerRef.current || duration <= 0) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const offsetX = Math.max(0, Math.min(clientX - rect.left, rect.width));
    const targetTime = (offsetX / rect.width) * duration;

    if (draggingHandle === 'A') {
      const newStart = Math.min(targetTime, loopRegion.end - 1);
      onSetLoopRegion({ ...loopRegion, start: Math.max(0, newStart) });
    } else if (draggingHandle === 'B') {
      const newEnd = Math.max(targetTime, loopRegion.start + 1);
      onSetLoopRegion({ ...loopRegion, end: Math.min(duration, newEnd) });
    } else {
      onSeek(targetTime);
    }
  };

  const toggleLoop = () => {
    onSetLoopRegion({
      ...loopRegion,
      enabled: !loopRegion.enabled,
    });
  };

  const setLoopPointA = () => {
    onSetLoopRegion({
      ...loopRegion,
      enabled: true,
      start: currentTime,
      end: Math.max(currentTime + 4, loopRegion.end),
    });
  };

  const setLoopPointB = () => {
    onSetLoopRegion({
      ...loopRegion,
      enabled: true,
      start: Math.min(currentTime - 4, loopRegion.start),
      end: currentTime,
    });
  };

  const formatMmSs = (sec: number) => {
    const s = Math.max(0, Math.round(sec));
    return `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;
  };

  return (
    <div className="w-full bg-[#0a0e18] p-4 border-b border-slate-800/80 flex flex-col gap-3">
      {/* Top Waveform Toolbar: A-B Looper Controls & Zoom */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={toggleLoop}
            className={`pad-3d flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-bold whitespace-nowrap ${
              loopRegion.enabled
                ? 'btn-active-orange'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
            title={t('loop_ab')}
          >
            <Repeat className={`w-3.5 h-3.5 ${loopRegion.enabled ? 'text-white' : ''}`} />
            <span>{t('loop_ab')}</span>
          </button>

          <button
            onClick={setLoopPointA}
            className="pad-3d px-2.5 py-1.5 rounded-lg bg-slate-900 text-slate-300 hover:text-white border border-slate-800 hover:border-slate-700 font-mono whitespace-nowrap"
            title={`${t('set_a')} (${loopRegion.start.toFixed(1)}s)`}
          >
            {t('set_a')} ({loopRegion.start.toFixed(1)}s)
          </button>

          <button
            onClick={setLoopPointB}
            className="pad-3d px-2.5 py-1.5 rounded-lg bg-slate-900 text-slate-300 hover:text-white border border-slate-800 hover:border-slate-700 font-mono whitespace-nowrap"
            title={`${t('set_b')} (${loopRegion.end.toFixed(1)}s)`}
          >
            {t('set_b')} ({loopRegion.end.toFixed(1)}s)
          </button>
        </div>

        {/* Zoom controls */}
        <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg p-0.5">
          <button
            onClick={() => setZoomLevel((z) => Math.max(1, z - 0.5))}
            className="pad-3d p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800"
            title={t('zoom_out')}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 font-mono text-[11px] text-slate-300 tabular-nums">{zoomLevel}x</span>
          <button
            onClick={() => setZoomLevel((z) => Math.min(3, z + 0.5))}
            className="pad-3d p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800"
            title={t('zoom_in')}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Interactive Waveform Canvas Container + Dedicated Bottom Time Ruler */}
      <div className="flex flex-col rounded-xl border border-[#124852] bg-[#08242b] overflow-hidden shadow-inner">
        <div
          ref={containerRef}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setIsScrubbing(true);
            handlePositionFromEvent(e);
          }}
          onPointerMove={(e) => {
            if (isScrubbing || draggingHandle) {
              handlePositionFromEvent(e);
            }
          }}
          onPointerUp={(e) => {
            setIsScrubbing(false);
            setDraggingHandle(null);
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {
              // ignore
            }
          }}
          onPointerCancel={() => {
            setIsScrubbing(false);
            setDraggingHandle(null);
          }}
          className="relative w-full h-28 sm:h-32 overflow-hidden cursor-crosshair select-none touch-none"
        >
          <canvas
            ref={canvasRef}
            className="w-full h-full block pointer-events-none"
          />

          {/* Smooth GPU-accelerated White Vertical Playhead Cursor */}
          <div
            ref={playheadRef}
            style={{ left: '0px', willChange: 'transform' }}
            className="absolute top-0 bottom-0 w-[2px] -ml-[1px] bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)] pointer-events-none z-20"
          />

          {/* Draggable A Handle */}
          {loopRegion.enabled && duration > 0 && (
            <div
              onPointerDown={(e) => {
                e.stopPropagation();
                setDraggingHandle('A');
              }}
              style={{ left: `${(loopRegion.start / duration) * 100}%` }}
              className="absolute top-0 bottom-0 w-3 -ml-1.5 flex flex-col items-center justify-between cursor-ew-resize z-30"
            >
              <div className="w-5 h-5 rounded-full bg-orange-500 text-[10px] font-bold text-white flex items-center justify-center shadow-md">
                A
              </div>
              <div className="w-0.5 h-full bg-orange-400" />
            </div>
          )}

          {/* Draggable B Handle */}
          {loopRegion.enabled && duration > 0 && (
            <div
              onPointerDown={(e) => {
                e.stopPropagation();
                setDraggingHandle('B');
              }}
              style={{ left: `${(loopRegion.end / duration) * 100}%` }}
              className="absolute top-0 bottom-0 w-3 -ml-1.5 flex flex-col items-center justify-between cursor-ew-resize z-30"
            >
              <div className="w-5 h-5 rounded-full bg-orange-500 text-[10px] font-bold text-white flex items-center justify-center shadow-md">
                B
              </div>
              <div className="w-0.5 h-full bg-orange-400" />
            </div>
          )}
        </div>

        {/* Dedicated non-overlapping bottom time ruler bar */}
        <div className="h-5 px-2.5 bg-[#061c22] border-t border-[#124852]/70 flex items-center justify-between text-[10px] font-mono text-slate-300/85 pointer-events-none tabular-nums">
          <span>00:00</span>
          <span className="text-slate-500">•</span>
          <span>{formatMmSs(duration * 0.25)}</span>
          <span className="text-slate-500">•</span>
          <span>{formatMmSs(duration * 0.5)}</span>
          <span className="text-slate-500">•</span>
          <span>{formatMmSs(duration * 0.75)}</span>
          <span className="text-slate-500">•</span>
          <span>{formatMmSs(duration)}</span>
        </div>
      </div>
    </div>
  );
});
