import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  TrackItem,
  StemChannel,
  LoopRegion,
  AudioDspSettings,
  Language,
  ViewMode,
  MasteringSettings,
  MasteringPresetType,
  AudioClip,
  SampleItem,
  AmpModelType,
  VoiceModelType,
  ChordSegment,
  StudioDrawerTab,
} from './types/studio';
import { INITIAL_DEMO_TRACKS, buildChordsForDuration, createSamplePeaks } from './data/demoTracks';
import { audioEngine, MASTERING_PRESETS } from './audio/AudioEngine';
import { Sidebar } from './components/Sidebar';
import { StudioHeader } from './components/StudioHeader';
import { ChordProgressionBar } from './components/ChordProgressionBar';
import { MainScreenAudioUpload } from './components/MainScreenAudioUpload';
import { WaveformView } from './components/WaveformView';
import { SmartMetronome } from './components/SmartMetronome';
import { StemMixer } from './components/StemMixer';
import { MultiTrackTimeline } from './components/MultiTrackTimeline';
import { DedicatedMixingView } from './components/DedicatedMixingView';
import { MasteringPanel } from './components/MasteringPanel';
import { AiMixingChat } from './components/AiMixingChat';
import { TransportBar } from './components/TransportBar';
import { TrackLibraryModal } from './components/TrackLibraryModal';
import { ExportModal } from './components/ExportModal';
import { BackendCodeModal } from './components/BackendCodeModal';
import { PWAInstallModal } from './components/PWAInstallModal';
import { StemSeparationModal } from './components/StemSeparationModal';
import { StudioDrawer } from './components/StudioDrawer';
import { getTranslation } from './i18n/translations';
import {
  loadUserTracks,
  saveUserTrack,
  updateUserTrackMeta,
  getUserTrackRecord,
  deleteUserTrack,
  stripTrackAudioBuffers,
} from './storage/trackStorage';

const SESSION_STORAGE_KEY = 'trembita_active_session_v1';

interface SavedStudioSession {
  trackId: string;
  demoTrackPatch?: {
    bpm: number;
    timeSignature: '4/4' | '3/4' | '6/8';
    chords: ChordSegment[];
    clips?: AudioClip[];
    stems: Array<{
      id: string;
      volume: number;
      pan: number;
      muted: boolean;
      soloed: boolean;
      eqLow?: number;
      eqMid?: number;
      eqHigh?: number;
      compression?: number;
      drive?: number;
      reverbSend?: number;
      delaySend?: number;
    }>;
  };
  viewMode: ViewMode;
  language: Language;
  playbackTime: number;
  loopRegion: LoopRegion;
  dspSettings: AudioDspSettings;
  masteringSettings: MasteringSettings;
  metronomeEnabled: boolean;
  metronomeVolume: number;
  savedAt: number;
}

const DEFAULT_MASTERING_SETTINGS: MasteringSettings = {
  enabled: true,
  preset: 'streaming',
  eq32: 0.0,
  eq64: 0.6,
  eq125: 0.2,
  eq500: 0.0,
  eq1k: 0.0,
  eq2k: 0.4,
  eq6k: 0.6,
  eq12k: 0.8,
  compressorThreshold: -14,
  compressorRatio: 2.2,
  compressorGain: 0.0,
  limiterCeiling: -1.0,
  reverbMix: 0.0,
  stereoWidth: 1.0,
  isBypassed: false,
};

