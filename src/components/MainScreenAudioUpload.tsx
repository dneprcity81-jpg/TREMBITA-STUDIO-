import React, { useState, useRef } from 'react';
import { TrackItem, Language } from '../types/studio';
import { audioEngine } from '../audio/AudioEngine';
import { buildChordsForDuration } from '../data/demoTracks';
import { saveUserTrack } from '../storage/trackStorage';
import { getTranslation } from '../i18n/translations';
import { UploadCloud, Sparkles, Loader2, AlertCircle, FileAudio } from 'lucide-react';

interface MainScreenAudioUploadProps {
  language: Language;
  onTrackLoaded: (newTrack: TrackItem) => void;
  onOpenLibrary?: () => void;
  onOpenSeparationModal?: (file?: File) => void;
}

export const MainScreenAudioUpload: React.FC<MainScreenAudioUploadProps> = ({
  language,
  onTrackLoaded,
  onOpenSeparationModal,
}) => {
  const t = (key: string) => getTranslation(language, key);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  const processAudioFile = async (file: File) => {
    setIsProcessing(true);
    setProgress(5);
    setStatusMessage(t('reading_audio_status'));
    setErrorMessage(null);

    try {
      const { stems, duration } = await audioEngine.separateUploadedAudio(
        file,
        (pct, msg) => {
          setProgress(pct);
          setStatusMessage(msg);
        },
        '8_stems'
      );

      const cappedDuration = Math.min(duration, 600);
      const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
      const newTrack: TrackItem = {
        id: `user-${Date.now()}`,
        title: cleanTitle,
        artist: 'Пам’ять пристрою',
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
      onTrackLoaded(newTrack);
      setIsProcessing(false);
      setProgress(100);
      setStatusMessage('Трек збережено в бібліотеці!');
      setTimeout(() => {
        setIsProcessing(false);
        setProgress(0);
        setStatusMessage('');
      }, 2000);
    } catch (err: any) {
      console.error('Audio upload error:', err);
      setIsProcessing(false);
      setErrorMessage(
        err?.message ||
          'Не вдалося розкласти аудіофайл. Спробуйте формат MP3 або WAV.'
      );
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processAudioFile(file);
    }
    // Reset file input so user can select same file again if desired
    if (e.target) e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processAudioFile(file);
    }
  };

  return (
    <div className="w-full bg-[#0a0e18] border border-cyan-500/20 hover:border-cyan-500/40 rounded-2xl shadow-lg transition-all p-3 sm:p-4 mb-2">
      {/* Hidden File Input configured specifically for Android Storage and Desktop */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*, .mp3, .wav, .flac, .ogg, .m4a, .aac, audio/mpeg, audio/wav, audio/flac, audio/ogg, audio/mp4"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Icon & Upload Call to Action */}
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex-1 min-w-[230px] flex items-center gap-3 cursor-pointer p-2 rounded-xl transition ${
            isDragging
              ? 'bg-cyan-500/15 border-2 border-dashed border-cyan-400'
              : 'hover:bg-slate-900/60'
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500/20 to-indigo-500/20 border border-cyan-500/40 flex items-center justify-center shrink-0 text-cyan-400">
            <UploadCloud className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs sm:text-sm font-extrabold text-white tracking-tight leading-snug">
                {language === 'ru'
                  ? 'Загрузить трек из внутренней памяти'
                  : language === 'pl'
                  ? 'Załaduj utwór z pamięci urządzenia'
                  : language === 'en'
                  ? 'Upload Audio Track from Device Storage'
                  : 'Завантажити трек з пам’яті пристрою'}
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                8 STEMS AI
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate mt-0.5">
              {language === 'ru'
                ? 'Нажмите для выбора MP3, WAV, FLAC, M4A, OGG • До 10 мин'
                : language === 'pl'
                ? 'Kliknij aby wybrać MP3, WAV, FLAC, M4A, OGG • Do 10 min'
                : language === 'en'
                ? 'Browse MP3, WAV, FLAC, M4A, OGG • Up to 10 min'
                : 'Натисніть для вибору MP3, WAV, FLAC, M4A, OGG • До 10 хв'}
            </p>
          </div>
        </div>

        {/* Right: Quick Action Buttons — responsive grid/wrap never clips on tablet or phone */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto shrink-0 justify-end">
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isProcessing}
            className="pad-3d flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white text-xs font-black shadow-md shadow-cyan-500/20 min-h-[40px] whitespace-nowrap touch-manipulation"
          >
            <FileAudio className="w-4 h-4 shrink-0" />
            <span>
              {language === 'ru'
                ? 'Выбрать аудио'
                : language === 'pl'
                ? 'Wybierz plik'
                : language === 'en'
                ? 'Browse Audio'
                : 'Обрати аудіо'}
            </span>
          </button>

          {onOpenSeparationModal && (
            <button
              onClick={() => onOpenSeparationModal()}
              className="pad-3d flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-purple-950/60 border border-purple-500/40 text-purple-200 hover:text-white hover:bg-purple-900/60 text-xs font-bold min-h-[40px] whitespace-nowrap touch-manipulation"
              title="Окремі доріжки TREMBITA AI"
            >
              <Sparkles className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              <span>{language === 'ru' ? 'Отдельные треки' : 'Окремі треки'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar & Status during audio decoding and stem separation */}
      {isProcessing && (
        <div className="mt-3 p-3 bg-slate-950/80 rounded-xl border border-cyan-500/30 flex flex-col gap-2 animate-in fade-in duration-200">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-cyan-300 font-bold">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
              <span>{statusMessage}</span>
            </div>
            <span className="font-mono font-black text-cyan-400">{progress}%</span>
          </div>
          <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800">
            <div
              className="bg-gradient-to-r from-cyan-500 via-indigo-500 to-purple-500 h-full transition-all duration-300 rounded-full"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-[10px] text-slate-400 italic">
            {language === 'ru'
              ? 'Безопасная обработка в потоке: интерфейс не зависает, память оптимизирована.'
              : language === 'pl'
              ? 'Bezpieczne przetwarzanie strumieniowe: interfejs nie zawiesza się.'
              : language === 'en'
              ? 'Non-blocking chunked processing: browser tab stays fast and responsive.'
              : 'Безпечне чанкове оброблення: інтерфейс не зависає, пам’ять оптимізована.'}
          </p>
        </div>
      )}

      {/* Error notification if file could not be parsed */}
      {errorMessage && (
        <div className="mt-2.5 p-2.5 bg-red-950/40 border border-red-800/60 rounded-xl text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span className="flex-1">{errorMessage}</span>
          <button
            onClick={() => setErrorMessage(null)}
            className="text-red-400 hover:text-white font-bold px-2 py-0.5"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
};
