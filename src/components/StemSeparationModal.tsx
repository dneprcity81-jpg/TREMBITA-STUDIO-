import { downloadBlob } from '../platform/download';
import React, { useState, useRef, useEffect } from 'react';
import { TrackItem, Language, StemChannel } from '../types/studio';
import { audioEngine } from '../audio/AudioEngine';
import { buildChordsForDuration } from '../data/demoTracks';
import { saveUserTrack } from '../storage/trackStorage';
import {
  Mic,
  Disc,
  Radio,
  Guitar,
  Piano,
  Sliders,
  Sparkles,
  Download,
  Loader2,
  CheckCircle2,
  X,
  Zap,
  ArrowRight,
  Music,
  Lock,
  Layers,
  FileAudio,
} from 'lucide-react';

interface StemSeparationModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  onTrackLoaded: (newTrack: TrackItem) => void;
  preselectedFile?: File | null;
}

export const StemSeparationModal: React.FC<StemSeparationModalProps> = ({
  isOpen,
  onClose,
  language,
  onTrackLoaded,
  preselectedFile,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(preselectedFile || null);
  const [separationMode, setSeparationMode] = useState<'4_stems' | '2_stems' | '8_stems'>('4_stems');
  const [isHiFi, setIsHiFi] = useState<boolean>(true);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [isDone, setIsDone] = useState<boolean>(false);
  const [separatedTrack, setSeparatedTrack] = useState<TrackItem | null>(null);
  const [isDownloadingZip, setIsDownloadingZip] = useState<boolean>(false);
  const [zipError, setZipError] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedFile) {
      setSelectedFile(preselectedFile);
      setIsDone(false);
      setSeparatedTrack(null);
      setZipError(null);
    }
  }, [preselectedFile, isOpen]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setIsDone(false);
      setSeparatedTrack(null);
    }
  };

  const handleStartSeparation = async () => {
    if (!selectedFile) {
      fileInputRef.current?.click();
      return;
    }

    setIsProcessing(true);
    setProgress(5);
    setStatusMessage('Ініціалізація AI моделі розділення...');

    try {
      const { stems: finalStems, duration } = await audioEngine.separateUploadedAudio(
        selectedFile,
        (pct, msg) => {
          setProgress(pct);
          setStatusMessage(msg);
        },
        separationMode
      );

      const cleanTitle = selectedFile.name.replace(/\.[^/.]+$/, '');
      const cappedDuration = Math.min(duration, 600);
      const newTrack: TrackItem = {
        id: `user-${Date.now()}`,
        title: cleanTitle,
        artist: 'Власний аудіотрек',
        genre: isHiFi ? 'Hi-Fi 24-bit Студія' : 'Студійний трек',
        bpm: 120,
        originalBpm: 120,
        key: 'C',
        timeSignature: '4/4',
        duration: cappedDuration,
        coverGradient: 'from-cyan-600/30 via-indigo-600/30 to-neutral-900',
        sourceType: 'user',
        status: 'ready',
        isHiFi,
        chords: buildChordsForDuration(cappedDuration),
        stems: finalStems,
        clips: finalStems.map((s, idx) => ({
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

      await saveUserTrack(newTrack, selectedFile, separationMode);
      setSeparatedTrack(newTrack);
      setIsDone(true);
      setIsProcessing(false);
      onTrackLoaded(newTrack);
    } catch (err: any) {
      console.error(err);
      setStatusMessage('Помилка: ' + (err?.message || 'Не вдалося обробити файл'));
      setIsProcessing(false);
    }
  };

  const [downloadingStemId, setDownloadingStemId] = useState<string | null>(null);

  const handleDownloadSingleStem = async (stem: StemChannel) => {
    setDownloadingStemId(stem.id);
    try {
      const blob = await audioEngine.exportSingleStem(stem.id, 'wav', isHiFi ? '24bit' : '16bit');
      await downloadBlob(blob, `${(separatedTrack?.title || 'Track').replace(/\s+/g, '_')}_${stem.type}_${stem.name.replace(/\s+/g, '_')}.wav`);
    } catch (err) {
      console.error('Stem download error:', err);
    } finally {
      setDownloadingStemId(null);
    }
  };

  const handleDownloadAllZip = async () => {
    if (!separatedTrack) return;
    setIsDownloadingZip(true);
    setZipError(null);
    try {
      const zipBlob = await audioEngine.exportStemsToZip({
        format: 'wav',
        bitrate: isHiFi && separatedTrack.duration <= 180 ? '24bit' : '16bit',
        applyMastering: true,
      });

      await downloadBlob(zipBlob, `${separatedTrack.title.replace(/\s+/g, '_')}_stems_ZIP.zip`);
    } catch (err: any) {
      console.error('ZIP export error:', err);
      setZipError(err?.message || 'Не вдалося сформувати ZIP архів. Спробуйте завантажити стеми окремо.');
    } finally {
      setIsDownloadingZip(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6 overflow-y-auto">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*, .mp3, .wav, .flac, .ogg, .m4a, .aac"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="w-full max-w-4xl bg-[#0c101d] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col my-auto text-white">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80 bg-[#0e1424]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-500/20 to-indigo-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight">
                {language === 'ru'
                  ? 'Отдельные треки'
                  : language === 'pl'
                  ? 'Pojedyncze ścieżki'
                  : language === 'en'
                  ? 'Individual Tracks'
                  : 'Окремі доріжки'}
              </h2>
              <p className="text-xs text-slate-400">
                {language === 'ru'
                  ? 'Выбери треки для разделения'
                  : language === 'pl'
                  ? 'Wybierz ścieżki do podziału'
                  : language === 'en'
                  ? 'Select stems for AI separation'
                  : 'Виберіть доріжки для розділення'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 flex flex-col gap-6 overflow-y-auto max-h-[75vh]">
          {/* Section 1: Базовое разделение */}
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-slate-200 mb-3 flex items-center gap-2">
              <span>{language === 'ru' ? 'Базовое разделение' : 'Базове розділення'}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* 4 stems */}
              <button
                type="button"
                onClick={() => setSeparationMode('4_stems')}
                className={`tile-3d p-4 rounded-xl border cursor-pointer flex items-center justify-between text-left ${
                  separationMode === '4_stems'
                    ? 'btn-active-orange'
                    : 'bg-[#090d18] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold shrink-0 ${
                      separationMode === '4_stems'
                        ? 'bg-black/25 text-white'
                        : 'bg-cyan-500/20 text-cyan-400'
                    }`}
                  >
                    4
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">
                      {language === 'ru' ? 'Вокал, Барабаны, Бас, Другое' : 'Вокал, Барабани, Бас, Інше'}
                    </div>
                    <div
                      className={`text-xs ${
                        separationMode === '4_stems' ? 'text-orange-100' : 'text-slate-500'
                      }`}
                    >
                      4 {language === 'ru' ? 'трека' : 'доріжки'}
                    </div>
                  </div>
                </div>
                {separationMode === '4_stems' && (
                  <CheckCircle2 className="w-5 h-5 text-white shrink-0" />
                )}
              </button>

              {/* 2 stems */}
              <button
                type="button"
                onClick={() => setSeparationMode('2_stems')}
                className={`tile-3d p-4 rounded-xl border cursor-pointer flex items-center justify-between text-left ${
                  separationMode === '2_stems'
                    ? 'btn-active-orange'
                    : 'bg-[#090d18] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold shrink-0 ${
                      separationMode === '2_stems'
                        ? 'bg-black/25 text-white'
                        : 'bg-purple-500/20 text-purple-400'
                    }`}
                  >
                    2
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">
                      {language === 'ru' ? 'Вокал, Инструментал' : 'Вокал, Інструментал'}
                    </div>
                    <div
                      className={`text-xs ${
                        separationMode === '2_stems' ? 'text-orange-100' : 'text-slate-500'
                      }`}
                    >
                      2 {language === 'ru' ? 'трека' : 'доріжки'}
                    </div>
                  </div>
                </div>
                {separationMode === '2_stems' && (
                  <CheckCircle2 className="w-5 h-5 text-white shrink-0" />
                )}
              </button>
            </div>
          </div>

          {/* Section 2: Особое разделение (8 stems) */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-xs sm:text-sm font-bold text-slate-200">
                {language === 'ru' ? 'Особое разделение' : 'Особливе розділення (Студійний DAW)'}
              </h3>
              <button
                type="button"
                onClick={() => setSeparationMode('8_stems')}
                className={`pad-3d text-xs px-3 py-1.5 rounded-lg border font-bold whitespace-nowrap ${
                  separationMode === '8_stems'
                    ? 'btn-active-orange'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {language === 'ru' ? 'Выбрать все 8 дорожек' : 'Обрати всі 8 доріжок'}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { icon: Mic, name: language === 'ru' ? 'Голос' : 'Голос', color: '#a855f7' },
                { icon: Guitar, name: language === 'ru' ? 'Гитара' : 'Гітара', color: '#10b981' },
                { icon: Radio, name: language === 'ru' ? 'Бас' : 'Бас', color: '#06b6d4' },
                { icon: Disc, name: language === 'ru' ? 'Ударные' : 'Ударні', color: '#f59e0b' },
                { icon: Piano, name: language === 'ru' ? 'Клавишные' : 'Клавішні', color: '#38bdf8' },
                { icon: Piano, name: language === 'ru' ? 'Клавиши' : 'Клавіші', color: '#818cf8' },
                { icon: Sliders, name: language === 'ru' ? 'Духовой' : 'Духові', color: '#ec4899' },
                { icon: Sliders, name: language === 'ru' ? 'Струнные' : 'Струнні', color: '#14b8a6' },
              ].map((item, idx) => {
                const Icon = item.icon;
                const is8 = separationMode === '8_stems';
                return (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => setSeparationMode('8_stems')}
                    className={`tile-3d p-3 rounded-xl border flex items-center gap-2.5 cursor-pointer text-left ${
                      is8
                        ? 'btn-active-orange'
                        : 'bg-[#090d18] border-slate-800/80 text-slate-400 hover:text-white'
                    }`}
                  >
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                      style={
                        is8
                          ? { backgroundColor: 'rgba(255,255,255,0.2)' }
                          : { backgroundColor: `${item.color}25` }
                      }
                    >
                      <Icon className="w-3.5 h-3.5" style={{ color: is8 ? '#ffffff' : item.color }} />
                    </div>
                    <span className="text-xs font-semibold truncate">{item.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Progress bar when separating */}
          {isProcessing && (
            <div className="p-4 bg-slate-950 rounded-xl border border-cyan-500/40 flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <div className="flex items-center gap-2 text-cyan-400">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{statusMessage}</span>
                </div>
                <span className="font-mono text-cyan-300 font-extrabold">{progress}%</span>
              </div>
              <div className="w-full bg-slate-900 h-2.5 rounded-full overflow-hidden border border-slate-800">
                <div
                  className="bg-gradient-to-r from-cyan-500 via-indigo-500 to-purple-500 h-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Download ZIP and individual stems when finished */}
          {isDone && separatedTrack && (
            <div className="flex flex-col gap-3">
              <div className="p-4 bg-emerald-950/30 border border-emerald-500/40 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-sm font-bold text-white">
                      {language === 'ru' ? 'Трек успешно разложен на дорожки!' : 'Трек успішно розкладено на доріжки!'}
                    </div>
                    <div className="text-xs text-slate-400">
                      {separatedTrack.stems.length} {language === 'ru' ? 'изолированных стемов готовы к экспорту' : 'ізольованих стемів готові'}
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleDownloadAllZip}
                  disabled={isDownloadingZip}
                  className="pad-3d flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-xs font-black shadow-lg shadow-emerald-500/20 whitespace-nowrap"
                >
                  {isDownloadingZip ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>
                    {language === 'ru' ? 'Скачать все стемы (ZIP)' : 'Завантажити всі стеми (ZIP)'}
                  </span>
                </button>
              </div>

              {zipError && (
                <div className="p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-200 text-xs">
                  {zipError}
                </div>
              )}

              {/* Individual Stem Quick Download Cards */}
              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded-xl flex flex-col gap-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  {language === 'ru' ? 'Скачать отдельные стемы (WAV):' : 'Завантажити окремі стеми (WAV):'}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {separatedTrack.stems.map((stem) => (
                    <button
                      key={stem.id}
                      onClick={() => handleDownloadSingleStem(stem)}
                      disabled={downloadingStemId === stem.id}
                      className="tile-3d p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/50 flex items-center justify-between gap-1.5 text-xs text-white text-left"
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <div
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: stem.color }}
                        />
                        <span className="truncate font-semibold">{stem.name}</span>
                      </div>
                      {downloadingStemId === stem.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400 shrink-0" />
                      ) : (
                        <Download className="w-3.5 h-3.5 text-slate-400 hover:text-cyan-400 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Bar */}
        <div className="p-4 sm:p-5 border-t border-slate-800/80 bg-[#0e1424] flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* File status */}
          <div className="flex items-center gap-2.5 text-xs text-slate-300">
            {selectedFile ? (
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-semibold text-white truncate max-w-[220px]">
                  {selectedFile.name}
                </span>
                <span className="text-slate-500">
                  ({(selectedFile.size / (1024 * 1024)).toFixed(1)} МБ)
                </span>
              </div>
            ) : (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 text-cyan-400 hover:underline"
              >
                <FileAudio className="w-4 h-4" />
                <span>{language === 'ru' ? 'Нажмите для выбора файла' : 'Оберіть аудіофайл'}</span>
              </button>
            )}
          </div>

          {/* Right controls: Hi-Fi Toggle and Submit Button */}
          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            {/* Hi-Fi Switch */}
            <button
              onClick={() => setIsHiFi(!isHiFi)}
              className={`pad-3d flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border whitespace-nowrap ${
                isHiFi
                  ? 'btn-active-orange'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              <Zap className={`w-3.5 h-3.5 ${isHiFi ? 'text-white fill-white' : ''}`} />
              <span>HI-FI</span>
            </button>

            {/* Submit / Open Studio */}
            <button
              onClick={isDone ? onClose : handleStartSeparation}
              disabled={isProcessing}
              className="pad-3d flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 hover:from-cyan-400 hover:to-indigo-500 text-white text-xs sm:text-sm font-black shadow-lg shadow-cyan-500/25 min-h-[42px] whitespace-nowrap"
            >
              <span>
                {isDone
                  ? language === 'ru'
                    ? 'Открыть в Студии →'
                    : 'Відкрити в Студії →'
                  : language === 'ru'
                  ? 'Отправить →'
                  : 'Відправити →'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