function readSavedSession(): SavedStudioSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedStudioSession;
    if (!parsed || typeof parsed.trackId !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

function buildInitialDemoTrack(saved: SavedStudioSession | null): TrackItem {
  const baseDemo =
    (saved && INITIAL_DEMO_TRACKS.find((t) => t.id === saved.trackId)) || INITIAL_DEMO_TRACKS[0];
  if (!saved || saved.trackId !== baseDemo.id || !saved.demoTrackPatch) {
    return baseDemo;
  }
  const patch = saved.demoTrackPatch;
  return {
    ...baseDemo,
    bpm: Number.isFinite(patch.bpm) ? patch.bpm : baseDemo.bpm,
    timeSignature: patch.timeSignature || baseDemo.timeSignature,
    chords: Array.isArray(patch.chords) && patch.chords.length > 0 ? patch.chords : baseDemo.chords,
    clips: Array.isArray(patch.clips) ? patch.clips : baseDemo.clips,
    stems: baseDemo.stems.map((stem) => {
      const sp = patch.stems?.find((p) => p.id === stem.id);
      return sp ? { ...stem, ...sp } : stem;
    }),
  };
}

export default function App() {
  const initialSessionRef = useRef<SavedStudioSession | null>(readSavedSession());
  const savedSession = initialSessionRef.current;

  const [language, setLanguage] = useState<Language>(
    savedSession?.language && ['uk', 'pl', 'ru', 'en'].includes(savedSession.language)
      ? savedSession.language
      : 'uk'
  );
  const [viewMode, setViewMode] = useState<ViewMode>(savedSession?.viewMode || 'mixer');
  const [tracks, setTracks] = useState<TrackItem[]>(INITIAL_DEMO_TRACKS);
  const [currentTrack, setCurrentTrack] = useState<TrackItem>(() =>
    buildInitialDemoTrack(savedSession)
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(
    typeof savedSession?.playbackTime === 'number' && Number.isFinite(savedSession.playbackTime)
      ? savedSession.playbackTime
      : 0
  );
  const [currentBeat, setCurrentBeat] = useState<number>(1);
  const [isDownbeat, setIsDownbeat] = useState<boolean>(true);

  // Sidebar & AI Chat state
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [isAiChatOpen, setIsAiChatOpen] = useState<boolean>(false);

  // TREMBITA Studio Drawer & Separation Modals state
  const [isSeparationModalOpen, setIsSeparationModalOpen] = useState<boolean>(false);
  const [separationFile, setSeparationFile] = useState<File | null>(null);
  const [isStudioDrawerOpen, setIsStudioDrawerOpen] = useState<boolean>(false);
  const [activeDrawerTab, setActiveDrawerTab] = useState<StudioDrawerTab>('agent');

  // Practice tools state
  const [loopRegion, setLoopRegion] = useState<LoopRegion>(
    savedSession?.loopRegion && Number.isFinite(savedSession.loopRegion.start)
      ? savedSession.loopRegion
      : {
          enabled: false,
          start: 0,
          end: 16,
        }
  );

  const [dspSettings, setDspSettings] = useState<AudioDspSettings>(
    savedSession?.dspSettings && Number.isFinite(savedSession.dspSettings.tempoMultiplier)
      ? savedSession.dspSettings
      : {
          pitchSemitones: 0,
          tempoMultiplier: 1.0,
        }
  );

  // 8-Band AI Mastering Studio state
  const [masteringSettings, setMasteringSettings] = useState<MasteringSettings>(
    savedSession?.masteringSettings
      ? { ...DEFAULT_MASTERING_SETTINGS, ...savedSession.masteringSettings }
      : DEFAULT_MASTERING_SETTINGS
  );

  const [metronomeEnabled, setMetronomeEnabled] = useState<boolean>(
    Boolean(savedSession?.metronomeEnabled)
  );
  const [metronomeVolume, setMetronomeVolume] = useState<number>(
    typeof savedSession?.metronomeVolume === 'number' && Number.isFinite(savedSession.metronomeVolume)
      ? savedSession.metronomeVolume
      : 0.7
  );

  // Modals state
  const [isLibraryOpen, setIsLibraryOpen] = useState<boolean>(false);
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const [isBackendModalOpen, setIsBackendModalOpen] = useState<boolean>(false);
  const [isPwaGuideOpen, setIsPwaGuideOpen] = useState<boolean>(false);
  const [isMobileMixerOpen, setIsMobileMixerOpen] = useState<boolean>(true);
  const [loadingTrackMsg, setLoadingTrackMsg] = useState<string | null>(null);
  const trackLoadReqIdRef = useRef<number>(0);

  const currentTrackRef = useRef<TrackItem>(currentTrack);
  currentTrackRef.current = currentTrack;

  const isTargetDemoTrack = Boolean(
    savedSession?.trackId && INITIAL_DEMO_TRACKS.some((t) => t.id === savedSession.trackId)
  );
  const pendingRestoreTrackIdRef = useRef<string | null>(
    savedSession?.trackId && !isTargetDemoTrack ? savedSession.trackId : null
  );
  const pendingRestoreTimeRef = useRef<number | null>(
    typeof savedSession?.playbackTime === 'number' && Number.isFinite(savedSession.playbackTime)
      ? savedSession.playbackTime
      : null
  );
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const lastSessionWriteRef = useRef<number>(0);

  const latestSessionSnapshotRef = useRef({
    viewMode,
    language,
    loopRegion,
    dspSettings,
    masteringSettings,
    metronomeEnabled,
    metronomeVolume,
  });
  latestSessionSnapshotRef.current = {
    viewMode,
    language,
    loopRegion,
    dspSettings,
    masteringSettings,
    metronomeEnabled,
    metronomeVolume,
  };

  const persistSessionToLocalStorage = useCallback((overridePlaybackTime?: number) => {
    try {
      const track = currentTrackRef.current;
      // Don't overwrite a pending user track ID while IndexedDB hydration hasn't finished yet
      if (pendingRestoreTrackIdRef.current && pendingRestoreTrackIdRef.current !== track.id) {
        return;
      }
      const snap = latestSessionSnapshotRef.current;
      const playPos =
        typeof overridePlaybackTime === 'number'
          ? overridePlaybackTime
          : audioEngine.getIsPlaying()
          ? audioEngine.getSmoothCurrentTime()
          : audioEngine.getCurrentTime();

      const payload: SavedStudioSession = {
        trackId: track.id,
        demoTrackPatch:
          track.sourceType === 'demo'
            ? {
                bpm: track.bpm,
                timeSignature: track.timeSignature,
                chords: track.chords,
                clips: track.clips,
                stems: track.stems.map((s) => ({
                  id: s.id,
                  volume: s.volume,
                  pan: s.pan,
                  muted: s.muted,
                  soloed: s.soloed,
                  eqLow: s.eqLow,
                  eqMid: s.eqMid,
                  eqHigh: s.eqHigh,
                  compression: s.compression,
                  drive: s.drive,
                  reverbSend: s.reverbSend,
                  delaySend: s.delaySend,
                })),
              }
            : undefined,
        viewMode: snap.viewMode,
        language: snap.language,
        playbackTime: Number.isFinite(playPos) ? Math.max(0, playPos) : 0,
        loopRegion: snap.loopRegion,
        dspSettings: snap.dspSettings,
        masteringSettings: snap.masteringSettings,
        metronomeEnabled: snap.metronomeEnabled,
        metronomeVolume: snap.metronomeVolume,
        savedAt: Date.now(),
      };
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
      lastSessionWriteRef.current = Date.now();
    } catch {
      // Ignore quota / private browsing errors safely
    }
  }, []);

  // Keep Screen Awake while playing & re-acquire after standby wake
  useEffect(() => {
    let cancelled = false;
    const navWithWakeLock = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinel> };
    };

    const acquireWakeLock = async () => {
      if (!isPlaying || !navWithWakeLock.wakeLock || document.visibilityState !== 'visible') return;
      try {
        if (wakeLockRef.current) return;
        const sentinel = await navWithWakeLock.wakeLock.request('screen');
        if (cancelled) {
          void sentinel.release().catch(() => {});
          return;
        }
        wakeLockRef.current = sentinel;
        sentinel.addEventListener('release', () => {
          if (wakeLockRef.current === sentinel) {
            wakeLockRef.current = null;
          }
        });
      } catch {
        // Ignore if battery saver / unsupported
      }
    };

    const releaseWakeLock = async () => {
      if (wakeLockRef.current) {
        try {
          await wakeLockRef.current.release();
        } catch {
          // ignore
        }
        wakeLockRef.current = null;
      }
    };

    if (isPlaying) {
      void acquireWakeLock();
    } else {
      void releaseWakeLock();
    }

    const onVisChange = () => {
      if (document.visibilityState === 'visible' && isPlaying) {
        void acquireWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisChange);
      void releaseWakeLock();
    };
  }, [isPlaying]);

  // Flush session & IndexedDB metadata on standby/backgrounding + resume WebAudio cleanly on wake
  useEffect(() => {
    const flushNow = () => {
      persistSessionToLocalStorage();
      if (currentTrackRef.current.sourceType !== 'demo') {
        void updateUserTrackMeta(currentTrackRef.current);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushNow();
      } else if (document.visibilityState === 'visible') {
        void audioEngine.resumeOnWake().then(() => {
          setIsPlaying(audioEngine.getIsPlaying());
        });
      }
    };

    const handlePageShow = () => {
      void audioEngine.resumeOnWake().then(() => {
        setIsPlaying(audioEngine.getIsPlaying());
      });
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('beforeunload', flushNow);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('beforeunload', flushNow);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [persistSessionToLocalStorage]);

  // Persist changes to settings/track metadata smoothly
  useEffect(() => {
    const timer = window.setTimeout(() => {
      persistSessionToLocalStorage();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [
    currentTrack,
    viewMode,
    language,
    loopRegion,
    dspSettings,
    masteringSettings,
    metronomeEnabled,
    metronomeVolume,
    persistSessionToLocalStorage,
  ]);

  // Debounced metadata sync for saved user tracks when user edits BPM, chords, clips, or mixer FX
  useEffect(() => {
    if (currentTrack.sourceType === 'demo') return;
    const timer = window.setTimeout(() => {
      void updateUserTrackMeta(currentTrack);
      setTracks((prev) =>
        prev.map((t) => (t.id === currentTrack.id ? stripTrackAudioBuffers(currentTrack) : t))
      );
    }, 450);
    return () => window.clearTimeout(timer);
  }, [currentTrack]);

  // Initialize track in audio engine (preserving restored playback position if applicable)
  useEffect(() => {
    audioEngine.loadTrack(currentTrack);
    audioEngine.setLoopRegion(loopRegion);
    audioEngine.setDspSettings(dspSettings);
    audioEngine.setMasteringSettings(masteringSettings);
    audioEngine.setMetronome(metronomeEnabled, metronomeVolume);

    audioEngine.setTimeUpdateCallback((time) => {
      setCurrentTime(time);
      const now = Date.now();
      if (now - lastSessionWriteRef.current > 1500) {
        persistSessionToLocalStorage(time);
      }
    });

    audioEngine.setBeatCallback((beat, isDown) => {
      setCurrentBeat(beat);
      setIsDownbeat(isDown);
    });

    const awaitingDifferentTrack =
      pendingRestoreTrackIdRef.current && pendingRestoreTrackIdRef.current !== currentTrack.id;

    if (!awaitingDifferentTrack && pendingRestoreTimeRef.current !== null) {
      const restoreT = Math.max(0, Math.min(currentTrack.duration, pendingRestoreTimeRef.current));
      pendingRestoreTimeRef.current = null;
      if (restoreT > 0) {
        audioEngine.seek(restoreT);
        setCurrentTime(restoreT);
      } else {
        setCurrentTime(0);
      }
    } else if (!awaitingDifferentTrack) {
      setCurrentTime(0);
    }

    setIsPlaying(false);
  }, [currentTrack.id]);

  // Sync loop changes
  useEffect(() => {
    audioEngine.setLoopRegion(loopRegion);
  }, [loopRegion]);

  // Sync DSP changes (pitch & tempo)
  useEffect(() => {
    audioEngine.setDspSettings(dspSettings);
  }, [dspSettings]);

  // Sync mastering settings
  useEffect(() => {
    audioEngine.setMasteringSettings(masteringSettings);
  }, [masteringSettings]);

  // Sync metronome settings
  useEffect(() => {
    audioEngine.setMetronome(metronomeEnabled, metronomeVolume);
  }, [metronomeEnabled, metronomeVolume]);

  // Keep live track clips/metadata synced with AudioEngine without resetting playback
  useEffect(() => {
    audioEngine.syncTrackState(currentTrack);
  }, [currentTrack]);

  const handlePlay = useCallback(() => {
    audioEngine.play();
    setIsPlaying(true);
  }, []);

  const handlePause = useCallback(() => {
    audioEngine.pause();
    setIsPlaying(false);
    persistSessionToLocalStorage();
  }, [persistSessionToLocalStorage]);

  const handleStop = useCallback(() => {
    audioEngine.stop();
    setIsPlaying(false);
    setCurrentTime(0);
    persistSessionToLocalStorage(0);
  }, [persistSessionToLocalStorage]);

  const handleSeek = useCallback((time: number) => {
    audioEngine.seek(time);
    setCurrentTime(time);
    persistSessionToLocalStorage(time);
  }, [persistSessionToLocalStorage]);

  const handleToggleLoop = useCallback(() => {
    setLoopRegion((prev) => ({
      ...prev,
      enabled: !prev.enabled,
    }));
  }, []);

  const handleUpdateStem = useCallback(
    (stemId: string, volume: number, pan: number, muted: boolean, soloed: boolean) => {
      audioEngine.updateStemParameters(stemId, volume, pan, muted, soloed);
      setCurrentTrack((prev) => ({
        ...prev,
        stems: prev.stems.map((s) =>
          s.id === stemId ? { ...s, volume, pan, muted, soloed } : s
        ),
      }));
    },
    []
  );

  const handleResetMixer = useCallback(() => {
    currentTrack.stems.forEach((s) => {
      audioEngine.updateStemParameters(s.id, 1.0, 0, false, false);
    });
    setCurrentTrack((prev) => ({
      ...prev,
      stems: prev.stems.map((s) => ({
        ...s,
        volume: 1.0,
        pan: 0,
        muted: false,
        soloed: false,
      })),
    }));
  }, [currentTrack]);

  const handleSelectTrack = useCallback(
    async (
      track: TrackItem,
      restorePlaybackTime?: number,
      preserveSessionSettings: boolean = false
    ) => {
      // If clicking the already loaded active track that already has buffers in memory, just keep it ready
      if (
        track.id === currentTrackRef.current.id &&
        currentTrackRef.current.stems.some((s) => Boolean(s.audioBuffer))
      ) {
        return;
      }

      const reqId = ++trackLoadReqIdRef.current;
      audioEngine.stop();
      audioEngine.releaseAllBuffers();

      // If switching to a persisted user track whose PCM buffers were unloaded to save RAM, re-hydrate seamlessly
      const needsHydration =
        track.sourceType === 'user' &&
        track.stems.every((s) => !s.audioBuffer);

      let readyTrack = track;
      if (needsHydration) {
        try {
          setLoadingTrackMsg(
            language === 'ru'
              ? `Загрузка "${track.title}"...`
              : `Завантаження "${track.title}"...`
          );
          const rec = await getUserTrackRecord(track.id);
          if (reqId !== trackLoadReqIdRef.current) return;
          if (rec?.audioBlob) {
            const fakeFile = new File([rec.audioBlob], `${track.title}.audio`, {
              type: rec.audioBlob.type || 'audio/mpeg',
            });
            const { stems: freshStems } = await audioEngine.separateUploadedAudio(
              fakeFile,
              (pct) => {
                if (reqId === trackLoadReqIdRef.current) {
                  setLoadingTrackMsg(
                    language === 'ru'
                      ? `Подготовка "${track.title}": ${pct}%`
                      : `Підготовка "${track.title}": ${pct}%`
                  );
                }
              },
              rec.separationMode || '8_stems'
            );
            if (reqId !== trackLoadReqIdRef.current) return;

            // Merge user's saved mixer levels, pan, mute/solo & FX settings onto fresh Hi-Fi buffers
            const mergedStems = freshStems.map((fs, idx) => {
              const savedStem = track.stems.find((s) => s.id === fs.id) || track.stems[idx];
              return savedStem ? { ...savedStem, audioBuffer: fs.audioBuffer } : fs;
            });
            readyTrack = { ...track, stems: mergedStems };
          }
        } catch (err) {
          console.warn('Track re-hydration failed, opening metadata fallback:', err);
        } finally {
          if (reqId === trackLoadReqIdRef.current) {
            setLoadingTrackMsg(null);
          }
        }
      }

      if (reqId !== trackLoadReqIdRef.current) return;
      pendingRestoreTrackIdRef.current = null;
      pendingRestoreTimeRef.current =
        typeof restorePlaybackTime === 'number' && Number.isFinite(restorePlaybackTime)
          ? restorePlaybackTime
          : null;

      setCurrentTrack(readyTrack);
      if (!preserveSessionSettings) {
        setLoopRegion({
          enabled: false,
          start: 0,
          end: Math.min(16, readyTrack.duration),
        });
        setDspSettings({
          pitchSemitones: 0,
          tempoMultiplier: readyTrack.originalBpm > 0 ? readyTrack.bpm / readyTrack.originalBpm : 1.0,
        });
      }
    },
    [language]
  );

  const handleSelectTrackRef = useRef(handleSelectTrack);
  handleSelectTrackRef.current = handleSelectTrack;

  // Restore user's uploaded tracks from IndexedDB on startup & auto-restore last active track + playback position
  useEffect(() => {
    let active = true;
    loadUserTracks().then((savedTracks) => {
      if (!active || savedTracks.length === 0) {
        pendingRestoreTrackIdRef.current = null;
        return;
      }
      setTracks((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const uniqueSaved = savedTracks
          .filter((t) => !existingIds.has(t.id))
          .map(stripTrackAudioBuffers);
        return [...uniqueSaved, ...prev];
      });

      const targetId = pendingRestoreTrackIdRef.current;
      if (targetId && currentTrackRef.current.id !== targetId) {
        const targetUserTrack = savedTracks.find((t) => t.id === targetId);
        if (targetUserTrack) {
          void handleSelectTrackRef.current(
            targetUserTrack,
            pendingRestoreTimeRef.current ?? 0,
            true
          );
          return;
        }
      }
      pendingRestoreTrackIdRef.current = null;
    });
    return () => {
      active = false;
    };
  }, []);

  const handleAddNewTrack = useCallback((newTrack: TrackItem) => {
    const compactMeta = stripTrackAudioBuffers(newTrack);
    setTracks((prev) => [compactMeta, ...prev.filter((t) => t.id !== compactMeta.id)]);
  }, []);

  const handleAddNewTrackAndSelect = useCallback(
    (newTrack: TrackItem) => {
      const compactMeta = stripTrackAudioBuffers(newTrack);
      setTracks((prev) => [compactMeta, ...prev.filter((t) => t.id !== compactMeta.id)]);
      void handleSelectTrack(newTrack);
    },
    [handleSelectTrack]
  );

  const handleDeleteSavedTrack = useCallback(async (trackId: string) => {
    await deleteUserTrack(trackId);
    setTracks((prev) => prev.filter((t) => t.id !== trackId));
    setCurrentTrack((prev) => {
      if (prev.id === trackId) {
        audioEngine.stop();
        audioEngine.releaseAllBuffers();
        return INITIAL_DEMO_TRACKS[0];
      }
      return prev;
    });
  }, []);

  const handleHeaderFileUpload = useCallback(async (file: File) => {
    try {
      setLoadingTrackMsg(
        language === 'ru' ? `Загрузка "${file.name}"...` : `Завантаження "${file.name}"...`
      );
      const { stems, duration } = await audioEngine.separateUploadedAudio(
        file,
        (pct) => {
          setLoadingTrackMsg(
            language === 'ru' ? `Обработка: ${pct}%` : `Обробка: ${pct}%`
          );
        },
        '8_stems'
      );
      const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
      const cappedDuration = Math.min(duration, 600);
      const newTrack: TrackItem = {
        id: `user-${Date.now()}`,
        title: cleanTitle,
        artist: 'Внутрішня пам’ять',
        genre: 'Власний аудіозапис',
        bpm: 120,
        originalBpm: 120,
        key: 'C',
        timeSignature: '4/4',
        duration: cappedDuration,
        coverGradient: 'from-cyan-600/20 via-indigo-600/20 to-neutral-900',
        sourceType: 'user',
        status: 'ready',
        isHiFi: true,
        chords: buildChordsForDuration(cappedDuration),
        stems,
        clips: stems.map((s, idx) => ({
          id: `clip-${s.id}-${idx}`,
          stemId: s.id,
          startTime: 0,
          duration: cappedDuration,
          offsetTime: 0,
          name: s.name,
          color: s.color,
          waveformPeaks: s.waveformPeaks,
        })),
      };
      await saveUserTrack(newTrack, file, '8_stems');
      handleAddNewTrackAndSelect(newTrack);
    } catch (e) {
      console.error('Header upload failed:', e);
    } finally {
      setLoadingTrackMsg(null);
    }
  }, [handleAddNewTrackAndSelect, language]);

  const handleChangeBpm = useCallback((newBpm: number) => {
    setCurrentTrack((prev) => {
      const multiplier = newBpm / prev.originalBpm;
      setDspSettings((dsp) => ({ ...dsp, tempoMultiplier: multiplier }));
      return { ...prev, bpm: newBpm };
    });
  }, []);

  const handleChangeTimeSignature = useCallback((ts: '4/4' | '3/4' | '6/8') => {
    setCurrentTrack((prev) => ({ ...prev, timeSignature: ts }));
  }, []);

  const handleOpenSeparationModal = useCallback((file?: File) => {
    setSeparationFile(file || null);
    setIsSeparationModalOpen(true);
  }, []);

  const handleOpenDrawer = useCallback((tab: StudioDrawerTab) => {
    setActiveDrawerTab(tab);
    setIsStudioDrawerOpen(true);
  }, []);

  const handleSplitClip = useCallback((stemId: string, time: number) => {
    setCurrentTrack((prev) => {
      const existingClips: AudioClip[] =
        prev.clips && prev.clips.length > 0
          ? prev.clips
          : prev.stems.map((s, idx) => ({
              id: `clip-${s.id}-${idx}`,
              stemId: s.id,
              startTime: 0,
              duration: prev.duration,
              offsetTime: 0,
              name: s.name,
              color: s.color,
              waveformPeaks: s.waveformPeaks,
            }));

      const clipToSplit = existingClips.find(
        (c) => c.stemId === stemId && time > c.startTime + 0.08 && time < c.startTime + c.duration - 0.08
      );

      if (!clipToSplit) return prev;

      const firstDuration = time - clipToSplit.startTime;
      const secondDuration = clipToSplit.duration - firstDuration;
      const splitStamp = Date.now();

      const clip1: AudioClip = {
        ...clipToSplit,
        id: `${clipToSplit.id}-a-${splitStamp}`,
        duration: firstDuration,
      };

      const clip2: AudioClip = {
        ...clipToSplit,
        id: `${clipToSplit.id}-b-${splitStamp}`,
        startTime: time,
        offsetTime: clipToSplit.offsetTime + firstDuration,
        duration: secondDuration,
      };

      const updatedClips = existingClips
        .filter((c) => c.id !== clipToSplit.id)
        .concat([clip1, clip2]);

      const nextTrack = { ...prev, clips: updatedClips };
      audioEngine.syncTrackState(nextTrack);
      return nextTrack;
    });
    audioEngine.resyncIfPlaying();
  }, []);

  const handleGlueClips = useCallback((stemId: string) => {
    setCurrentTrack((prev) => {
      const stem = prev.stems.find((s) => s.id === stemId);
      if (!stem) return prev;

      const mergedClip: AudioClip = {
        id: `merged-${stemId}-${Date.now()}`,
        stemId,
        startTime: 0,
        duration: prev.duration,
        offsetTime: 0,
        name: `${stem.name} (Merged)`,
        color: stem.color,
        waveformPeaks: stem.waveformPeaks,
      };

      const filteredClips = (prev.clips || []).filter((c) => c.stemId !== stemId);
      const nextTrack = { ...prev, clips: [...filteredClips, mergedClip] };
      audioEngine.syncTrackState(nextTrack);
      return nextTrack;
    });
    audioEngine.resyncIfPlaying();
  }, []);

  const handleUpdateClip = useCallback((clipId: string, updates: Partial<AudioClip>) => {
    setCurrentTrack((prev) => {
      const baseClips: AudioClip[] =
        prev.clips && prev.clips.length > 0
          ? prev.clips
          : prev.stems.map((s, idx) => ({
              id: `clip-default-${s.id}-${idx}`,
              stemId: s.id,
              startTime: 0,
              duration: Math.max(1, prev.duration),
              offsetTime: 0,
              name: s.name,
              color: s.color,
              waveformPeaks: s.waveformPeaks,
            }));

      const nextClips = baseClips.map((c) => (c.id === clipId ? { ...c, ...updates } : c));
      const updatedTarget = nextClips.find((c) => c.id === clipId);
      const maxEnd = updatedTarget ? updatedTarget.startTime + updatedTarget.duration : prev.duration;
      const nextDuration = Math.min(600, Math.max(prev.duration, maxEnd));
      const nextTrack = {
        ...prev,
        duration: nextDuration,
        clips: nextClips,
      };
      audioEngine.syncTrackState(nextTrack);
      return nextTrack;
    });
  }, []);

  const handleDeleteClip = useCallback((clipId: string) => {
    setCurrentTrack((prev) => {
      const baseClips: AudioClip[] =
        prev.clips && prev.clips.length > 0
          ? prev.clips
          : prev.stems.map((s, idx) => ({
              id: `clip-default-${s.id}-${idx}`,
              stemId: s.id,
              startTime: 0,
              duration: Math.max(1, prev.duration),
              offsetTime: 0,
              name: s.name,
              color: s.color,
              waveformPeaks: s.waveformPeaks,
            }));

      const nextTrack = {
        ...prev,
        clips: baseClips.filter((c) => c.id !== clipId),
      };
      audioEngine.syncTrackState(nextTrack);
      return nextTrack;
    });
    audioEngine.resyncIfPlaying();
  }, []);

  const handleDuplicateClip = useCallback((clipId: string, insertAtTime?: number) => {
    setCurrentTrack((prev) => {
      const baseClips: AudioClip[] =
        prev.clips && prev.clips.length > 0
          ? prev.clips
          : prev.stems.map((s, idx) => ({
              id: `clip-default-${s.id}-${idx}`,
              stemId: s.id,
              startTime: 0,
              duration: Math.max(1, prev.duration),
              offsetTime: 0,
              name: s.name,
              color: s.color,
              waveformPeaks: s.waveformPeaks,
            }));

      const sourceClip = baseClips.find((c) => c.id === clipId);
      if (!sourceClip) return prev;

      const targetStart =
        typeof insertAtTime === 'number' && Number.isFinite(insertAtTime)
          ? Math.max(0, Math.min(580, insertAtTime))
          : Math.min(580, sourceClip.startTime + sourceClip.duration + 0.15);

      const srcName = sourceClip.name || 'Clip';
      const dupClip: AudioClip = {
        ...sourceClip,
        id: `${sourceClip.id}-copy-${Date.now()}-${Math.floor(Math.random() * 100)}`,
        startTime: targetStart,
        name: srcName.includes('Copy') ? srcName : `${srcName} (Copy)`,
      };

      const nextDuration = Math.min(600, Math.max(prev.duration, targetStart + dupClip.duration));
      const nextTrack = {
        ...prev,
        duration: nextDuration,
        clips: [...baseClips, dupClip],
      };
      audioEngine.syncTrackState(nextTrack);
      return nextTrack;
    });
    audioEngine.resyncIfPlaying();
  }, []);

  const handleInsertAudioClip = useCallback(async (stemId: string, time: number, file: File) => {
    try {
      const { buffer, duration: clipDur, peaks } = await audioEngine.decodeAudioClipFile(file);
      const safeStart = Math.max(0, Math.min(580, Number.isFinite(time) ? time : 0));
      const clampedDur = Math.max(0.25, Math.min(180, clipDur));
      const cleanName = file.name.replace(/\.[^/.]+$/, '') || 'Audio Clip';

      setCurrentTrack((prev) => {
        const stem = prev.stems.find((s) => s.id === stemId) || prev.stems[0];
        if (!stem) return prev;

        const baseClips: AudioClip[] =
          prev.clips && prev.clips.length > 0
            ? prev.clips
            : prev.stems.map((s, idx) => ({
                id: `clip-default-${s.id}-${idx}`,
                stemId: s.id,
                startTime: 0,
                duration: Math.max(1, prev.duration),
                offsetTime: 0,
                name: s.name,
                color: s.color,
                waveformPeaks: s.waveformPeaks,
              }));

        const inserted: AudioClip = {
          id: `clip-custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          stemId: stem.id,
          startTime: safeStart,
          duration: clampedDur,
          offsetTime: 0,
          name: cleanName,
          color: stem.color,
          waveformPeaks: peaks,
          audioBuffer: buffer,
        };

        const nextDuration = Math.min(600, Math.max(prev.duration, safeStart + clampedDur));
        const nextTrack = {
          ...prev,
          duration: nextDuration,
          clips: [...baseClips, inserted],
        };
        audioEngine.syncTrackState(nextTrack);
        return nextTrack;
      });
      audioEngine.resyncIfPlaying();
    } catch {
      // Ignore corrupt or unsupported clip decode safely
    }
  }, []);

  const handleAddNote = useCallback(
    (clipId: string, note: string, time: number, instrument: 'piano' | 'guitar' | 'synth' | 'bass' = 'piano') => {
      setCurrentTrack((prev) => {
        const baseClips: AudioClip[] =
          prev.clips && prev.clips.length > 0
            ? prev.clips
            : prev.stems.map((s, idx) => ({
                id: `clip-default-${s.id}-${idx}`,
                stemId: s.id,
                startTime: 0,
                duration: Math.max(1, prev.duration),
                offsetTime: 0,
                name: s.name,
                color: s.color,
                waveformPeaks: s.waveformPeaks,
              }));

        return {
          ...prev,
          clips: baseClips.map((c) =>
            c.id === clipId
              ? { ...c, notes: [...(c.notes || []), { time, note, instrument }] }
              : c
          ),
        };
      });
    },
    []
  );

  const handleUpdateNote = useCallback(
    (clipId: string, noteIndex: number, updates: { instrument?: 'piano' | 'guitar' | 'synth' | 'bass'; note?: string }) => {
      setCurrentTrack((prev) => ({
        ...prev,
        clips: (prev.clips || []).map((c) =>
          c.id === clipId
            ? {
                ...c,
                notes: (c.notes || []).map((n, idx) =>
                  idx === noteIndex ? { ...n, ...updates } : n
                ),
              }
            : c
        ),
      }));
    },
    []
  );

  const handleDeleteNote = useCallback((clipId: string, noteIndex: number) => {
    setCurrentTrack((prev) => ({
      ...prev,
      clips: (prev.clips || []).map((c) =>
        c.id === clipId
          ? { ...c, notes: (c.notes || []).filter((_, idx) => idx !== noteIndex) }
          : c
      ),
    }));
  }, []);

  const handleAddChord = useCallback(
    (chordName: string, time: number, instrument: 'piano' | 'guitar' | 'synth' | 'bass' = 'piano') => {
      setCurrentTrack((prev) => {
        const rootMatch = chordName.match(/^[A-G][b#]?/) || ['C'];
        const root = rootMatch[0];
        const qualityStr = chordName.slice(root.length) || 'maj';
        const validQualities = ['maj', 'min', '7', 'maj7', 'min7', 'dim', 'sus4'];
        const quality = (validQualities.includes(qualityStr) ? qualityStr : 'maj') as any;

        const newSegment: ChordSegment = {
          time: Math.round(time),
          duration: 4,
          chord: chordName,
          root,
          quality,
          instrument,
        };

        const sorted = [...prev.chords.filter((c) => Math.abs(c.time - time) > 1), newSegment].sort(
          (a, b) => a.time - b.time
        );

        return { ...prev, chords: sorted };
      });
    },
    []
  );

  const handleUpdateChord = useCallback((chordIndex: number, updates: Partial<ChordSegment>) => {
    setCurrentTrack((prev) => ({
      ...prev,
      chords: prev.chords.map((c, idx) => (idx === chordIndex ? { ...c, ...updates } : c)),
    }));
  }, []);

  const handleDeleteChord = useCallback((chordIndex: number) => {
    setCurrentTrack((prev) => ({
      ...prev,
      chords: prev.chords.filter((_, idx) => idx !== chordIndex),
    }));
  }, []);

  const handleAddSampleClip = useCallback(
    (sample: SampleItem, targetStemId?: string, targetTime?: number) => {
      setCurrentTrack((prev) => {
        if (!prev || !prev.stems || prev.stems.length === 0) return prev;
        const liveTime =
          typeof targetTime === 'number' && Number.isFinite(targetTime)
            ? targetTime
            : audioEngine.getSmoothCurrentTime();
        const safeDur = Math.max(1, Number.isFinite(prev.duration) ? prev.duration : 32);
        const sampleDur = Number.isFinite(sample.duration) ? Math.max(1, Math.min(32, sample.duration)) : 8;
        const safeStartTime = Number.isFinite(liveTime)
          ? Math.max(0, Math.min(liveTime, Math.max(0, safeDur - 0.5)))
          : 0;

        const baseClips: AudioClip[] =
          prev.clips && prev.clips.length > 0
            ? prev.clips
            : prev.stems.map((s, idx) => ({
                id: `clip-default-${s.id}-${idx}`,
                stemId: s.id,
                startTime: 0,
                duration: safeDur,
                offsetTime: 0,
                name: s.name,
                color: s.color,
                waveformPeaks: s.waveformPeaks,
              }));

        const explicitStem = targetStemId ? prev.stems.find((s) => s.id === targetStemId) : undefined;
        const matchingStem =
          explicitStem ||
          prev.stems.find((s) =>
            sample.category === 'drums'
              ? s.type === 'drums'
              : sample.category === 'bass'
              ? s.type === 'bass'
              : sample.category === 'guitar'
              ? s.type.includes('guitar')
              : sample.category === 'vocal'
              ? s.type.includes('vocal')
              : sample.category === 'keys' || sample.category === 'strings'
              ? s.type === 'piano'
              : s.type === 'synth_fx'
          ) ||
          prev.stems[0];

        const richPeaks =
          sample.waveformPeaks && sample.waveformPeaks.length >= 16
            ? sample.waveformPeaks
            : createSamplePeaks(sample.category || 'synth', 64);

        const newClip: AudioClip = {
          id: `sample-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          stemId: matchingStem.id,
          startTime: safeStartTime,
          duration: sampleDur,
          offsetTime: 0,
          name: sample.name || 'Hi-Fi Sample',
          color: sample.color || matchingStem.color,
          waveformPeaks: richPeaks,
          sampleCategory: sample.category || 'synth',
          sampleBpm: Number.isFinite(sample.bpm) ? sample.bpm : prev.bpm,
        };

        const nextDuration = Math.min(600, Math.max(safeDur, safeStartTime + sampleDur));
        const nextTrack = {
          ...prev,
          duration: nextDuration,
          clips: [...baseClips, newClip],
        };
        audioEngine.syncTrackState(nextTrack);
        return nextTrack;
      });
      audioEngine.resyncIfPlaying();
    },
    []
  );

  const handleApplyAmpModel = useCallback((amp: AmpModelType) => {
    const applied = audioEngine.applyAmpModel(amp);
    if (applied) {
      setCurrentTrack((prev) => ({
        ...prev,
        stems: prev.stems.map((s) => (s.id === applied.stemId ? { ...s, ...applied.fx } : s)),
      }));
    }
  }, []);

  const handleClearAmpModel = useCallback(() => {
    const cleared = audioEngine.clearAmpModel();
    if (cleared) {
      setCurrentTrack((prev) => ({
        ...prev,
        stems: prev.stems.map((s) =>
          cleared.stemIds.includes(s.id) ? { ...s, ...cleared.fx } : s
        ),
      }));
    }
  }, []);

  const handleApplyVoiceModel = useCallback((voice: VoiceModelType) => {
    const appliedFx = audioEngine.applyVoiceModel(voice);
    if (appliedFx) {
      setCurrentTrack((prev) => ({
        ...prev,
        stems: prev.stems.map((s) =>
          s.type === 'lead_vocals' || s.type === 'backing_vocals' || s.type === 'vocals'
            ? { ...s, ...appliedFx }
            : s
        ),
      }));
    }
  }, []);

  const handleClearVoiceModel = useCallback(() => {
    const cleanFx = audioEngine.clearVoiceModel();
    setCurrentTrack((prev) => ({
      ...prev,
      stems: prev.stems.map((s) =>
        s.type === 'lead_vocals' || s.type === 'backing_vocals' || s.type === 'vocals'
          ? { ...s, ...cleanFx }
          : s
      ),
    }));
  }, []);

  const handleApplyMasteringPreset = useCallback((preset: MasteringPresetType) => {
    setMasteringSettings((prev) => {
      // Second click on already active preset reverts to neutral flat bypassed state
      if (prev.preset === preset && !prev.isBypassed) {
        audioEngine.applyMasteringPreset('custom');
        return {
          ...prev,
          preset: 'custom',
          eq32: 0,
          eq64: 0,
          eq125: 0,
          eq500: 0,
          eq1k: 0,
          eq2k: 0,
          eq6k: 0,
          eq12k: 0,
          compressorThreshold: -18,
          compressorRatio: 1.5,
          compressorGain: 0,
          limiterCeiling: -1.0,
          reverbMix: 0.08,
          stereoWidth: 1.0,
          isBypassed: true,
        };
      }
      const p = MASTERING_PRESETS[preset];
      if (!p) return prev;
      audioEngine.applyMasteringPreset(preset);
      return {
        ...prev,
        ...p,
        preset,
        isBypassed: false,
      };
    });
  }, []);

  const handleApplyAgentActions = useCallback(
    (actions: any[]) => {
      actions.forEach((act: any) => {
        if (act.type === 'bpm' && act.value) {
          handleChangeBpm(act.value);
        } else if (act.type === 'add_chord' && act.chord) {
          handleAddChord(act.chord, (act.bar || 1) * 2);
        } else if (act.type === 'amp_model' && act.model) {
          handleApplyAmpModel(act.model as AmpModelType);
        } else if (act.type === 'audio_fx_preset' && act.preset) {
          audioEngine.applyAudioFxPreset(act.preset);
        } else if (act.type === 'mastering_preset' && act.preset) {
          handleApplyMasteringPreset(act.preset as MasteringPresetType);
        }
      });

      // Sync stem parameter & FX changes back to React UI state and AudioEngine
      setCurrentTrack((prev) => ({
        ...prev,
        stems: prev.stems.map((stem) => {
          const next = { ...stem };
          actions.forEach((act: any) => {
            const matches =
              act.stemType &&
              (stem.type === act.stemType ||
                stem.type.includes(act.stemType) ||
                (act.stemType === 'vocals' && stem.type.includes('vocal')));
            if (!matches) return;

            if (act.type === 'stem_volume' && typeof act.value === 'number') {
              next.volume = Math.max(0, Math.min(1.5, act.value));
            } else if (act.type === 'stem_pan' && typeof act.value === 'number') {
              next.pan = Math.max(-1, Math.min(1, act.value));
            } else if (act.type === 'stem_reverb' && typeof act.value === 'number') {
              next.reverbSend = Math.max(0, Math.min(1, act.value));
            } else if (act.type === 'stem_delay' && typeof act.value === 'number') {
              next.delaySend = Math.max(0, Math.min(1, act.value));
            } else if (act.type === 'stem_comp' && typeof act.value === 'number') {
              next.compression = Math.max(0, Math.min(1, act.value));
            } else if (act.type === 'stem_drive' && typeof act.value === 'number') {
              next.drive = Math.max(0, Math.min(1, act.value));
            } else if (act.type === 'stem_eq') {
              if (act.band === 'low') next.eqLow = act.gain;
              if (act.band === 'mid') next.eqMid = act.gain;
              if (act.band === 'high') next.eqHigh = act.gain;
            }
          });

          audioEngine.updateChannelFx(next.id, {
            eqLow: next.eqLow,
            eqMid: next.eqMid,
            eqHigh: next.eqHigh,
            compression: next.compression,
            drive: next.drive,
            reverbSend: next.reverbSend,
            delaySend: next.delaySend,
          });
          audioEngine.updateStemParameters(next.id, next.volume, next.pan, next.muted, next.soloed);
          return next;
        }),
      }));
    },
    [handleChangeBpm, handleAddChord, handleApplyAmpModel, handleApplyMasteringPreset]
  );

  const t = (key: string) => getTranslation(language, key);

  return (
    <div className="h-full min-h-dvh w-full bg-[#080b11] text-slate-100 flex flex-col selection:bg-cyan-500/20 font-['Plus_Jakarta_Sans'] overflow-hidden relative">
      {/* Top Fixed Header */}
      <StudioHeader
        currentTrack={currentTrack}
        language={language}
        viewMode={viewMode}
        onChangeLanguage={setLanguage}
        onChangeViewMode={setViewMode}
        onOpenLibrary={() => setIsLibraryOpen(true)}
        onOpenExport={() => setIsExportOpen(true)}
        onOpenBackendModal={() => setIsBackendModalOpen(true)}
        onOpenPwaGuide={() => setIsPwaGuideOpen(true)}
        onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
        onToggleAiChat={() => setIsAiChatOpen((prev) => !prev)}
        isAiChatOpen={isAiChatOpen}
        onToggleStudioDrawer={() => {
          setActiveDrawerTab('agent');
          setIsStudioDrawerOpen((prev) => !prev);
        }}
        isStudioDrawerOpen={isStudioDrawerOpen}
        onUploadFile={handleHeaderFileUpload}
      />

      {/* Middle Studio Body: Independent Persistent Left Sidebar + Independently Scrollable Right Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative w-full">
        {/* Independent Persistent Left Sidebar Column (Never scrolls out of sight!) */}
        <Sidebar
          currentView={viewMode}
          onViewChange={(v) => setViewMode(v)}
          language={language}
          onLanguageChange={setLanguage}
          currentTrack={currentTrack}
          onOpenLibrary={() => setIsLibraryOpen(true)}
          onOpenBackendModal={() => setIsBackendModalOpen(true)}
          onOpenExportModal={() => setIsExportOpen(true)}
          onToggleAiChat={() => setIsAiChatOpen((prev) => !prev)}
          isAiChatOpen={isAiChatOpen}
          isExpanded={isSidebarOpen}
          onToggleExpand={() => setIsSidebarOpen((prev) => !prev)}
          onOpenSeparation={() => handleOpenSeparationModal()}
          onToggleStudioDrawer={() => {
            setActiveDrawerTab('agent');
            setIsStudioDrawerOpen((prev) => !prev);
          }}
          isStudioDrawerOpen={isStudioDrawerOpen}
        />

        {/* Independently Scrollable Main Studio Content Column */}
        <div className="flex-1 min-w-0 h-full overflow-y-auto overflow-x-hidden px-2 sm:px-4 py-2.5 space-y-2.5">
          {/* Global Studio Workspace Elements */}
          <div className="w-full max-w-7xl mx-auto flex flex-col gap-2">
            {/* Main Screen Direct Audio Upload Dropzone */}
            <MainScreenAudioUpload
              language={language}
              onTrackLoaded={handleAddNewTrackAndSelect}
              onOpenLibrary={() => setIsLibraryOpen(true)}
              onOpenSeparationModal={handleOpenSeparationModal}
            />

            {/* Synchronized Chord Progression Bar */}
            <ChordProgressionBar
              chords={currentTrack.chords}
              currentTime={currentTime}
              duration={currentTrack.duration}
              pitchSemitones={dspSettings.pitchSemitones}
              language={language}
              onSeek={handleSeek}
            />

            {/* Interactive Multi-Track Waveform Looper */}
            <WaveformView
              stems={currentTrack.stems}
              currentTime={currentTime}
              duration={currentTrack.duration}
              loopRegion={loopRegion}
              bpm={currentTrack.bpm}
              language={language}
              onSeek={handleSeek}
              onSetLoopRegion={setLoopRegion}
            />

            {/* Smart Metronome */}
            <SmartMetronome
              bpm={currentTrack.bpm}
              originalBpm={currentTrack.originalBpm}
              timeSignature={currentTrack.timeSignature}
              metronomeEnabled={metronomeEnabled}
              metronomeVolume={metronomeVolume}
              currentBeat={currentBeat}
              isDownbeat={isDownbeat}
              language={language}
              onToggleMetronome={() => setMetronomeEnabled((prev) => !prev)}
              onChangeBpm={handleChangeBpm}
              onChangeTimeSignature={handleChangeTimeSignature}
              onChangeVolume={setMetronomeVolume}
            />
          </div>

          {/* Active Studio Section */}
          <main className="flex-1 flex flex-col w-full max-w-7xl mx-auto pb-8">
            {/* 1. Stem Mixer View */}
            {viewMode === 'mixer' && (
              <div className={`transition-all duration-300 ${isMobileMixerOpen ? 'block' : 'hidden lg:block'}`}>
                <StemMixer
                  stems={currentTrack.stems}
                  isPlaying={isPlaying}
                  language={language}
                  onUpdateStem={handleUpdateStem}
                  onResetMixer={handleResetMixer}
                />
              </div>
            )}

            {/* 2. DAW Multi-Track Timeline */}
            {viewMode === 'timeline' && (
              <MultiTrackTimeline
                stems={currentTrack.stems}
                currentTime={currentTime}
                duration={currentTrack.duration}
                loopRegion={loopRegion}
                bpm={currentTrack.bpm}
                timeSignature={currentTrack.timeSignature}
                chords={currentTrack.chords}
                clips={currentTrack.clips}
                language={language}
                onSeek={handleSeek}
                onUpdateStem={handleUpdateStem}
                onSplitClip={handleSplitClip}
                onGlueClips={handleGlueClips}
                onUpdateClip={handleUpdateClip}
                onDeleteClip={handleDeleteClip}
                onDuplicateClip={handleDuplicateClip}
                onInsertAudioClip={handleInsertAudioClip}
                onInsertSampleClip={(sample, stemId, time) => handleAddSampleClip(sample, stemId, time)}
                onResyncPlayback={() => audioEngine.resyncIfPlaying()}
                onAddChord={handleAddChord}
                onUpdateChord={handleUpdateChord}
                onDeleteChord={handleDeleteChord}
                onAddNote={handleAddNote}
                onUpdateNote={handleUpdateNote}
                onDeleteNote={handleDeleteNote}
              />
            )}

            {/* 3. Dedicated Mixing Studio & Audio FX Rack */}
            {viewMode === 'mixing' && (
              <DedicatedMixingView
                currentTrack={currentTrack}
                language={language}
                onTrackUpdated={setCurrentTrack}
                onOpenAiChat={() => setIsAiChatOpen((prev) => !prev)}
              />
            )}

            {/* 4. AI Mastering Studio */}
            {viewMode === 'mastering' && (
              <MasteringPanel
                settings={masteringSettings}
                language={language}
                onUpdateSettings={setMasteringSettings}
                onApplyPreset={handleApplyMasteringPreset}
              />
            )}

            {/* 5. Chords / Harmony Focus Mode */}
            {viewMode === 'chords' && (
              <div className="bg-[#0b0f17] border border-slate-800 rounded-2xl p-6 shadow-xl">
                <h3 className="text-base font-extrabold text-white mb-2">{t('chords_view_title')}</h3>
                <p className="text-xs text-slate-400 mb-6">
                  {t('auto_key_detected')} <span className="font-bold text-cyan-400">{currentTrack.key}</span> • {t('tempo_label')} <span className="font-bold text-cyan-400">{currentTrack.bpm} BPM</span>
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-3">
                  {currentTrack.chords.map((ch, idx) => (
                    <div
                      key={idx}
                      onClick={() => handleSeek(ch.time)}
                      className="tile-3d p-3 rounded-xl bg-slate-900 border border-slate-800 hover:border-cyan-500 cursor-pointer text-center touch-manipulation"
                    >
                      <span className="text-lg font-mono font-black text-cyan-300 block">{ch.chord}</span>
                      <span className="text-[10px] font-mono text-slate-500">{ch.time}s - {ch.time + ch.duration}s</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 6. Metronome Focus Mode */}
            {viewMode === 'metronome' && (
              <div className="bg-[#0b0f17] border border-slate-800 rounded-2xl p-6 shadow-xl text-center">
                <h3 className="text-base font-extrabold text-white mb-1">{t('metronome_view_title')}</h3>
                <p className="text-xs text-slate-400 mb-6">
                  {t('time_signature_label')} {currentTrack.timeSignature} • {t('sync_tempo_label')}
                </p>
                <div className="flex items-center justify-center gap-4 py-8">
                  <span className="text-6xl font-black font-mono text-white tracking-wider">
                    {currentTrack.bpm}
                  </span>
                  <span className="text-sm font-bold text-cyan-400">BPM</span>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Flow-Pinned Bottom Transport Bar */}
      <TransportBar
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={currentTrack.duration}
        loopRegion={loopRegion}
        dspSettings={dspSettings}
        language={language}
        onPlay={handlePlay}
        onPause={handlePause}
        onStop={handleStop}
        onToggleLoop={handleToggleLoop}
        onSeek={handleSeek}
        onChangeDsp={setDspSettings}
        onToggleMobileMixer={() => setIsMobileMixerOpen((prev) => !prev)}
        isMobileMixerOpen={isMobileMixerOpen}
      />

      {/* TREMBITA Right Drawer (Студійний агент, Семпли, Підсилювачі, Голоси) */}
      <StudioDrawer
        isOpen={isStudioDrawerOpen}
        activeTab={activeDrawerTab}
        onClose={() => setIsStudioDrawerOpen(false)}
        language={language}
        currentTrack={currentTrack}
        onUpdateBpm={handleChangeBpm}
        onAddChord={handleAddChord}
        onAddSampleClip={handleAddSampleClip}
        onApplyAmpModel={handleApplyAmpModel}
        onClearAmpModel={handleClearAmpModel}
        onApplyVoiceModel={handleApplyVoiceModel}
        onClearVoiceModel={handleClearVoiceModel}
        onApplyAgentActions={handleApplyAgentActions}
        onTrackUpdated={setCurrentTrack}
      />

      {/* TREMBITA Stem Separation Modal */}
      <StemSeparationModal
        isOpen={isSeparationModalOpen}
        onClose={() => setIsSeparationModalOpen(false)}
        language={language}
        onTrackLoaded={handleAddNewTrackAndSelect}
        preselectedFile={separationFile}
      />

      {/* AI Mixing Assistant Chat Drawer */}
      <AiMixingChat
        onApplyAgentActions={handleApplyAgentActions}
        isOpen={isAiChatOpen}
        onClose={() => setIsAiChatOpen(false)}
        currentTrack={currentTrack}
        language={language}
        onTrackUpdated={setCurrentTrack}
        onApplyMasteringPreset={handleApplyMasteringPreset}
      />

      {loadingTrackMsg && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-slate-900/95 border border-cyan-500/50 text-cyan-300 text-xs font-bold shadow-2xl flex items-center gap-2 backdrop-blur-md">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping" />
          <span>{loadingTrackMsg}</span>
        </div>
      )}

      {/* Interactive Modals */}
      <TrackLibraryModal
        isOpen={isLibraryOpen}
        onClose={() => setIsLibraryOpen(false)}
        tracks={tracks}
        currentTrackId={currentTrack.id}
        language={language}
        onSelectTrack={handleSelectTrack}
        onAddNewTrack={handleAddNewTrack}
        onDeleteTrack={handleDeleteSavedTrack}
      />

      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        track={currentTrack}
        language={language}
      />

      <BackendCodeModal
        isOpen={isBackendModalOpen}
        onClose={() => setIsBackendModalOpen(false)}
        language={language}
      />

      <PWAInstallModal
        isOpen={isPwaGuideOpen}
        onClose={() => setIsPwaGuideOpen(false)}
      />
    </div>
  );
}
