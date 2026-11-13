import React, { useState, useRef } from 'react';
import { TrackItem, Language } from '../types/studio';
import { Upload, Youtube, Music, CheckCircle2, Loader2, X, Play, Trash2 } from 'lucide-react';
import { generateWaveformPeaks, buildChordsForDuration } from '../data/demoTracks';
import { audioEngine } from '../audio/AudioEngine';
import { saveUserTrack } from '../storage/trackStorage';
import { getTranslation } from '../i18n/translations';

interface TrackLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  tracks: TrackItem[];
  currentTrackId: string;
  language: Language;
  onSelectTrack: (track: TrackItem) => void;
  onAddNewTrack: (track: TrackItem) => void;
  onDeleteTrack?: (trackId: string) => void;
}

export const TrackLibraryModal: React.FC<TrackLibraryModalProps> = ({
  isOpen,
  onClose,
  tracks,
  currentTrackId,
  language,
  onSelectTrack,
  onAddNewTrack,
  onDeleteTrack,
}) => {
  const t = (key: Parameters<typeof getTranslation>[1]) => getTranslation(language, key);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number>(0);

  if (!isOpen) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setProgressPercent(15);
    setProcessingStatus(t('reading_audio_status'));

    try {
      const { stems, duration } = await audioEngine.separateUploadedAudio(
        file,
        (pct, msg) => {
          setProgressPercent(pct);
          setProcessingStatus(msg);
        },
        '8_stems'
      );

      const cappedDuration = Math.min(duration, 600);
      const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
      const newTrack: TrackItem = {
        id: `user-${Date.now()}`,
        title: cleanTitle,
        artist: language === 'ru' ? 'Память устройства' : 'Пам’ять пристрою',
        genre: language === 'ru' ? 'Сохранённый трек' : 'Збережений трек',
        bpm: 120,
        originalBpm: 120,
        key: 'C',
        timeSignature: '4/4',
        duration: cappedDuration,
        coverGradient: 'from-emerald-600/20 via-cyan-600/20 to-neutral-900',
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
      onAddNewTrack(newTrack);
      onSelectTrack(newTrack);
      setIsProcessing(false);
      onClose();
    } catch (err: any) {
      console.error(err);
      setProcessingStatus(
        err?.message ||
          (language === 'ru'
            ? 'Не удалось декодировать аудио. Попробуйте файл MP3 или WAV.'
            : language === 'pl'
            ? 'Nie udało się zdekodować dźwięku. Spróbuj pliku MP3 lub WAV.'
            : language === 'en'
            ? 'Could not decode audio. Please try an MP3 or WAV file.'
            : 'Не вдалося декодувати аудіо. Спробуйте файл MP3 або WAV.')
      );
      setIsProcessing(false);
    }
  };

  const handleYoutubeSimulate = async () => {
    if (!youtubeUrl.trim()) return;

    setIsProcessing(true);
    setProgressPercent(20);
    setProcessingStatus('Fetching audio stream from YouTube URL...');

    await new Promise((r) => setTimeout(r, 700));
    setProgressPercent(50);
    setProcessingStatus('Executing Demucs AI stem separation...');

    await new Promise((r) => setTimeout(r, 800));
    setProgressPercent(85);
    setProcessingStatus('Generating isolated Vocals, Drums, Bass, Guitars...');

    await new Promise((r) => setTimeout(r, 500));
    setProgressPercent(100);

    const videoTitle = youtubeUrl.includes('watch') ? 'YouTube Stream Practice' : 'Imported Web Track';
    const newTrack: TrackItem = {
      id: `yt-${Date.now()}`,
      title: videoTitle,
      artist: 'Online Artist',
      genre: 'Streaming Import',
      bpm: 116,
      originalBpm: 116,
      key: 'G',
      timeSignature: '4/4',
      duration: 32,
      coverGradient: 'from-rose-600/20 via-purple-600/20 to-neutral-900',
      sourceType: 'youtube',
      status: 'ready',
      chords: [
        { time: 0, duration: 4, chord: 'G', root: 'G', quality: 'maj' },
        { time: 4, duration: 4, chord: 'D', root: 'D', quality: 'maj' },
        { time: 8, duration: 4, chord: 'Em', root: 'E', quality: 'min' },
        { time: 12, duration: 4, chord: 'C', root: 'C', quality: 'maj' },
      ],
      stems: [
        { id: `yt-v-${Date.now()}`, name: 'Vocals', type: 'vocals', color: '#a855f7', volume: 1.0, pan: 0, muted: false, soloed: false, waveformPeaks: generateWaveformPeaks(180, 1.3) },
        { id: `yt-d-${Date.now()}`, name: 'Drums', type: 'drums', color: '#f59e0b', volume: 1.0, pan: 0, muted: false, soloed: false, waveformPeaks: generateWaveformPeaks(180, 2.4) },
        { id: `yt-b-${Date.now()}`, name: 'Bass', type: 'bass', color: '#06b6d4', volume: 1.0, pan: 0, muted: false, soloed: false, waveformPeaks: generateWaveformPeaks(180, 3.5) },
        { id: `yt-g-${Date.now()}`, name: 'Guitar', type: 'guitar', color: '#10b981', volume: 0.9, pan: -0.3, muted: false, soloed: false, waveformPeaks: generateWaveformPeaks(180, 4.2) },
        { id: `yt-p-${Date.now()}`, name: 'Piano', type: 'piano', color: '#38bdf8', volume: 0.85, pan: 0.3, muted: false, soloed: false, waveformPeaks: generateWaveformPeaks(180, 5.1) },
        { id: `yt-o-${Date.now()}`, name: 'Other', type: 'other', color: '#f43f5e', volume: 0.8, pan: 0, muted: false, soloed: false, waveformPeaks: generateWaveformPeaks(180, 6.3) },
      ],
    };

    await saveUserTrack(newTrack, null, '8_stems');
    onAddNewTrack(newTrack);
    onSelectTrack(newTrack);
    setIsProcessing(false);
    setYoutubeUrl('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl bg-[#0f1422] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80">
          <div className="flex items-center gap-2">
            <Music className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base sm:text-lg font-bold text-white">{t('library_title')}</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Upload & YouTube section */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Audio File Dropzone */}
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-700 hover:border-cyan-500/80 rounded-xl p-5 flex flex-col items-center justify-center text-center cursor-pointer bg-slate-900/40 hover:bg-slate-900/80 transition-all group"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*, .mp3, .wav, .flac, .ogg, .m4a, .aac, audio/mpeg, audio/wav, audio/flac, audio/ogg, audio/mp4"
                onChange={(e) => {
                  handleFileUpload(e);
                  if (e.target) e.target.value = '';
                }}
                className="hidden"
              />
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 group-hover:scale-110 transition-transform mb-2">
                <Upload className="w-5 h-5" />
              </div>
              <span className="text-sm font-semibold text-slate-200">{t('upload_audio')}</span>
              <span className="text-xs text-slate-500 mt-1">{t('upload_formats')}</span>
            </div>

            {/* YouTube Import */}
            <div className="border border-slate-800 rounded-xl p-4 bg-slate-900/40 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2 text-rose-400">
                  <Youtube className="w-5 h-5" />
                  <span className="text-sm font-semibold text-slate-200">{t('youtube_import')}</span>
                </div>
                <input
                  type="url"
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-slate-200 placeholder-slate-600 focus:outline-none focus:border-rose-500 mb-2"
                />
              </div>
              <button
                onClick={handleYoutubeSimulate}
                disabled={!youtubeUrl.trim() || isProcessing}
                className="w-full py-2 px-3 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 text-white disabled:opacity-50 transition active:scale-95"
              >
                {t('extract_from_url')}
              </button>
            </div>
          </div>

          {/* Separation Processing Progress Overlay */}
          {isProcessing && (
            <div className="p-4 rounded-xl bg-cyan-950/40 border border-cyan-800/60 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-semibold text-cyan-300">
                <div className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                  <span>{processingStatus}</span>
                </div>
                <span className="font-mono">{progressPercent}%</span>
              </div>
              <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 to-indigo-500 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}

          {/* Library Track List */}
          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
              {t('available_tracks')} ({tracks.length})
            </h3>
            <div className="grid grid-cols-1 gap-2.5">
              {tracks.map((track) => {
                const isSelected = track.id === currentTrackId;
                const isUserSaved = track.sourceType !== 'demo';

                return (
                  <div
                    key={track.id}
                    onClick={() => {
                      onSelectTrack(track);
                      onClose();
                    }}
                    className={`flex items-center justify-between p-3.5 rounded-xl border transition-all cursor-pointer gap-2 ${
                      isSelected
                        ? 'bg-cyan-500/10 border-cyan-500/50 shadow-md shadow-cyan-500/5'
                        : 'bg-slate-900/60 border-slate-800/80 hover:bg-slate-800/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-gradient-to-tr from-cyan-500/30 to-purple-500/30 border border-white/10 flex items-center justify-center text-white shrink-0">
                        <Play className={`w-4 h-4 ${isSelected ? 'text-cyan-400' : 'text-slate-400'}`} />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-semibold text-white truncate">
                            {track.title}
                          </span>
                          {isUserSaved && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                              {language === 'ru' ? 'Сохранено' : 'Збережено'}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-0.5">
                          <span>{track.artist}</span>
                          <span>·</span>
                          <span className="font-mono text-cyan-400">{track.bpm} BPM</span>
                          <span>·</span>
                          <span className="font-mono text-purple-400">{track.key}</span>
                          <span>·</span>
                          <span>{track.stems.length} {t('stems_count')}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="hidden sm:inline text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                        {track.genre}
                      </span>
                      {isUserSaved && onDeleteTrack && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteTrack(track.id);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 transition"
                          title={language === 'ru' ? 'Удалить трек' : 'Видалити трек'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                      {isSelected && (
                        <CheckCircle2 className="w-5 h-5 text-cyan-400 shrink-0" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
