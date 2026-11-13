import React, { useRef, useEffect, useState, useMemo, useCallback } from 'react';
import { StemChannel, LoopRegion, Language, AudioClip, ChordSegment, SampleItem } from '../types/studio';
import {
  Mic,
  Disc,
  Radio,
  Guitar,
  Piano,
  Sliders,
  ZoomIn,
  ZoomOut,
  Scissors,
  Link,
  Plus,
  Compass,
  Magnet,
  Trash2,
  Music,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Volume2,
  Copy,
  Upload,
} from 'lucide-react';
import { getTranslation } from '../i18n/translations';
import { audioEngine } from '../audio/AudioEngine';
import { createSamplePeaks } from '../data/demoTracks';

type InstrumentType = 'piano' | 'guitar' | 'synth' | 'bass';

interface QuickPartPreset {
  id: string;
  label: string;
  category: SampleItem['category'];
  color: string;
  duration: number;
}

const QUICK_PART_PRESETS: QuickPartPreset[] = [
  { id: 'part-drums', label: 'Бит / Ударные (4 с)', category: 'drums', color: '#f59e0b', duration: 4 },
  { id: 'part-bass', label: '808 Бас партия (4 с)', category: 'bass', color: '#06b6d4', duration: 4 },
  { id: 'part-guitar', label: 'Гитара рифф (4 с)', category: 'guitar', color: '#10b981', duration: 4 },
  { id: 'part-keys', label: 'Пианино / Клавиши (4 с)', category: 'keys', color: '#38bdf8', duration: 4 },
  { id: 'part-vocal', label: 'Вокальный фрагмент (4 с)', category: 'vocal', color: '#a855f7', duration: 4 },
  { id: 'part-synth', label: 'Синт / Эффект (4 с)', category: 'synth', color: '#f43f5e', duration: 4 },
];

interface MultiTrackTimelineProps {
  stems: StemChannel[];
  currentTime: number;
  duration: number;
  loopRegion: LoopRegion;
  bpm: number;
  timeSignature?: string;
  chords: ChordSegment[];
  clips?: AudioClip[];
  language: Language;
  onSeek: (time: number) => void;
  onUpdateStem: (stemId: string, volume: number, pan: number, muted: boolean, soloed: boolean) => void;
  onSplitClip?: (stemId: string, time: number) => void;
  onGlueClips?: (stemId: string) => void;
  onAddChord?: (chord: string, time: number, instrument?: InstrumentType) => void;
  onUpdateChord?: (chordIndex: number, updates: Partial<ChordSegment>) => void;
  onDeleteChord?: (chordIndex: number) => void;
  onUpdateClip?: (clipId: string, updates: Partial<AudioClip>) => void;
  onDeleteClip?: (clipId: string) => void;
  onDuplicateClip?: (clipId: string, insertAtTime?: number) => void;
  onInsertAudioClip?: (stemId: string, time: number, file: File) => void;
  onInsertSampleClip?: (sample: SampleItem, stemId?: string, time?: number) => void;
  onResyncPlayback?: () => void;
  onAddNote?: (clipId: string, note: string, time: number, instrument?: InstrumentType) => void;
  onUpdateNote?: (clipId: string, noteIndex: number, updates: { instrument?: InstrumentType; note?: string }) => void;
  onDeleteNote?: (clipId: string, noteIndex: number) => void;
}

const STEM_ICONS: Record<string, React.FC<{ className?: string; style?: React.CSSProperties }>> = {
  lead_vocals: Mic,
  backing_vocals: Mic,
  drums: Disc,
  bass: Radio,
  guitar_electric: Guitar,
  guitar_acoustic: Guitar,
  piano: Piano,
  synth_fx: Sliders,
  vocals: Mic,
  guitar: Guitar,
  other: Sliders,
};

const INSTRUMENT_LABELS: Record<InstrumentType, string> = {
  piano: 'Піаніно',
  guitar: 'Гітара',
  synth: 'Синт',
  bass: 'Бас',
};

interface ClipWaveformCanvasProps {
  peaks: number[];
  clipWidth: number;
  startRatio?: number;
  endRatio?: number;
  isAudible?: boolean;
}

interface WaveformTileProps {
  slicedPeaks: number[];
  tileIndex: number;
  tileWidth: number;
  totalTiles: number;
  totalWidth: number;
  isAudible: boolean;
}

const TILE_MAX_W = 1024;

const WaveformTileCanvas: React.FC<WaveformTileProps> = React.memo(
  ({ slicedPeaks, tileIndex, tileWidth, totalTiles, totalWidth, isAudible }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const safeW = Math.max(8, Math.round(tileWidth));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const height = 46;
      const width = safeW;

      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const midY = height / 2;
      const tileStartFrac = (tileIndex * TILE_MAX_W) / Math.max(1, totalWidth);
      const tileEndFrac = Math.min(1, ((tileIndex + 1) * TILE_MAX_W) / Math.max(1, totalWidth));
      const len = slicedPeaks.length;

      // Subtle dark-teal center baseline
      ctx.strokeStyle = isAudible ? 'rgba(21, 210, 223, 0.22)' : 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(width, midY);
      ctx.stroke();

      const sampleCount = Math.max(24, Math.floor(width / 2));
      const maxAmp = height * 0.45;

      const getAmp = (i: number) => {
        if (len === 0) return 0.03;
        const localFrac = i / Math.max(1, sampleCount - 1);
        const globalFrac = tileStartFrac + localFrac * (tileEndFrac - tileStartFrac);
        const pos = Math.max(0, Math.min(len - 1, globalFrac * (len - 1)));
        const lo = Math.floor(pos);
        const hi = Math.min(len - 1, lo + 1);
        const frac = pos - lo;
        const val = (slicedPeaks[lo] ?? 0.03) * (1 - frac) + (slicedPeaks[hi] ?? 0.03) * frac;
        return Math.max(0.02, Math.min(0.98, Number.isFinite(val) ? val : 0.03));
      };

      ctx.beginPath();
      ctx.moveTo(0, midY);
      for (let i = 0; i < sampleCount; i++) {
        const x = (i / Math.max(1, sampleCount - 1)) * width;
        ctx.lineTo(x, midY - getAmp(i) * maxAmp);
      }
      for (let i = sampleCount - 1; i >= 0; i--) {
        const x = (i / Math.max(1, sampleCount - 1)) * width;
        ctx.lineTo(x, midY + getAmp(i) * maxAmp);
      }
      ctx.closePath();

      ctx.fillStyle = isAudible ? '#15d2df' : '#475569';
      ctx.fill();

      if (isAudible) {
        ctx.beginPath();
        ctx.moveTo(0, midY);
        for (let i = 0; i < sampleCount; i++) {
          const x = (i / Math.max(1, sampleCount - 1)) * width;
          ctx.lineTo(x, midY - getAmp(i) * maxAmp * 0.44);
        }
        for (let i = sampleCount - 1; i >= 0; i--) {
          const x = (i / Math.max(1, sampleCount - 1)) * width;
          ctx.lineTo(x, midY + getAmp(i) * maxAmp * 0.44);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(165, 243, 252, 0.25)';
        ctx.fill();
      }

      ctx.restore();
    }, [slicedPeaks, tileIndex, safeW, totalTiles, totalWidth, isAudible]);

    return (
      <canvas
        ref={canvasRef}
        style={{ width: `${safeW}px`, height: '46px' }}
        className="block shrink-0 pointer-events-none select-none"
      />
    );
  }
);

/**
 * Tiled CapCut-style waveform strip: slices [startRatio..endRatio] peaks faithfully & avoids 4096px GPU blur
 */
const ClipWaveformCanvas: React.FC<ClipWaveformCanvasProps> = React.memo(
  ({ peaks, clipWidth, startRatio = 0, endRatio = 1, isAudible = true }) => {
    const safeWidth = Number.isFinite(clipWidth) ? Math.max(28, Math.round(clipWidth)) : 120;

    const slicedPeaks = useMemo(() => {
      const src =
        peaks && peaks.length > 0
          ? peaks
          : [0.06, 0.48, 0.22, 0.84, 0.35, 0.72, 0.14, 0.62, 0.44, 0.18];
      const r0 = Math.max(0, Math.min(1, Number.isFinite(startRatio) ? startRatio : 0));
      const r1 = Math.max(r0 + 0.002, Math.min(1, Number.isFinite(endRatio) ? endRatio : 1));
      if (r0 <= 0.002 && r1 >= 0.998) return src;
      const i0 = Math.max(0, Math.floor(r0 * (src.length - 1)));
      const i1 = Math.min(src.length, Math.max(i0 + 2, Math.ceil(r1 * src.length)));
      return src.slice(i0, i1);
    }, [peaks, startRatio, endRatio]);

    const tileCount = Math.max(1, Math.ceil(safeWidth / TILE_MAX_W));

    return (
      <div className="w-full h-[46px] flex items-center overflow-hidden pointer-events-none select-none">
        {Array.from({ length: tileCount }).map((_, idx) => {
          const remaining = safeWidth - idx * TILE_MAX_W;
          const tileW = Math.min(TILE_MAX_W, Math.max(1, remaining));
          return (
            <WaveformTileCanvas
              key={idx}
              slicedPeaks={slicedPeaks}
              tileIndex={idx}
              tileWidth={tileW}
              totalTiles={tileCount}
              totalWidth={safeWidth}
              isAudible={isAudible}
            />
          );
        })}
      </div>
    );
  }
);

