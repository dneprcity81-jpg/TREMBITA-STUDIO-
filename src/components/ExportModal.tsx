import { downloadBlob } from '../platform/download';
import React, { useState } from 'react';
import { TrackItem, Language, ExportFormat } from '../types/studio';
import {
  Download,
  X,
  Music,
  Check,
  Loader2,
  Sliders,
  FileAudio,
  CheckCircle2,
  Archive,
  Volume2,
  Layers,
  Sparkles,
} from 'lucide-react';
import { audioEngine } from '../audio/AudioEngine';
import { generateMidiFile } from '../audio/MidiGenerator';
import { getTranslation } from '../i18n/translations';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  track: TrackItem;
  language: Language;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  track,
  language,
}) => {
  const t = (key: string) => getTranslation(language, key);

  // Export parameters
  const [exportFormat, setExportFormat] = useState<ExportFormat>('wav');
  const [sampleRate, setSampleRate] = useState<number>(44100);
  const [channels, setChannels] = useState<number>(2);
  const [bitrate, setBitrate] = useState<
    '16bit' | '24bit' | '32float' | '128kbps' | '192kbps' | '256kbps' | '320kbps' | 'lossless'
  >('16bit');
  const [exportMode, setExportMode] = useState<'master' | 'isolated' | 'backing' | 'drumless'>('master');
  const [selectedStemId, setSelectedStemId] = useState<string>(track.stems[0]?.id || '');
  const [applyMastering, setApplyMastering] = useState<boolean>(true);

  // Execution & Progress state
  const [isRendering, setIsRendering] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  if (!isOpen) return null;

  // Single Audio Render Export
  const handleExportAudio = async () => {
    setIsRendering(true);
    setProgressPercent(10);
    setStatusMessage('Підготовка рендерингу...');
    setDownloadSuccess(null);

    try {
      setProgressPercent(35);
      setStatusMessage('Офлайн DSP рендеринг аудіодоріжок...');
      const blob = await audioEngine.exportToAudio(
        exportFormat,
        bitrate,
        exportMode,
        selectedStemId,
        applyMastering,
        sampleRate,
        channels
      );

      setProgressPercent(90);
      setStatusMessage('Формування файлу...');

      const cleanTrackName = track.title.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
      const ext = exportFormat;
      const chLabel = channels === 1 ? 'mono' : 'stereo';
      const srLabel = `${sampleRate / 1000}k`;
      const filename = `${cleanTrackName}_${exportMode}_${srLabel}_${chLabel}_${bitrate}.${ext}`;
      await downloadBlob(blob, filename);

      setIsRendering(false);
      setProgressPercent(100);
      setDownloadSuccess(`Файл ${filename} успішно завантажено!`);
      setTimeout(() => setDownloadSuccess(null), 4000);
    } catch (err: any) {
      console.error('Audio export error:', err);
      setIsRendering(false);
      setStatusMessage('Помилка рендерингу');
    }
  };

  // MIDI Export (.mid)
  const handleExportMidi = async () => {
    try {
      const midiBlob = generateMidiFile(track);
      const cleanName = track.title.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
      const filename = `${cleanName}_chords_tempo.mid`;
      await downloadBlob(midiBlob, filename);

      setDownloadSuccess(`MIDI файл ${filename} успішно збережено!`);
      setTimeout(() => setDownloadSuccess(null), 4000);
    } catch (err: any) {
      console.error('MIDI export error:', err);
    }
  };

  // ZIP Stems Export (.zip)
  const handleExportZip = async (includeMaster: boolean = true) => {
    setIsRendering(true);
    setProgressPercent(5);
    setStatusMessage('Підготовка архіватора ZIP...');
    setDownloadSuccess(null);

    try {
      const zipBlob = await audioEngine.exportStemsToZip(
        {
          format: exportFormat,
          sampleRate,
          channels,
          bitrate,
          includeMaster,
          includeMidi: true,
          applyMastering,
        },
        (pct, msg) => {
          setProgressPercent(pct);
          setStatusMessage(msg);
        }
      );

      const cleanName = track.title.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
      const suffix = includeMaster ? 'full_package' : 'stems_only';
      const filename = `${cleanName}_${suffix}_${sampleRate / 1000}k_${channels === 1 ? 'mono' : 'stereo'}.zip`;
      await downloadBlob(zipBlob, filename);

      setIsRendering(false);
      setDownloadSuccess(`ZIP архів ${filename} успішно завантажено!`);
      setTimeout(() => setDownloadSuccess(null), 4500);
    } catch (err: any) {
      console.error('ZIP export error:', err);
      setIsRendering(false);
      setStatusMessage('Помилка архівації');
    }
  };

  const formats: { id: ExportFormat; label: string; desc: string }[] = [
    { id: 'wav', label: 'WAV', desc: 'Studio PCM (Нестиснутий)' },
    { id: 'mp3', label: 'MP3', desc: 'MPEG-3 (Універсальний)' },
    { id: 'flac', label: 'FLAC', desc: 'Lossless (Без втрат)' },
    { id: 'ogg', label: 'OGG', desc: 'Ogg Vorbis (Веб-потік)' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-xl bg-[#0b0f17] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800/80 bg-slate-900/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-white tracking-tight">
                {t('export_title')}
              </h2>
              <p className="text-[11px] text-slate-400">
                {track.title} • {track.bpm} BPM • {track.key}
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

        {/* Scrollable Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* Format Selection Buttons */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5 block">
              {t('export_format_title')}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {formats.map((f) => {
                const isSel = exportFormat === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => {
                      setExportFormat(f.id);
                      if (f.id === 'mp3') setBitrate('320kbps');
                      else if (f.id === 'flac') setBitrate('24bit');
                    }}
                    className={`tile-3d p-2.5 rounded-xl border text-center flex flex-col items-center gap-1 touch-manipulation ${
                      isSel
                        ? 'btn-active-orange font-bold'
                        : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <FileAudio className="w-4 h-4" />
                    <span className="text-xs">{f.label}</span>
                    <span className={`text-[9px] leading-none ${isSel ? 'text-orange-100' : 'text-slate-500'}`}>
                      {f.desc.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sample Rate */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center justify-between">
              <span>Частота дискретизації (Sample Rate)</span>
              <span className="text-cyan-400 font-mono text-[11px]">{sampleRate / 1000} kHz</span>
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                onClick={() => setSampleRate(44100)}
                className={`pad-3d py-2 px-2.5 rounded-lg border text-xs font-semibold touch-manipulation text-center whitespace-nowrap ${
                  sampleRate === 44100
                    ? 'btn-active-orange'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                44.1 kHz (CD)
              </button>
              <button
                onClick={() => setSampleRate(48000)}
                className={`pad-3d py-2 px-2.5 rounded-lg border text-xs font-semibold touch-manipulation text-center whitespace-nowrap ${
                  sampleRate === 48000
                    ? 'btn-active-orange'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                48.0 kHz (Studio)
              </button>
              <button
                onClick={() => setSampleRate(96000)}
                className={`pad-3d py-2 px-2.5 rounded-lg border text-xs font-semibold touch-manipulation text-center whitespace-nowrap ${
                  sampleRate === 96000
                    ? 'btn-active-orange'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                96.0 kHz (Hi-Res)
              </button>
            </div>
          </div>

          {/* Channels: Stereo vs Mono */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center justify-between">
              <span>Кількість каналів (Channels)</span>
              <span className="text-cyan-400 font-mono text-[11px]">{channels === 2 ? '2.0 Stereo' : '1.0 Mono'}</span>
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => setChannels(2)}
                className={`pad-3d py-2 px-3 rounded-lg border text-xs font-semibold touch-manipulation flex items-center justify-center gap-2 whitespace-nowrap ${
                  channels === 2
                    ? 'btn-active-orange'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Стерео (2.0 Stereo)</span>
              </button>
              <button
                onClick={() => setChannels(1)}
                className={`pad-3d py-2 px-3 rounded-lg border text-xs font-semibold touch-manipulation flex items-center justify-center gap-2 whitespace-nowrap ${
                  channels === 1
                    ? 'btn-active-orange'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Моно (1.0 Mono)</span>
              </button>
            </div>
          </div>

          {/* Bit Depth / Bitrate */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5 block">
              {exportFormat === 'mp3' || exportFormat === 'ogg' ? 'Бітрейт аудіопотоку' : 'Розрядність PCM'}
            </label>

            {exportFormat === 'mp3' || exportFormat === 'ogg' ? (
              <div className="grid grid-cols-4 gap-2.5">
                {(['128kbps', '192kbps', '256kbps', '320kbps'] as const).map((b) => (
                  <button
                    key={b}
                    onClick={() => setBitrate(b)}
                    className={`pad-3d py-2 px-2 rounded-lg border text-xs font-semibold touch-manipulation text-center ${
                      bitrate === b
                        ? 'btn-active-orange'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {b.replace('kbps', 'k')}
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  onClick={() => setBitrate('16bit')}
                  className={`pad-3d py-2 px-2 rounded-lg border text-xs font-semibold touch-manipulation text-center ${
                    bitrate === '16bit'
                      ? 'btn-active-orange'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  16-bit PCM
                </button>
                <button
                  onClick={() => setBitrate('24bit')}
                  className={`pad-3d py-2 px-2 rounded-lg border text-xs font-semibold touch-manipulation text-center ${
                    bitrate === '24bit'
                      ? 'btn-active-orange'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  24-bit Hi-Res
                </button>
                <button
                  onClick={() => setBitrate('32float')}
                  className={`pad-3d py-2 px-2 rounded-lg border text-xs font-semibold touch-manipulation text-center ${
                    bitrate === '32float'
                      ? 'btn-active-orange'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  32-bit Float
                </button>
              </div>
            )}
          </div>

          {/* Export Mode Selection */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5 block">
              {t('export_mode_title')}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={() => setExportMode('master')}
                className={`tile-3d p-2.5 rounded-xl border text-left flex flex-col gap-0.5 ${
                  exportMode === 'master'
                    ? 'btn-active-orange'
                    : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <span className={`text-xs font-bold ${exportMode === 'master' ? 'text-white' : 'text-cyan-400'}`}>
                  {t('export_master')}
                </span>
                <span className={`text-[10px] ${exportMode === 'master' ? 'text-orange-100' : 'text-slate-400'}`}>
                  {t('export_master_desc')}
                </span>
              </button>

              <button
                onClick={() => setExportMode('backing')}
                className={`tile-3d p-2.5 rounded-xl border text-left flex flex-col gap-0.5 ${
                  exportMode === 'backing'
                    ? 'btn-active-orange'
                    : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <span className={`text-xs font-bold ${exportMode === 'backing' ? 'text-white' : 'text-purple-400'}`}>
                  {t('export_backing')}
                </span>
                <span className={`text-[10px] ${exportMode === 'backing' ? 'text-orange-100' : 'text-slate-400'}`}>
                  {t('export_backing_desc')}
                </span>
              </button>

              <button
                onClick={() => setExportMode('isolated')}
                className={`tile-3d p-2.5 rounded-xl border text-left flex flex-col gap-0.5 ${
                  exportMode === 'isolated'
                    ? 'btn-active-orange'
                    : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <span className={`text-xs font-bold ${exportMode === 'isolated' ? 'text-white' : 'text-amber-400'}`}>
                  {t('export_isolated')}
                </span>
                <span className={`text-[10px] ${exportMode === 'isolated' ? 'text-orange-100' : 'text-slate-400'}`}>
                  {t('export_isolated_desc')}
                </span>
              </button>

              <button
                onClick={() => setExportMode('drumless')}
                className={`tile-3d p-2.5 rounded-xl border text-left flex flex-col gap-0.5 ${
                  exportMode === 'drumless'
                    ? 'btn-active-orange'
                    : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <span className={`text-xs font-bold ${exportMode === 'drumless' ? 'text-white' : 'text-emerald-400'}`}>
                  {t('export_drumless')}
                </span>
                <span className={`text-[10px] ${exportMode === 'drumless' ? 'text-orange-100' : 'text-slate-400'}`}>
                  {t('export_drumless_desc')}
                </span>
              </button>
            </div>
          </div>

          {/* Stem Selector when isolated */}
          {exportMode === 'isolated' && (
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-2.5 flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-300">{t('choose_stem')}</label>
              <select
                value={selectedStemId}
                onChange={(e) => setSelectedStemId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-white focus:outline-hidden focus:border-cyan-500"
              >
                {track.stems.map((s) => (
                  <option key={s.id} value={s.id}>
                    {t(s.type)} ({s.name})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Apply Mastering Checkbox */}
          <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <input
              type="checkbox"
              id="masteringCheck"
              checked={applyMastering}
              onChange={(e) => setApplyMastering(e.target.checked)}
              className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
            />
            <label htmlFor="masteringCheck" className="text-xs font-semibold text-slate-300 cursor-pointer flex-1">
              {t('export_apply_mastering')}
            </label>
          </div>

          {/* Progress / Status banner */}
          {isRendering && (
            <div className="p-3 bg-slate-950 border border-cyan-500/40 rounded-xl flex flex-col gap-1.5 animate-in fade-in">
              <div className="flex items-center justify-between text-xs">
                <span className="text-cyan-300 font-bold flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                  {statusMessage}
                </span>
                <span className="font-mono text-cyan-400 font-extrabold">{progressPercent}%</span>
              </div>
              <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-r from-cyan-500 to-emerald-500 h-full transition-all duration-200"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}

          {/* Success banner */}
          {downloadSuccess && (
            <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-800/80 text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{downloadSuccess}</span>
            </div>
          )}

          {/* Action 1: Standard Audio Render Button */}
          <button
            onClick={handleExportAudio}
            disabled={isRendering}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-600 to-cyan-600 hover:brightness-110 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 disabled:opacity-50 transition active:scale-95 min-h-[44px] touch-manipulation"
          >
            {isRendering ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>{statusMessage || t('rendering_audio')}</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4 text-white" />
                <span>
                  {t('export_download_btn')} {exportFormat.toUpperCase()} ({sampleRate / 1000}kHz,{' '}
                  {channels === 1 ? 'Mono' : 'Stereo'}, {bitrate})
                </span>
              </>
            )}
          </button>

          {/* Specialized ZIP & MIDI Export Options */}
          <div className="pt-2 border-t border-slate-800/80 space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Пакетний експорт у ZIP та MIDI
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {/* ZIP Archive: All 8 Stems */}
              <button
                onClick={() => handleExportZip(false)}
                disabled={isRendering}
                className="p-2.5 rounded-xl bg-indigo-950/40 border border-indigo-700/50 hover:bg-indigo-900/50 text-indigo-200 text-xs font-bold transition flex items-center gap-2 active:scale-95 disabled:opacity-50 touch-manipulation"
              >
                <Archive className="w-4 h-4 text-indigo-400 shrink-0" />
                <div className="text-left">
                  <span className="block text-white font-extrabold text-xs">Всі 8 стемів у ZIP</span>
                  <span className="text-[10px] text-indigo-300">Окремі доріжки (WAV)</span>
                </div>
              </button>

              {/* ZIP Archive: Full Studio Package (Stems + Master + MIDI) */}
              <button
                onClick={() => handleExportZip(true)}
                disabled={isRendering}
                className="p-2.5 rounded-xl bg-purple-950/40 border border-purple-700/50 hover:bg-purple-900/50 text-purple-200 text-xs font-bold transition flex items-center gap-2 active:scale-95 disabled:opacity-50 touch-manipulation"
              >
                <Layers className="w-4 h-4 text-purple-400 shrink-0" />
                <div className="text-left">
                  <span className="block text-white font-extrabold text-xs">Повний ZIP пакет</span>
                  <span className="text-[10px] text-purple-300">Стеми + Майстер + MIDI</span>
                </div>
              </button>
            </div>

            {/* Direct MIDI Export (.mid) */}
            <button
              onClick={handleExportMidi}
              disabled={isRendering}
              className="w-full p-2.5 rounded-xl bg-amber-950/30 border border-amber-700/50 hover:bg-amber-900/40 text-amber-200 text-xs font-bold transition flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 touch-manipulation"
            >
              <Music className="w-4 h-4 text-amber-400" />
              <span>Експорт гармонії та темпу в MIDI (.mid)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