export const MultiTrackTimeline: React.FC<MultiTrackTimelineProps> = ({
  stems,
  currentTime,
  duration,
  loopRegion,
  bpm,
  timeSignature = '4/4',
  chords,
  clips = [],
  language,
  onSeek,
  onUpdateStem,
  onSplitClip,
  onGlueClips,
  onAddChord,
  onUpdateChord,
  onDeleteChord,
  onUpdateClip,
  onDeleteClip,
  onDuplicateClip,
  onInsertAudioClip,
  onInsertSampleClip,
  onResyncPlayback,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackSheetRef = useRef<HTMLDivElement | null>(null);
  const secondaryMarkerRef = useRef<HTMLDivElement | null>(null);
  const clipFileInputRef = useRef<HTMLInputElement | null>(null);

  const [zoomLevel, setZoomLevel] = useState<number>(1.2);
  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);
  const [autoScroll, setAutoScroll] = useState<boolean>(true);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(false);
  const [selectedStemId, setSelectedStemId] = useState<string>('');
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [holdDirection, setHoldDirection] = useState<-1 | 0 | 1>(0);

  // Popups state
  const [isPartPickerOpen, setIsPartPickerOpen] = useState<boolean>(false);
  const [isChordPickerOpen, setIsChordPickerOpen] = useState<boolean>(false);
  const [selectedChordRoot, setSelectedChordRoot] = useState<string>('C');
  const [selectedChordQuality, setSelectedChordQuality] = useState<string>('maj');
  const [newChordInstrument, setNewChordInstrument] = useState<InstrumentType>('piano');

  const [isNotePickerOpen, setIsNotePickerOpen] = useState<boolean>(false);
  const [selectedNotePitch, setSelectedNotePitch] = useState<string>('C');
  const [selectedNoteOctave, setSelectedNoteOctave] = useState<number>(4);
  const [newNoteInstrument, setNewNoteInstrument] = useState<InstrumentType>('piano');

  const [activeChordPopover, setActiveChordPopover] = useState<{
    index: number;
    segment: ChordSegment;
    x: number;
    y: number;
  } | null>(null);
  const [chordInstrument, setChordInstrument] = useState<InstrumentType>('piano');

  const [activeNotePopover, setActiveNotePopover] = useState<{
    clipId: string;
    noteIndex: number;
    note: { time: number; note: string; instrument?: string };
    x: number;
    y: number;
  } | null>(null);
  const [noteInstrument, setNoteInstrument] = useState<InstrumentType>('piano');

  const CURSOR_START_PX = 20;

  // Scrub / Drag / Two-Finger CapCut Pinch-to-Zoom refs
  const dragStateRef = useRef<{
    active: boolean;
    startClientX: number;
    startTime: number;
    moved: boolean;
  }>({ active: false, startClientX: 0, startTime: 0, moved: false });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ active: boolean; startDist: number; startZoom: number }>({
    active: false,
    startDist: 0,
    startZoom: 1.2,
  });
  const touchPinchRef = useRef<{ active: boolean; startDist: number; startZoom: number }>({
    active: false,
    startDist: 0,
    startZoom: 1.2,
  });
  const zoomRef = useRef<number>(zoomLevel);
  zoomRef.current = zoomLevel;
  const holdRafRef = useRef<number | null>(null);
  const inertiaRafRef = useRef<number | null>(null);
  const isInertiaActiveRef = useRef<boolean>(false);
  const velSamplesRef = useRef<{ t: number; x: number }[]>([]);
  const holdTimeRef = useRef<number>(currentTime);
  const staticInspectTimeRef = useRef<number>(currentTime);
  const latestTimeRef = useRef<number>(currentTime);
  latestTimeRef.current = currentTime;

  const [activeClipDrag, setActiveClipDrag] = useState<{
    clipId: string;
    mode: 'move' | 'trim-left' | 'trim-right';
    startX: number;
    initialStartTime: number;
    initialDuration: number;
    initialOffset: number;
  } | null>(null);
  const activeClipDragRef = useRef<typeof activeClipDrag>(null);
  activeClipDragRef.current = activeClipDrag;

  const t = (key: Parameters<typeof getTranslation>[1]) => getTranslation(language, key);

  const resolvedClips: AudioClip[] = useMemo(() => {
    if (clips && clips.length > 0) return clips;
    return stems.map((s, idx) => ({
      id: `clip-default-${s.id}-${idx}`,
      stemId: s.id,
      startTime: 0,
      duration: Math.max(1, duration),
      offsetTime: 0,
      name: s.name,
      color: s.color,
      waveformPeaks: s.waveformPeaks,
    }));
  }, [clips, stems, duration]);

  // Synchronized Left <-> Right Selection helper (toggles highlight off on repeated click)
  const selectStem = React.useCallback(
    (stemId: string, explicitClipId?: string | null, allowToggleOff: boolean = true) => {
      if (allowToggleOff) {
        const isSameStem = selectedStemId === stemId;
        const isSameClip =
          explicitClipId === undefined
            ? true
            : explicitClipId === selectedClipId || (!selectedClipId && isSameStem);
        if (isSameStem && isSameClip) {
          setSelectedStemId('');
          setSelectedClipId(null);
          return;
        }
      }

      setSelectedStemId(stemId);
      if (explicitClipId !== undefined) {
        setSelectedClipId(explicitClipId);
      } else {
        const firstClip = resolvedClips.find((c) => c.stemId === stemId);
        setSelectedClipId(firstClip ? firstClip.id : null);
      }
    },
    [resolvedClips, selectedStemId, selectedClipId]
  );

  useEffect(() => {
    if (selectedStemId && stems.length > 0 && !stems.some((s) => s.id === selectedStemId)) {
      setSelectedStemId('');
      setSelectedClipId(null);
    }
  }, [stems, selectedStemId]);

  const safeDuration = Math.max(1, duration);
  const safeBpm = Math.max(40, bpm || 120);
  const beatsPerBar = timeSignature === '3/4' ? 3 : timeSignature === '6/8' ? 6 : 4;
  const secondsPerBar = (60 / safeBpm) * beatsPerBar;
  const totalBars = Math.max(4, Math.ceil(safeDuration / secondsPerBar));

  const currentTotalBeats = currentTime * (safeBpm / 60);
  const currentBarNum = Math.floor(currentTotalBeats / beatsPerBar) + 1;
  const currentBeatInBar = Math.floor(currentTotalBeats % beatsPerBar) + 1;

  const formatTime = (seconds: number, showMillis: boolean = false) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    if (showMillis) {
      const ms3 = Math.floor((seconds % 1) * 1000);
      return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms3.toString().padStart(3, '0')}`;
    }
    const cs = Math.floor((seconds % 1) * 100);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${cs.toString().padStart(2, '0')}`;
  };

  const formatShortMinSec = (seconds: number) => {
    const s = Math.max(0, Math.round(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Consistent pixels-per-second density so tracks scale smoothly from overview to CapCut-grade milliseconds
  const pxPerSecond = 48 * zoomLevel;
  const baseTimelineWidth = Math.max(720 * zoomLevel, Math.round(safeDuration * pxPerSecond));

  // CapCut-style multi-scale ruler spacing (reveals 500ms -> 200ms -> 100ms when pinch-zoomed in!)
  const tickStepSec =
    pxPerSecond >= 380
      ? 0.1
      : pxPerSecond >= 230
      ? 0.2
      : pxPerSecond >= 135
      ? 0.5
      : pxPerSecond >= 68
      ? 1
      : pxPerSecond >= 34
      ? 2
      : pxPerSecond >= 16
      ? 5
      : 10;

  // Quantize anchor every 6s so dense sub-second ticks stay crisp & fast around cursor without DOM bloat
  const rulerWindowAnchor = Math.floor(currentTime / 6) * 6;
  const rulerTicks = useMemo(() => {
    const arr: number[] = [];
    const maxSec = Math.floor(safeDuration * 10) / 10;
    if (tickStepSec >= 1) {
      for (let s = 0; s <= Math.floor(safeDuration); s += tickStepSec) {
        arr.push(s);
      }
      return arr;
    }

    const winStart = Math.max(0, rulerWindowAnchor - 14);
    const winEnd = Math.min(safeDuration, rulerWindowAnchor + 22);

    // Coarse 1s ticks before window
    for (let s = 0; s < winStart; s += 1) {
      arr.push(s);
    }
    // Fine millisecond ticks inside active window
    const stepMs = Math.round(tickStepSec * 1000);
    const startMs = Math.floor(winStart) * 1000;
    const endMs = Math.ceil(winEnd) * 1000;
    for (let ms = startMs; ms <= endMs && ms / 1000 <= maxSec + 0.001; ms += stepMs) {
      arr.push(+(ms / 1000).toFixed(3));
    }
    // Coarse 1s ticks after window
    for (let s = Math.ceil(endMs / 1000) + 1; s <= Math.floor(safeDuration); s += 1) {
      arr.push(s);
    }
    return arr;
  }, [safeDuration, tickStepSec, rulerWindowAnchor]);

  const autoScrollRef = useRef<boolean>(autoScroll);
  autoScrollRef.current = autoScroll;
  const holdDirRef = useRef<-1 | 0 | 1>(holdDirection);
  holdDirRef.current = holdDirection;
  const widthRef = useRef<number>(baseTimelineWidth);
  widthRef.current = baseTimelineWidth;
  const safeDurationRef = useRef<number>(safeDuration);
  safeDurationRef.current = safeDuration;

  const stopInertia = useCallback(() => {
    isInertiaActiveRef.current = false;
    if (inertiaRafRef.current) {
      cancelAnimationFrame(inertiaRafRef.current);
      inertiaRafRef.current = null;
    }
  }, []);

  /**
   * Super-smooth 60/120fps GPU track-glide engine under stationary centered white cursor:
   * Zero integer scrollLeft stepping — translates trackSheet via subpixel `translate3d(-px, 0, 0)`.
   */
  useEffect(() => {
    let rafId: number;
    const tick = () => {
      const dur = safeDurationRef.current;
      const width = widthRef.current;
      const isPlayingNow = audioEngine.getIsPlaying();
      const tPos = isPlayingNow ? audioEngine.getSmoothCurrentTime() : latestTimeRef.current;

      if (
        autoScrollRef.current &&
        !dragStateRef.current.active &&
        !isInertiaActiveRef.current &&
        holdDirRef.current === 0
      ) {
        staticInspectTimeRef.current = tPos;
      }

      const viewTime =
        dragStateRef.current.active || isInertiaActiveRef.current || holdDirRef.current !== 0
          ? holdTimeRef.current
          : autoScrollRef.current
          ? tPos
          : staticInspectTimeRef.current;

      const sheetPx = dur > 0 ? (viewTime / dur) * width : 0;
      if (trackSheetRef.current) {
        trackSheetRef.current.style.transform = `translate3d(${-sheetPx.toFixed(3)}px, 0, 0)`;
      }

      if (secondaryMarkerRef.current) {
        const audioPx = dur > 0 ? (tPos / dur) * width : 0;
        secondaryMarkerRef.current.style.transform = `translate3d(${audioPx.toFixed(3)}px, 0, 0)`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    return () => {
      if (holdRafRef.current) cancelAnimationFrame(holdRafRef.current);
      if (inertiaRafRef.current) cancelAnimationFrame(inertiaRafRef.current);
    };
  }, []);

  // Native non-passive two-finger pinch-to-zoom listener on viewport (works reliably over clips on Android Chrome & iOS)
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const getTouchDist = (t1: Touch, t2: Touch) =>
      Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        stopInertia();
        const dist = getTouchDist(e.touches[0], e.touches[1]);
        touchPinchRef.current = {
          active: true,
          startDist: Math.max(10, dist),
          startZoom: zoomRef.current,
        };
        pinchRef.current.active = false;
        dragStateRef.current.active = false;
        setActiveClipDrag(null);
        setIsScrubbing(false);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        stopInertia();
        if (!touchPinchRef.current.active) {
          const initDist = getTouchDist(e.touches[0], e.touches[1]);
          touchPinchRef.current = {
            active: true,
            startDist: Math.max(10, initDist),
            startZoom: zoomRef.current,
          };
          dragStateRef.current.active = false;
          setActiveClipDrag(null);
          setIsScrubbing(false);
          return;
        }
        const dist = getTouchDist(e.touches[0], e.touches[1]);
        const scale = dist / Math.max(10, touchPinchRef.current.startDist);
        const nextZoom = Math.max(0.35, Math.min(12.0, +(touchPinchRef.current.startZoom * scale).toFixed(2)));
        setZoomLevel(nextZoom);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2 && touchPinchRef.current.active) {
        touchPinchRef.current.active = false;
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [stopInertia]);

  const applySnap = (time: number, allowSnap: boolean) => {
    if (!allowSnap) return time;
    const secondsPerBeat = 60 / safeBpm;
    return Math.round(time / secondsPerBeat) * secondsPerBeat;
  };

  // Smooth hold-to-scrub RAF loop for < and > toolbar buttons
  const startHoldButtonScrub = (dir: -1 | 1) => {
    stopInertia();
    if (holdRafRef.current) cancelAnimationFrame(holdRafRef.current);
    setHoldDirection(dir);
    setIsScrubbing(true);
    holdTimeRef.current = latestTimeRef.current;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dtSec = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const glideRate = Math.max(4, 180 / Math.max(1, pxPerSecond));
      const nextTime = Math.max(0, Math.min(safeDuration, holdTimeRef.current + dir * glideRate * dtSec));
      holdTimeRef.current = nextTime;
      staticInspectTimeRef.current = nextTime;
      onSeek(nextTime);
      holdRafRef.current = requestAnimationFrame(step);
    };

    holdRafRef.current = requestAnimationFrame(step);
  };

  const stopHoldButtonScrub = () => {
    setHoldDirection(0);
    setIsScrubbing(false);
    if (holdRafRef.current) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
  };

  // Capture-phase multi-pointer tracker so pinch cancels single-finger drags even over child clips
  const handleViewportPointerDownCapture = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointersRef.current.size >= 2) {
      stopInertia();
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      dragStateRef.current.active = false;
      setActiveClipDrag(null);
      setIsScrubbing(false);
      pinchRef.current = {
        active: true,
        startDist: Math.max(12, dist),
        startZoom: zoomRef.current,
      };
    }
  };

  const handleViewportPointerMoveCapture = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (pinchRef.current.active && activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const scale = dist / Math.max(12, pinchRef.current.startDist);
      const nextZoom = Math.max(0.35, Math.min(12.0, +(pinchRef.current.startZoom * scale).toFixed(2)));
      setZoomLevel(nextZoom);
    }
  };

  const handleViewportPointerUpCapture = (e: React.PointerEvent) => {
    activePointersRef.current.delete(e.pointerId);
    if (pinchRef.current.active && activePointersRef.current.size < 2) {
      pinchRef.current.active = false;
    }
  };

  // CapCut-style viewport handler: 1 finger drags tracks smoothly + glides with natural momentum on release
  const handleViewportPointerDown = (e: React.PointerEvent) => {
    if (touchPinchRef.current.active || pinchRef.current.active || activeClipDragRef.current) return;
    stopInertia();
    if (e.pointerType !== 'touch') {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (pinchRef.current.active || activePointersRef.current.size >= 2) {
      dragStateRef.current.active = false;
      setIsScrubbing(false);
      return;
    }

    const startT = autoScroll ? latestTimeRef.current : staticInspectTimeRef.current;
    holdTimeRef.current = startT;
    velSamplesRef.current = [{ t: performance.now(), x: e.clientX }];
    dragStateRef.current = {
      active: true,
      startClientX: e.clientX,
      startTime: startT,
      moved: false,
    };
    setIsScrubbing(true);
  };

  const handleViewportPointerMove = (e: React.PointerEvent) => {
    if (touchPinchRef.current.active || pinchRef.current.active) return;

    if (activeClipDragRef.current) {
      handleClipPointerMove(e.clientX);
      return;
    }

    if (!dragStateRef.current.active) return;

    const now = performance.now();
    velSamplesRef.current.push({ t: now, x: e.clientX });
    if (velSamplesRef.current.length > 8) {
      velSamplesRef.current.shift();
    }

    const deltaX = e.clientX - dragStateRef.current.startClientX;
    if (Math.abs(deltaX) > 3) {
      dragStateRef.current.moved = true;
    }
    const deltaTime = -(deltaX / Math.max(1, baseTimelineWidth)) * safeDuration;
    const nextTime = Math.max(0, Math.min(safeDuration, dragStateRef.current.startTime + deltaTime));
    holdTimeRef.current = nextTime;
    staticInspectTimeRef.current = nextTime;
    onSeek(nextTime);
  };

  const handleViewportPointerUp = (e: React.PointerEvent) => {
    if (touchPinchRef.current.active || pinchRef.current.active) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }

    if (activeClipDragRef.current) {
      setActiveClipDrag(null);
      onResyncPlayback?.();
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }

    if (dragStateRef.current.active) {
      const wasMoved = dragStateRef.current.moved;
      if (!wasMoved && viewportRef.current) {
        const rect = viewportRef.current.getBoundingClientRect();
        const anchorX = rect.left + CURSOR_START_PX;
        const offsetPx = e.clientX - anchorX;
        const baseT = autoScroll ? latestTimeRef.current : staticInspectTimeRef.current;
        const rawT = baseT + (offsetPx / Math.max(1, baseTimelineWidth)) * safeDuration;
        const finalT = Math.max(0, Math.min(safeDuration, applySnap(rawT, snapToGrid)));
        holdTimeRef.current = finalT;
        staticInspectTimeRef.current = finalT;
        onSeek(finalT);
        dragStateRef.current.active = false;
        setIsScrubbing(false);
      } else {
        dragStateRef.current.active = false;
        const now = performance.now();
        const recent = velSamplesRef.current.filter((s) => now - s.t <= 95);
        let velPxPerSec = 0;
        if (recent.length >= 2) {
          const first = recent[0];
          const last = recent[recent.length - 1];
          const dt = (last.t - first.t) / 1000;
          if (dt > 0.008) {
            velPxPerSec = (last.x - first.x) / dt;
          }
        }

        const timePerPx = safeDuration / Math.max(1, widthRef.current);
        // Dragging right (+vx) moves timeline earlier (-time), dragging left (-vx) scrolls forward (+time)
        let velTimePerSec = -velPxPerSec * timePerPx;

        if (Math.abs(velPxPerSec) > 45 && Math.abs(velTimePerSec) > 0.02) {
          isInertiaActiveRef.current = true;
          let lastTs = performance.now();
          let lastSeekSync = lastTs;

          const glideStep = (ts: number) => {
            if (!isInertiaActiveRef.current) return;
            const dtSec = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
            lastTs = ts;

            const curDur = safeDurationRef.current;
            const nextT = Math.max(0, Math.min(curDur, holdTimeRef.current + velTimePerSec * dtSec));
            holdTimeRef.current = nextT;
            staticInspectTimeRef.current = nextT;

            // Natural iOS/CapCut-like friction decay
            velTimePerSec *= Math.exp(-3.6 * dtSec);

            const hitBoundary = nextT <= 0.001 || nextT >= curDur - 0.001;
            const pxSpeedNow = Math.abs(velTimePerSec) / Math.max(1e-6, curDur / Math.max(1, widthRef.current));

            if (ts - lastSeekSync >= 45 || hitBoundary || pxSpeedNow < 16) {
              lastSeekSync = ts;
              onSeek(hitBoundary ? Math.round(nextT * 1000) / 1000 : nextT);
            }

            if (hitBoundary || pxSpeedNow < 16) {
              isInertiaActiveRef.current = false;
              inertiaRafRef.current = null;
              const settled = snapToGrid
                ? Math.max(0, Math.min(curDur, applySnap(nextT, true)))
                : nextT;
              holdTimeRef.current = settled;
              staticInspectTimeRef.current = settled;
              onSeek(settled);
              setIsScrubbing(false);
              return;
            }

            inertiaRafRef.current = requestAnimationFrame(glideStep);
          };

          inertiaRafRef.current = requestAnimationFrame(glideStep);
        } else {
          if (snapToGrid) {
            const snapped = Math.max(0, Math.min(safeDuration, applySnap(holdTimeRef.current, true)));
            holdTimeRef.current = snapped;
            staticInspectTimeRef.current = snapped;
            onSeek(snapped);
          }
          setIsScrubbing(false);
        }
      }

      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  // Horizontal wheel / trackpad gesture glides smoothly OR Ctrl/Meta+wheel zooms timeline
  const handleWheelScrub = (e: React.WheelEvent) => {
    stopInertia();
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 0.9 : 1.1;
      setZoomLevel((z) => Math.max(0.35, Math.min(12.0, +(z * factor).toFixed(2))));
      return;
    }
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
    if (Math.abs(delta) < 0.5) return;
    e.preventDefault();
    const dt = (delta / Math.max(1, baseTimelineWidth)) * safeDuration;
    const baseT = autoScroll ? latestTimeRef.current : staticInspectTimeRef.current;
    const nextT = Math.max(0, Math.min(safeDuration, baseT + dt));
    staticInspectTimeRef.current = nextT;
    onSeek(nextT);
  };

  // On-track Clip Dragging & Trimming (split, trimmed, duplicated or inserted pieces drag freely forward/backward)
  const isClipMovable = (clip: AudioClip, stemClipCount: number) => {
    const isSample =
      clip.id.startsWith('sample-') ||
      clip.id.startsWith('clip-custom-') ||
      Boolean(clip.sampleCategory) ||
      Boolean(clip.audioBuffer);
    return (
      stemClipCount > 1 ||
      isSample ||
      clip.duration < safeDuration - 0.15 ||
      clip.startTime > 0.05 ||
      clip.offsetTime > 0.05
    );
  };

  const clipDragMovedRef = useRef<boolean>(false);
  const clipSelectedOnDownRef = useRef<boolean>(false);

  const handleClipStartDrag = (
    e: React.PointerEvent,
    clip: AudioClip,
    mode: 'move' | 'trim-left' | 'trim-right',
    stemClipCount: number
  ) => {
    if (touchPinchRef.current.active || pinchRef.current.active || activePointersRef.current.size >= 2) {
      return;
    }
    clipDragMovedRef.current = false;
    // Single uncut full-track clip lets finger swipe scrub timeline directly; split/trimmed/inserted clips drag!
    if (mode === 'move' && !isClipMovable(clip, stemClipCount)) {
      clipSelectedOnDownRef.current = false;
      return;
    }
    stopInertia();
    const alreadySelected = selectedStemId === clip.stemId && selectedClipId === clip.id;
    clipSelectedOnDownRef.current = !alreadySelected;
    if (!alreadySelected) {
      selectStem(clip.stemId, clip.id, false);
    }
    e.stopPropagation();
    try {
      viewportRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setActiveClipDrag({
      clipId: clip.id,
      mode,
      startX: e.clientX,
      initialStartTime: clip.startTime,
      initialDuration: clip.duration,
      initialOffset: clip.offsetTime,
    });
  };

  const handleClipPointerMove = (clientX: number) => {
    const drag = activeClipDragRef.current;
    if (!drag || !onUpdateClip) return;
    const deltaX = clientX - drag.startX;
    if (Math.abs(deltaX) > 3) {
      clipDragMovedRef.current = true;
    }
    const deltaTime = (deltaX / Math.max(1, baseTimelineWidth)) * safeDuration;

    if (drag.mode === 'move') {
      let newStart = drag.initialStartTime + deltaTime;
      if (snapToGrid) {
        const beatSec = 60 / safeBpm;
        newStart = Math.round(newStart / beatSec) * beatSec;
      }
      newStart = Math.max(0, Math.min(newStart, 600 - drag.initialDuration));
      onUpdateClip(drag.clipId, { startTime: newStart });
    } else if (drag.mode === 'trim-left') {
      let newStart = drag.initialStartTime + deltaTime;
      if (snapToGrid) {
        const beatSec = 60 / safeBpm;
        newStart = Math.round(newStart / beatSec) * beatSec;
      }
      newStart = Math.max(
        0,
        Math.min(newStart, drag.initialStartTime + drag.initialDuration - 0.35)
      );
      const durDiff = newStart - drag.initialStartTime;
      const newDur = Math.max(0.35, drag.initialDuration - durDiff);
      onUpdateClip(drag.clipId, {
        startTime: newStart,
        duration: newDur,
        offsetTime: Math.max(0, drag.initialOffset + durDiff),
      });
    } else if (drag.mode === 'trim-right') {
      let newDur = drag.initialDuration + deltaTime;
      if (snapToGrid) {
        const beatSec = 60 / safeBpm;
        newDur = Math.round(newDur / beatSec) * beatSec;
      }
      newDur = Math.max(0.35, Math.min(newDur, 600 - drag.initialStartTime));
      onUpdateClip(drag.clipId, { duration: newDur });
    }
  };

  const handleCutClick = () => {
    const targetStem = selectedStemId || stems[0]?.id;
    if (onSplitClip && targetStem) {
      onSplitClip(targetStem, currentTime);
    }
  };

  const handleGlueClick = () => {
    const targetStem = selectedStemId || stems[0]?.id;
    if (onGlueClips && targetStem) {
      onGlueClips(targetStem);
    }
  };

  const handleDeleteSelectedClip = () => {
    if (selectedClipId && onDeleteClip) {
      onDeleteClip(selectedClipId);
      setSelectedClipId(null);
    }
  };

  const handleDuplicateSelectedClip = () => {
    if (selectedClipId && onDuplicateClip) {
      onDuplicateClip(selectedClipId, currentTime);
    }
  };

  const handleClipFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onInsertAudioClip) return;
    const targetStem = selectedStemId || stems[0]?.id;
    if (targetStem) {
      onInsertAudioClip(targetStem, currentTime, file);
    }
  };

  const handleInsertQuickPreset = (preset: QuickPartPreset) => {
    if (!onInsertSampleClip) return;
    const targetStem = selectedStemId || undefined;
    const sample: SampleItem = {
      id: `quick-${preset.id}-${Date.now()}`,
      name: preset.label.split(' (')[0],
      category: preset.category,
      bpm: safeBpm,
      duration: preset.duration,
      color: preset.color,
      waveformPeaks: createSamplePeaks(preset.category, 64),
    };
    onInsertSampleClip(sample, targetStem, currentTime);
    setIsPartPickerOpen(false);
  };

  const handleAddChordSubmit = () => {
    const chordName = `${selectedChordRoot}${selectedChordQuality === 'maj' ? '' : selectedChordQuality}`;
    if (onAddChord) {
      onAddChord(chordName, currentTime, newChordInstrument);
    }
    void audioEngine.playChord(selectedChordRoot, selectedChordQuality, newChordInstrument);
    setIsChordPickerOpen(false);
  };

  const handleAddNoteSubmit = () => {
    const targetClip =
      resolvedClips.find((c) => c.id === selectedClipId) ||
      resolvedClips.find((c) => c.stemId === selectedStemId) ||
      resolvedClips[0];

    if (onAddNote && targetClip) {
      const noteLabel = `${selectedNotePitch}${selectedNoteOctave}`;
      setSelectedClipId(targetClip.id);
      onAddNote(targetClip.id, noteLabel, currentTime, newNoteInstrument);
      void audioEngine.playNote(noteLabel, newNoteInstrument);
    }
    setIsNotePickerOpen(false);
  };

  const anySoloed = stems.some((s) => s.soloed);
  const approxPxPerBar = baseTimelineWidth / totalBars;
  const labelStep = approxPxPerBar < 26 ? 4 : approxPxPerBar < 52 ? 2 : 1;
  const barIndicesToRender = useMemo(
    () => Array.from({ length: totalBars }, (_, i) => i).filter((i) => i % labelStep === 0),
    [totalBars, labelStep]
  );

  const rulerRowNodes = useMemo(
    () =>
      rulerTicks.map((sec, idx) => {
        const leftPx = safeDuration > 0 ? (sec / safeDuration) * baseTimelineWidth : 0;
        const nextSec = rulerTicks[idx + 1];
        const midPx =
          nextSec !== undefined && safeDuration > 0
            ? (((sec + nextSec) / 2) / safeDuration) * baseTimelineWidth
            : null;
        const msRem = Math.round((sec - Math.floor(sec)) * 1000);
        const isWholeSec = msRem === 0 || msRem === 1000;
        const label = isWholeSec ? formatShortMinSec(Math.round(sec)) : `${msRem}ms`;

        return (
          <React.Fragment key={`${sec}-${idx}`}>
            <div
              style={{ left: `${leftPx}px` }}
              className={`absolute top-0 bottom-0 flex items-center -translate-x-1/2 pointer-events-none font-mono tabular-nums whitespace-nowrap ${
                isWholeSec
                  ? 'text-[11px] font-bold text-slate-200/95'
                  : 'text-[9.5px] font-semibold text-cyan-300/85'
              }`}
            >
              {label}
            </div>
            {midPx !== null && (
              <div
                style={{ left: `${midPx}px` }}
                className="absolute top-0 bottom-0 flex items-center -translate-x-1/2 pointer-events-none text-[9px] text-slate-600"
              >
                •
              </div>
            )}
          </React.Fragment>
        );
      }),
    [rulerTicks, safeDuration, baseTimelineWidth]
  );

  const barMarkerNodes = useMemo(
    () =>
      barIndicesToRender.map((i) => {
        const barTime = i * secondsPerBar;
        if (barTime >= safeDuration) return null;
        return (
          <div
            key={i}
            style={{ left: `${(barTime / safeDuration) * baseTimelineWidth}px` }}
            className="absolute top-0 bottom-0 border-l border-slate-800/35 pointer-events-none"
          />
        );
      }),
    [barIndicesToRender, secondsPerBar, safeDuration, baseTimelineWidth]
  );

  return (
    <div className="w-full bg-[#080c16] border-b border-slate-800 p-2 sm:p-4 flex flex-col gap-2.5 select-none">
      {/* Hidden Audio Chunk File Input */}
      <input
        ref={clipFileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a"
        onChange={handleClipFileChange}
        className="hidden"
      />

      {/* Top DAW Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#0b0f1d] border border-slate-800 p-2 sm:p-3 rounded-2xl shadow-lg">
        {/* Left: Chronometer Display matching CapCut (shows 00:00.000 ms when zoomed in) */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 font-mono font-bold text-white bg-slate-900 border border-slate-800 px-2.5 py-1.5 rounded-xl tabular-nums">
            <span className="text-cyan-400">
              {currentBarNum.toString().padStart(3, '0')}
            </span>
            <span className="text-slate-500">:</span>
            <span className="text-indigo-400">
              {currentBeatInBar.toString().padStart(2, '0')}
            </span>
            <span className="text-slate-600 hidden sm:inline">|</span>
            <span className="text-white text-[11px]">
              {formatTime(currentTime, tickStepSec < 1)}
            </span>
            <span className="text-slate-400 text-[10px] hidden md:inline">
              / {formatShortMinSec(safeDuration)}
            </span>
          </div>

          <div className="hidden xl:flex items-center gap-2 text-slate-400 text-xs whitespace-nowrap">
            <span className="font-bold text-white">{bpm} BPM</span>
            <span>•</span>
            <span>{timeSignature}</span>
          </div>
        </div>

        {/* Center: DAW Edit Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <button
            onClick={handleCutClick}
            className="pad-3d flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/40 text-slate-200 text-xs font-bold whitespace-nowrap"
            title="Разделить клип в точке курсора"
          >
            <Scissors className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">
              {language === 'ru' ? 'Разделить' : language === 'pl' ? 'Rozetnij' : 'Розрізати'}
            </span>
          </button>

          <button
            onClick={handleGlueClick}
            className="pad-3d flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/40 text-slate-200 text-xs font-bold whitespace-nowrap"
            title="Склеить все куски выбранной дорожки"
          >
            <Link className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">
              {language === 'ru' ? 'Склеить' : language === 'pl' ? 'Połącz' : 'Склеїти'}
            </span>
          </button>

          {selectedClipId && (
            <>
              <button
                onClick={handleDuplicateSelectedClip}
                className="pad-3d flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-cyan-300 text-xs font-bold whitespace-nowrap"
                title={language === 'ru' ? 'Вставить копию выбранного фрагмента на курсор' : 'Дублювати фрагмент на курсор'}
              >
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {language === 'ru' ? 'Дубль' : 'Дубль'}
                </span>
              </button>

              <button
                onClick={handleDeleteSelectedClip}
                className="pad-3d flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-rose-950/40 hover:bg-rose-900/50 border border-rose-500/40 text-rose-300 text-xs font-bold whitespace-nowrap"
                title="Удалить выбранный фрагмент"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {language === 'ru' ? 'Удалить' : 'Видалити'}
                </span>
              </button>
            </>
          )}

          {/* Insert Audio Piece / Instrumental Part Picker */}
          <div className="relative">
            <button
              onClick={() => {
                setIsPartPickerOpen(!isPartPickerOpen);
                setIsChordPickerOpen(false);
                setIsNotePickerOpen(false);
              }}
              className={`pad-3d flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap ${
                isPartPickerOpen
                  ? 'btn-active-orange'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-200'
              }`}
              title={language === 'ru' ? 'Вставить аудио-фрагмент или партию на дорожку' : 'Вставити фрагмент або партію'}
            >
              <Plus className={`w-3.5 h-3.5 ${isPartPickerOpen ? 'text-white' : 'text-cyan-400'}`} />
              <span>{language === 'ru' ? 'Вставка' : 'Фрагмент'}</span>
              <ChevronDown className="w-3 h-3 opacity-80" />
            </button>

            {isPartPickerOpen && (
              <div className="absolute top-full left-0 mt-2 p-3 bg-[#0d1222] border border-cyan-500/40 rounded-xl shadow-2xl z-50 flex flex-col gap-2 w-64">
                <span className="text-[10px] font-bold text-slate-400 uppercase">
                  {language === 'ru'
                    ? 'Вставить на дорожку (на курсор)'
                    : 'Вставити на доріжку (на курсор)'}
                </span>

                <button
                  onClick={() => {
                    setIsPartPickerOpen(false);
                    clipFileInputRef.current?.click();
                  }}
                  className="pad-3d w-full py-2 px-2.5 rounded-lg bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {language === 'ru' ? 'Аудиофайл с устройства...' : 'Аудіофайл з пристрою...'}
                  </span>
                </button>

                <div className="h-px bg-slate-800 my-0.5" />
                <span className="text-[10px] font-bold text-slate-400 uppercase">
                  {language === 'ru' ? 'Партии и сэмплы:' : 'Партії та семпли:'}
                </span>

                <div className="grid grid-cols-1 gap-1.5">
                  {QUICK_PART_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => handleInsertQuickPreset(preset)}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-left text-xs text-slate-200 transition"
                    >
                      <span className="flex items-center gap-2 font-medium truncate">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: preset.color }}
                        />
                        {preset.label}
                      </span>
                      <Plus className="w-3 h-3 text-cyan-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Add Chord Picker */}
          <div className="relative">
            <button
              onClick={() => {
                setIsChordPickerOpen(!isChordPickerOpen);
                setIsNotePickerOpen(false);
                setIsPartPickerOpen(false);
              }}
              className={`pad-3d flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap ${
                isChordPickerOpen
                  ? 'btn-active-orange'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-200'
              }`}
            >
              <Plus className={`w-3.5 h-3.5 ${isChordPickerOpen ? 'text-white' : 'text-purple-400'}`} />
              <span>{language === 'ru' ? 'Аккорд' : 'Акорд'}</span>
              <ChevronDown className="w-3 h-3 opacity-80" />
            </button>

            {isChordPickerOpen && (
              <div className="absolute top-full left-0 mt-2 p-3 bg-[#0d1222] border border-orange-500/40 rounded-xl shadow-2xl z-50 flex flex-col gap-2 w-60">
                <span className="text-[10px] font-bold text-slate-400 uppercase">
                  {language === 'ru' ? 'Добавить аккорд на курсор' : 'Додати акорд на курсор'}
                </span>
                <div className="grid grid-cols-4 gap-1.5 text-xs">
                  {['C', 'D', 'E', 'F', 'G', 'A', 'B', 'Bb'].map((root) => (
                    <button
                      key={root}
                      onClick={() => setSelectedChordRoot(root)}
                      className={`p-1 rounded font-bold ${
                        selectedChordRoot === root
                          ? 'btn-active-orange'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {root}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-[11px] mt-0.5">
                  {['maj', 'min', '7', 'maj7', 'min7', 'sus4'].map((qual) => (
                    <button
                      key={qual}
                      onClick={() => setSelectedChordQuality(qual)}
                      className={`p-1 rounded font-bold ${
                        selectedChordQuality === qual
                          ? 'btn-active-orange'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {qual}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-1 pt-1 border-t border-slate-800/80">
                  <span className="text-[10px] font-bold text-slate-400">
                    {language === 'ru' ? 'Инструмент:' : 'Інструмент:'}
                  </span>
                  <div className="grid grid-cols-4 gap-1">
                    {(['piano', 'guitar', 'synth', 'bass'] as const).map((inst) => (
                      <button
                        key={inst}
                        onClick={() => {
                          setNewChordInstrument(inst);
                          void audioEngine.playChord(selectedChordRoot, selectedChordQuality, inst);
                        }}
                        className={`py-1 rounded text-[10px] font-bold transition ${
                          newChordInstrument === inst
                            ? 'btn-active-orange'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {INSTRUMENT_LABELS[inst]}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={handleAddChordSubmit}
                  className="pad-3d mt-1 w-full py-1.5 bg-gradient-to-r from-cyan-500 to-indigo-600 rounded font-bold text-xs text-white"
                >
                  Вставити {selectedChordRoot}
                  {selectedChordQuality === 'maj' ? '' : selectedChordQuality}
                </button>
              </div>
            )}
          </div>

          {/* Add Note Picker */}
          <div className="relative">
            <button
              onClick={() => {
                setIsNotePickerOpen(!isNotePickerOpen);
                setIsChordPickerOpen(false);
                setIsPartPickerOpen(false);
              }}
              className={`pad-3d flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap ${
                isNotePickerOpen
                  ? 'btn-active-orange'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-200'
              }`}
            >
              <Music className={`w-3.5 h-3.5 ${isNotePickerOpen ? 'text-white' : 'text-emerald-400'}`} />
              <span>Нота</span>
              <ChevronDown className="w-3 h-3 opacity-80" />
            </button>

            {isNotePickerOpen && (
              <div className="absolute top-full left-0 mt-2 p-3 bg-[#0d1222] border border-orange-500/40 rounded-xl shadow-2xl z-50 flex flex-col gap-2 w-60">
                <span className="text-[10px] font-bold text-slate-400 uppercase">
                  {language === 'ru' ? 'Добавить ноту на дорожку' : 'Додати ноту на доріжку'}
                </span>
                <div className="grid grid-cols-4 gap-1.5 text-xs">
                  {['C', 'D', 'E', 'F', 'G', 'A', 'B'].map((pitch) => (
                    <button
                      key={pitch}
                      onClick={() => setSelectedNotePitch(pitch)}
                      className={`p-1 rounded font-bold ${
                        selectedNotePitch === pitch
                          ? 'btn-active-orange'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {pitch}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between gap-1 mt-0.5 text-xs">
                  <span className="text-slate-400">Октава:</span>
                  {[2, 3, 4, 5].map((oct) => (
                    <button
                      key={oct}
                      onClick={() => setSelectedNoteOctave(oct)}
                      className={`px-2 py-0.5 rounded font-bold ${
                        selectedNoteOctave === oct
                          ? 'btn-active-orange'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {oct}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-1 pt-1 border-t border-slate-800/80">
                  <span className="text-[10px] font-bold text-slate-400">
                    {language === 'ru' ? 'Инструмент:' : 'Інструмент:'}
                  </span>
                  <div className="grid grid-cols-4 gap-1">
                    {(['piano', 'guitar', 'synth', 'bass'] as const).map((inst) => (
                      <button
                        key={inst}
                        onClick={() => {
                          setNewNoteInstrument(inst);
                          void audioEngine.playNote(`${selectedNotePitch}${selectedNoteOctave}`, inst);
                        }}
                        className={`py-1 rounded text-[10px] font-bold transition ${
                          newNoteInstrument === inst
                            ? 'btn-active-orange'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {INSTRUMENT_LABELS[inst]}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={handleAddNoteSubmit}
                  className="pad-3d mt-1 w-full py-1.5 bg-gradient-to-r from-emerald-500 to-cyan-500 rounded font-bold text-xs text-white"
                >
                  Вставити {selectedNotePitch}
                  {selectedNoteOctave}
                </button>
              </div>
            )}
          </div>

          <button
            onClick={() => setSnapToGrid(!snapToGrid)}
            className={`pad-3d p-2 rounded-xl border text-xs font-bold flex items-center gap-1 ${
              snapToGrid
                ? 'btn-active-orange'
                : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
            title="Привязка к сетке (Snap to Grid)"
          >
            <Magnet className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right: Smooth Hold-to-Scrub Controls, Auto-Scroll & Zoom */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-xl p-0.5">
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                startHoldButtonScrub(-1);
              }}
              onPointerUp={stopHoldButtonScrub}
              onPointerLeave={stopHoldButtonScrub}
              onPointerCancel={stopHoldButtonScrub}
              className={`pad-3d p-1.5 rounded-lg touch-none ${
                holdDirection === -1
                  ? 'btn-active-orange'
                  : 'text-cyan-400 hover:text-white hover:bg-slate-800'
              }`}
              title={language === 'ru' ? 'Удерживайте для прокрутки назад' : 'Утримуйте для прокрутки назад'}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                startHoldButtonScrub(1);
              }}
              onPointerUp={stopHoldButtonScrub}
              onPointerLeave={stopHoldButtonScrub}
              onPointerCancel={stopHoldButtonScrub}
              className={`pad-3d p-1.5 rounded-lg touch-none ${
                holdDirection === 1
                  ? 'btn-active-orange'
                  : 'text-cyan-400 hover:text-white hover:bg-slate-800'
              }`}
              title={language === 'ru' ? 'Удерживайте для прокрутки вперед' : 'Утримуйте для прокрутки вперед'}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => setAutoScroll(!autoScroll)}
            className={`pad-3d flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap ${
              autoScroll
                ? 'btn-active-orange'
                : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
            title="Автопрокрутка дорожек за курсором"
          >
            <Compass className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Автопрокрутка</span>
          </button>

          <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-xl p-0.5">
            <button
              onClick={() => setZoomLevel((z) => Math.max(0.35, +(z - 0.5).toFixed(2)))}
              className="pad-3d p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800"
              title="Зменшити масштаб"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1 font-mono text-[11px] text-slate-300 tabular-nums">{zoomLevel.toFixed(1)}x</span>
            <button
              onClick={() => setZoomLevel((z) => Math.min(12.0, +(z + 0.5).toFixed(2)))}
              className="pad-3d p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800"
              title="Збільшити масштаб до мілісекунд (або розведіть пальці на доріжках)"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Multi-Track CapCut-Style Gliding DAW Container */}
      <div className="flex border border-slate-800 rounded-2xl overflow-hidden bg-[#0a0d14] shadow-2xl">
        {/* Left Frozen Column: Track Headers & M/S/Volume */}
        <div className="w-36 sm:w-52 shrink-0 border-r border-slate-800/90 bg-[#090d18] z-30 flex flex-col divide-y divide-slate-800/70">
          <div className="h-9 px-3 flex items-center justify-between text-[11px] font-bold text-slate-400 bg-[#0c111d]">
            <span>{language === 'ru' ? 'Дорожки' : 'Доріжки'}</span>
            <span>M / S</span>
          </div>

          <div className="h-9 px-3 flex items-center text-xs font-bold text-purple-300 bg-[#0a0e1a]">
            <span>{language === 'ru' ? 'Аккорды' : 'Акорди'}</span>
          </div>

          {stems.map((stem) => {
            const Icon = STEM_ICONS[stem.type] || Sliders;
            const isAudible = anySoloed ? stem.soloed && !stem.muted : !stem.muted;
            const isSelected = selectedStemId === stem.id;

            return (
              <div
                key={stem.id}
                onClick={() => selectStem(stem.id)}
                className={`h-16 px-2.5 py-1.5 flex flex-col justify-between cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-orange-950/30 border-l-2 border-l-orange-500 ring-1 ring-inset ring-orange-500/35'
                    : 'bg-[#090d18] hover:bg-[#0c1224]'
                } ${!isAudible ? 'opacity-45' : ''}`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 truncate">
                    <div
                      className="w-4 h-4 rounded flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${stem.color}30` }}
                    >
                      <Icon className="w-2.5 h-2.5" style={{ color: stem.color }} />
                    </div>
                    <span className="text-xs font-semibold text-white truncate">
                      {t(stem.type) || stem.name}
                    </span>
                  </div>
                  <span className="text-[9px] font-mono text-slate-400 tabular-nums">
                    {Math.round(stem.volume * 100)}%
                  </span>
                </div>

                <div className="flex items-center gap-1 mt-0.5">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateStem(stem.id, stem.volume, stem.pan, !stem.muted, stem.soloed);
                    }}
                    className={`pad-3d w-5 h-5 rounded text-[9px] font-bold font-mono ${
                      stem.muted
                        ? 'btn-active-orange'
                        : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                    }`}
                  >
                    M
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateStem(stem.id, stem.volume, stem.pan, stem.muted, !stem.soloed);
                    }}
                    className={`pad-3d w-5 h-5 rounded text-[9px] font-bold font-mono ${
                      stem.soloed
                        ? 'btn-active-orange'
                        : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                    }`}
                  >
                    S
                  </button>

                  <input
                    type="range"
                    min="0"
                    max="1.5"
                    step="0.05"
                    value={stem.volume}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      onUpdateStem(
                        stem.id,
                        parseFloat(e.target.value),
                        stem.pan,
                        stem.muted,
                        stem.soloed
                      )
                    }
                    className="flex-1 h-1 bg-slate-800 rounded cursor-pointer ml-1"
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Gliding Viewport: Stationary Left-Anchored White Line + 60/120fps Track Sheet */}
        <div
          ref={viewportRef}
          onPointerDownCapture={handleViewportPointerDownCapture}
          onPointerMoveCapture={handleViewportPointerMoveCapture}
          onPointerUpCapture={handleViewportPointerUpCapture}
          onPointerCancelCapture={handleViewportPointerUpCapture}
          onPointerDown={handleViewportPointerDown}
          onPointerMove={handleViewportPointerMove}
          onPointerUp={handleViewportPointerUp}
          onPointerCancel={handleViewportPointerUp}
          onWheel={handleWheelScrub}
          style={{ touchAction: 'none' }}
          className="flex-1 relative overflow-hidden bg-[#0a0d14] select-none cursor-grab active:cursor-grabbing touch-none"
        >
          {/* Stationary White Cursor Line anchored at the very start of the tracks */}
          <div
            style={{ left: `${CURSOR_START_PX}px` }}
            className="absolute top-0 bottom-0 w-[2px] -ml-[1px] bg-white z-30 pointer-events-none shadow-[0_0_8px_rgba(255,255,255,0.7)]"
          >
            <div className="w-2.5 h-2.5 -ml-[4px] bg-white rotate-45 shadow-sm" />
          </div>

          {/* Track Sheet anchored at CURSOR_START_PX and translated smoothly via GPU translate3d(-px, 0, 0) */}
          <div
            ref={trackSheetRef}
            style={{
              left: `${CURSOR_START_PX}px`,
              width: `${baseTimelineWidth}px`,
              willChange: 'transform',
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              contain: 'layout style',
            }}
            className="relative flex flex-col divide-y divide-slate-800/70"
          >
            {/* 1. CapCut-Style Dot-Separated Chronometer Ruler (00:00 • 00:01 • 00:02 ...) */}
            <div className="h-9 bg-[#0c111d] relative flex items-center overflow-hidden border-b border-slate-800/80">
              {rulerRowNodes}
            </div>

            {/* 2. Chord Progression Track */}
            <div className="h-9 bg-[#090e19] relative flex items-center overflow-hidden border-b border-slate-800/80">
              {chords.map((seg, idx) => {
                const chordLeftPx = safeDuration > 0 ? (seg.time / safeDuration) * baseTimelineWidth : 0;
                const chordWidthPx = safeDuration > 0 ? Math.max(28, (seg.duration / safeDuration) * baseTimelineWidth) : 48;
                const isActive = currentTime >= seg.time && currentTime < seg.time + seg.duration;
                const inst = seg.instrument || 'piano';

                return (
                  <div
                    key={`${seg.chord}-${seg.time}-${idx}`}
                    style={{
                      left: `${chordLeftPx}px`,
                      width: `${chordWidthPx}px`,
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setChordInstrument(inst);
                      setActiveNotePopover(null);
                      setActiveChordPopover({ index: idx, segment: seg, x: e.clientX, y: e.clientY });
                      void audioEngine.playChord(seg.root, seg.quality, inst);
                    }}
                    className={`tile-3d absolute top-1 bottom-1 rounded-md px-1.5 flex items-center justify-between gap-1 text-xs font-bold border cursor-pointer select-none overflow-hidden ${
                      isActive
                        ? 'btn-active-orange'
                        : 'bg-slate-900/85 border-slate-800 text-slate-300 hover:border-orange-500/50 hover:text-white'
                    }`}
                    title="Клікніть для прослуховування, зміни інструменту або видалення"
                  >
                    <span className="truncate">{seg.chord}</span>
                    <span className={`text-[8px] uppercase shrink-0 ${isActive ? 'text-orange-100' : 'text-purple-300/80'}`}>
                      {INSTRUMENT_LABELS[inst]}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* 3. Stem Audio Lanes: Continuous Solid-Filled Cyan Waveforms inside Dark Teal Strips */}
            {stems.map((stem) => {
              const isSelected = selectedStemId === stem.id;
              const isAudible = anySoloed ? stem.soloed && !stem.muted : !stem.muted;
              const stemClips = resolvedClips.filter((c) => c.stemId === stem.id);

              return (
                <div
                  key={stem.id}
                  onClick={() => {
                    if (dragStateRef.current.moved) return;
                    selectStem(stem.id);
                  }}
                  className={`h-16 relative flex items-center transition-colors ${
                    isSelected
                      ? 'bg-orange-950/20 ring-1 ring-inset ring-orange-500/45'
                      : 'bg-[#090c14]'
                  }`}
                >
                  {/* Subtle vertical beat markers */}
                  {barMarkerNodes}

                  {/* Clip Strips rendered in Dark Teal (#0a3138) + Tiled Solid Cyan Mirrored Waveform (#15d2df) */}
                  {stemClips.map((clip) => {
                    const safeStart = Number.isFinite(clip.startTime) ? Math.max(0, clip.startTime) : 0;
                    const safeClipDur = Number.isFinite(clip.duration) ? Math.max(0.25, clip.duration) : 1;
                    const safeOffset = Number.isFinite(clip.offsetTime) ? Math.max(0, clip.offsetTime) : 0;
                    const clipLeft = safeDuration > 0 ? (safeStart / safeDuration) * baseTimelineWidth : 0;
                    const clipWidth = safeDuration > 0 ? (safeClipDur / safeDuration) * baseTimelineWidth : 100;
                    const isClipActive = selectedClipId === clip.id || (!selectedClipId && isSelected);
                    const peaks = clip.waveformPeaks || stem.waveformPeaks || [];
                    const isSample = clip.id.startsWith('sample-') || Boolean(clip.sampleCategory);
                    const isCustomClip = clip.id.startsWith('clip-custom-') || Boolean(clip.audioBuffer);
                    const isStandaloneClip = isSample || isCustomClip;
                    const startRatio = isStandaloneClip ? 0 : Math.max(0, Math.min(0.99, safeOffset / safeDuration));
                    const endRatio = isStandaloneClip
                      ? 1
                      : Math.max(startRatio + 0.005, Math.min(1, (safeOffset + safeClipDur) / safeDuration));
                    const clipLabel = isStandaloneClip
                      ? clip.name || `${t(stem.type)}.wav`
                      : `${t(stem.type) || clip.name}.wav`;
                    const movable = isClipMovable(clip, stemClips.length);
                    const isBeingDragged = activeClipDrag?.clipId === clip.id;

                    return (
                      <div
                        key={clip.id}
                        style={{
                          left: `${clipLeft}px`,
                          width: `${Math.max(28, clipWidth)}px`,
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (dragStateRef.current.moved || clipDragMovedRef.current) {
                            clipDragMovedRef.current = false;
                            return;
                          }
                          if (clipSelectedOnDownRef.current) {
                            clipSelectedOnDownRef.current = false;
                            return;
                          }
                          selectStem(clip.stemId, clip.id);
                        }}
                        onPointerDown={(e) => handleClipStartDrag(e, clip, 'move', stemClips.length)}
                        className={`absolute top-1.5 bottom-1.5 rounded-lg border flex items-center overflow-hidden select-none group ${
                          isBeingDragged
                            ? 'border-cyan-300 bg-[#104f59] ring-2 ring-cyan-400/70 shadow-xl z-20 cursor-grabbing'
                            : isClipActive
                            ? 'border-orange-400 bg-[#0d3e46] ring-1 ring-orange-400/50'
                            : 'border-[#124852] bg-[#0a3138] hover:border-[#1a6875]'
                        } ${movable ? 'cursor-grab' : ''}`}
                      >
                        {/* Left Trim Handle (always visible & touch-friendly when clip is active) */}
                        <div
                          onClick={(e) => e.stopPropagation()}
                          onPointerDown={(e) => handleClipStartDrag(e, clip, 'trim-left', stemClips.length)}
                          className={`absolute left-0 top-0 bottom-0 w-3.5 bg-orange-400/80 hover:bg-orange-400 cursor-ew-resize transition flex items-center justify-center z-20 ${
                            isClipActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                          title="Потягніть для обрізання початку кліпу"
                        >
                          <div className="w-0.5 h-4 bg-white/85 rounded-full" />
                        </div>

                        {/* Solid Cyan Mirrored Waveform (Tiled & Time-Sliced) */}
                        <div className="w-full h-12 flex items-center relative">
                          <ClipWaveformCanvas
                            peaks={peaks}
                            clipWidth={Math.max(28, clipWidth)}
                            startRatio={startRatio}
                            endRatio={endRatio}
                            isAudible={isAudible}
                          />

                          {/* Top-Left Crisp White Filename Label */}
                          <span className="absolute top-0.5 left-2 max-w-[78%] truncate text-[10px] font-medium text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] pointer-events-none z-10">
                            {clipLabel}
                          </span>

                          {/* Drag position badge / movable indicator */}
                          {isBeingDragged ? (
                            <span className="absolute top-0.5 right-2 px-1.5 py-0.5 rounded bg-cyan-500 text-slate-950 font-mono font-black text-[9px] shadow pointer-events-none z-20 tabular-nums">
                              ↔ {formatTime(safeStart, tickStepSec < 1)}
                            </span>
                          ) : (
                            movable && (
                              <span className="absolute top-0.5 right-2 text-[9px] font-bold text-cyan-200/80 pointer-events-none z-10">
                                ⇄
                              </span>
                            )
                          )}

                          {/* Notes Badges placed cleanly at bottom edge */}
                          {clip.notes?.map((nt, nIdx) => {
                            const noteOffsetPct =
                              clip.duration > 0 ? ((nt.time - clip.startTime) / clip.duration) * 100 : 0;
                            const ntInst = (nt.instrument as InstrumentType) || 'piano';
                            return (
                              <div
                                key={`${nt.note}-${nt.time}-${nIdx}`}
                                style={{ left: `${Math.max(2, Math.min(noteOffsetPct, 93))}%` }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setNoteInstrument(ntInst);
                                  setActiveChordPopover(null);
                                  setActiveNotePopover({
                                    clipId: clip.id,
                                    noteIndex: nIdx,
                                    note: nt,
                                    x: e.clientX,
                                    y: e.clientY,
                                  });
                                  void audioEngine.playNote(nt.note, ntInst);
                                }}
                                className="pad-3d absolute bottom-0.5 px-1.5 py-0.5 rounded bg-orange-500 text-white font-black text-[9px] shadow hover:scale-105 cursor-pointer select-none z-20 flex items-center gap-0.5 whitespace-nowrap"
                                title="Клікніть для прослуховування, зміни інструменту або видалення"
                              >
                                <span>{nt.note}</span>
                                <span className="text-[7px] opacity-85 uppercase">
                                  {INSTRUMENT_LABELS[ntInst]?.slice(0, 3)}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        {/* Right Trim Handle (always visible & touch-friendly when clip is active) */}
                        <div
                          onClick={(e) => e.stopPropagation()}
                          onPointerDown={(e) => handleClipStartDrag(e, clip, 'trim-right', stemClips.length)}
                          className={`absolute right-0 top-0 bottom-0 w-3.5 bg-orange-400/80 hover:bg-orange-400 cursor-ew-resize transition flex items-center justify-center z-20 ${
                            isClipActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                          title="Потягніть для обрізання кінця кліпу"
                        >
                          <div className="w-0.5 h-4 bg-white/85 rounded-full" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Secondary Audio-Position Line when Auto-Scroll is manually paused */}
            {!autoScroll && (
              <div
                ref={secondaryMarkerRef}
                style={{ left: '0px', willChange: 'transform' }}
                className="absolute top-0 bottom-0 w-[1.5px] bg-orange-400/80 pointer-events-none z-20"
              />
            )}

            {/* Loop Region Highlight Overlay */}
            {loopRegion.enabled && safeDuration > 0 && (
              <div
                style={{
                  left: `${(loopRegion.start / safeDuration) * baseTimelineWidth}px`,
                  width: `${Math.max(4, ((loopRegion.end - loopRegion.start) / safeDuration) * baseTimelineWidth)}px`,
                }}
                className="absolute top-0 bottom-0 bg-orange-500/12 border-x-2 border-orange-400/70 pointer-events-none z-10"
              />
            )}
          </div>
        </div>
      </div>

      {/* Floating Chord Popover (Audition, Instrument, Deletion) */}
      {activeChordPopover && (
        <div
          style={{
            left: `${Math.min(window.innerWidth - 240, Math.max(12, activeChordPopover.x - 115))}px`,
            top: `${Math.min(window.innerHeight - 200, Math.max(12, activeChordPopover.y + 12))}px`,
          }}
          className="fixed z-50 p-3 rounded-2xl bg-[#0b0f19] border border-orange-500/70 shadow-2xl flex flex-col gap-2.5 min-w-[224px] animate-in fade-in zoom-in-95 duration-150"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
            <span className="text-xs font-black text-orange-300">
              Акорд: {activeChordPopover.segment.chord}
            </span>
            <button
              onClick={() => setActiveChordPopover(null)}
              className="text-slate-400 hover:text-white text-xs px-1"
            >
              ✕
            </button>
          </div>

          <div className="flex items-center gap-1">
            {(['piano', 'guitar', 'synth', 'bass'] as const).map((inst) => (
              <button
                key={inst}
                onClick={() => {
                  setChordInstrument(inst);
                  onUpdateChord?.(activeChordPopover.index, { instrument: inst });
                  void audioEngine.playChord(
                    activeChordPopover.segment.root,
                    activeChordPopover.segment.quality,
                    inst
                  );
                }}
                className={`flex-1 py-1 rounded-lg text-[10px] font-bold transition ${
                  chordInstrument === inst
                    ? 'btn-active-orange'
                    : 'bg-slate-800/80 text-slate-400 hover:text-white'
                }`}
              >
                {INSTRUMENT_LABELS[inst]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-1 border-t border-slate-800/60">
            <button
              onClick={() =>
                void audioEngine.playChord(
                  activeChordPopover.segment.root,
                  activeChordPopover.segment.quality,
                  chordInstrument
                )
              }
              className="pad-3d flex-1 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center justify-center gap-1"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Прослухати</span>
            </button>

            {onDeleteChord && (
              <button
                onClick={() => {
                  onDeleteChord(activeChordPopover.index);
                  setActiveChordPopover(null);
                }}
                className="pad-3d p-2 rounded-xl bg-red-500/20 hover:bg-red-500 text-red-400 hover:text-white text-xs font-bold flex items-center justify-center"
                title="Видалити акорд"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Floating Note Popover (Audition, Instrument, Deletion) */}
      {activeNotePopover && (
        <div
          style={{
            left: `${Math.min(window.innerWidth - 240, Math.max(12, activeNotePopover.x - 115))}px`,
            top: `${Math.min(window.innerHeight - 200, Math.max(12, activeNotePopover.y + 12))}px`,
          }}
          className="fixed z-50 p-3 rounded-2xl bg-[#0b0f19] border border-orange-500/70 shadow-2xl flex flex-col gap-2.5 min-w-[224px] animate-in fade-in zoom-in-95 duration-150"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
            <span className="text-xs font-black text-orange-300">
              Нота: {activeNotePopover.note.note}
            </span>
            <button
              onClick={() => setActiveNotePopover(null)}
              className="text-slate-400 hover:text-white text-xs px-1"
            >
              ✕
            </button>
          </div>

          <div className="flex items-center gap-1">
            {(['piano', 'guitar', 'synth', 'bass'] as const).map((inst) => (
              <button
                key={inst}
                onClick={() => {
                  setNoteInstrument(inst);
                  onUpdateNote?.(activeNotePopover.clipId, activeNotePopover.noteIndex, {
                    instrument: inst,
                  });
                  void audioEngine.playNote(activeNotePopover.note.note, inst);
                }}
                className={`flex-1 py-1 rounded-lg text-[10px] font-bold transition ${
                  noteInstrument === inst
                    ? 'btn-active-orange'
                    : 'bg-slate-800/80 text-slate-400 hover:text-white'
                }`}
              >
                {INSTRUMENT_LABELS[inst]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-1 border-t border-slate-800/60">
            <button
              onClick={() => void audioEngine.playNote(activeNotePopover.note.note, noteInstrument)}
              className="pad-3d flex-1 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Прослухати</span>
            </button>

            {onDeleteNote && (
              <button
                onClick={() => {
                  onDeleteNote(activeNotePopover.clipId, activeNotePopover.noteIndex);
                  setActiveNotePopover(null);
                }}
                className="pad-3d p-2 rounded-xl bg-red-500/20 hover:bg-red-500 text-red-400 hover:text-white text-xs font-bold flex items-center justify-center"
                title="Видалити ноту"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
