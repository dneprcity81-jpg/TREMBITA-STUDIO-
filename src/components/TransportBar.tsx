import React, { useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Repeat,
  Gauge,
  Music2,
  ChevronUp,
  ChevronDown,
  Volume2,
} from 'lucide-react';
import { LoopRegion, AudioDspSettings, Language } from '../types/studio';
import { getTranslation } from '../i18n/translations';

interface TransportBarProps {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  loopRegion: LoopRegion;
  dspSettings: AudioDspSettings;
  language: Language;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onToggleLoop: () => void;
  onSeek: (time: number) => void;
  onChangeDsp: (settings: AudioDspSettings) => void;
  onToggleMobileMixer?: () => void;
  isMobileMixerOpen?: boolean;
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 10);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms}`;
}

export const TransportBar: React.FC<TransportBarProps> = ({
  isPlaying,
  currentTime,
  duration,
  loopRegion,
  dspSettings,
  language,
  onPlay,
  onPause,
  onStop,
  onToggleLoop,
  onSeek,
  onChangeDsp,
  onToggleMobileMixer,
  isMobileMixerOpen,
}) => {
  const t = (key: Parameters<typeof getTranslation>[1]) => getTranslation(language, key);
  const [showPitchPopup, setShowPitchPopup] = useState(false);
  const [showSpeedPopup, setShowSpeedPopup] = useState(false);

  const handlePitchChange = (semitones: number) => {
    onChangeDsp({ ...dspSettings, pitchSemitones: semitones });
  };

  const handleSpeedChange = (tempo: number) => {
    onChangeDsp({ ...dspSettings, tempoMultiplier: tempo });
  };

  return (
    <div className="shrink-0 z-30 bg-[#090d16]/95 backdrop-blur-md border-t border-slate-800 px-2.5 sm:px-6 py-2 select-none shadow-2xl w-full touch-manipulation">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-1.5 sm:gap-4 min-w-0">
        {/* Left: Time & Rewind */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => onSeek(0)}
            className="pad-3d w-10 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center border border-slate-800 touch-manipulation"
            title={t('rewind')}
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <div className="flex items-baseline gap-1 font-mono text-xs sm:text-sm tabular-nums whitespace-nowrap">
            <span className="font-bold text-cyan-400">{formatTime(currentTime)}</span>
            <span className="text-slate-600">/</span>
            <span className="text-slate-400">{formatTime(duration)}</span>
          </div>
        </div>

        {/* Center: Primary Play / Pause & Loop */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={onToggleLoop}
            className={`pad-3d hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap ${
              loopRegion.enabled
                ? 'btn-active-orange'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
            title={t('loop')}
          >
            <Repeat className="w-3.5 h-3.5" />
            <span>{t('loop')}</span>
          </button>

          {/* Primary Big Play / Pause Button */}
          <button
            onClick={isPlaying ? onPause : onPlay}
            className={`pad-3d w-11 h-11 sm:w-12 sm:h-12 rounded-2xl border text-white flex items-center justify-center shadow-lg ${
              isPlaying
                ? 'btn-active-orange'
                : 'bg-gradient-to-tr from-cyan-500 via-indigo-500 to-purple-600 border-cyan-400/30 shadow-cyan-500/25 hover:brightness-110'
            }`}
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 sm:w-6 sm:h-6 fill-white" />
            ) : (
              <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-white ml-0.5" />
            )}
          </button>
        </div>

        {/* Right: Pitch & Tempo Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Pitch Shifter Trigger & Control */}
          <div className="relative">
            <button
              onClick={() => {
                setShowPitchPopup(!showPitchPopup);
                setShowSpeedPopup(false);
              }}
              className={`pad-3d flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap ${
                showPitchPopup || dspSettings.pitchSemitones !== 0
                  ? 'btn-active-orange'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
              }`}
              title={t('pitch_shift')}
            >
              <Music2 className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono tabular-nums">
                {dspSettings.pitchSemitones > 0 ? `+${dspSettings.pitchSemitones}` : dspSettings.pitchSemitones} st
              </span>
            </button>

            {showPitchPopup && (
              <div className="absolute bottom-12 right-0 w-64 bg-[#111728] border border-slate-700/80 rounded-xl p-3 shadow-2xl z-50 flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
                  <span>{t('pitch_shift')}</span>
                  <span className="font-mono text-orange-400">
                    {dspSettings.pitchSemitones > 0 ? `+${dspSettings.pitchSemitones}` : dspSettings.pitchSemitones} {t('semitones')}
                  </span>
                </div>
                <input
                  type="range"
                  min="-12"
                  max="12"
                  step="1"
                  value={dspSettings.pitchSemitones}
                  onChange={(e) => handlePitchChange(parseInt(e.target.value, 10))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-500">
                  <span>-12 st</span>
                  <button
                    onClick={() => handlePitchChange(0)}
                    className="text-orange-400 hover:underline font-bold"
                  >
                    {t('reset')} (0)
                  </button>
                  <span>+12 st</span>
                </div>
              </div>
            )}
          </div>

          {/* Tempo / Speed Trigger & Control */}
          <div className="relative">
            <button
              onClick={() => {
                setShowSpeedPopup(!showSpeedPopup);
                setShowPitchPopup(false);
              }}
              className={`pad-3d flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap ${
                showSpeedPopup || dspSettings.tempoMultiplier !== 1.0
                  ? 'btn-active-orange'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
              }`}
              title={t('playback_speed')}
            >
              <Gauge className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono tabular-nums">
                {Math.round(dspSettings.tempoMultiplier * 100)}%
              </span>
            </button>

            {showSpeedPopup && (
              <div className="absolute bottom-12 right-0 w-64 bg-[#111728] border border-slate-700/80 rounded-xl p-3 shadow-2xl z-50 flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
                  <span>{t('playback_speed')}</span>
                  <span className="font-mono text-orange-400">
                    {Math.round(dspSettings.tempoMultiplier * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="1.5"
                  step="0.05"
                  value={dspSettings.tempoMultiplier}
                  onChange={(e) => handleSpeedChange(parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-500">
                  <span>50%</span>
                  <button
                    onClick={() => handleSpeedChange(1.0)}
                    className="text-orange-400 hover:underline font-bold"
                  >
                    100% ({t('normal')})
                  </button>
                  <span>150%</span>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Mixer Visibility Toggle */}
          {onToggleMobileMixer && (
            <button
              onClick={onToggleMobileMixer}
              className={`pad-3d lg:hidden p-2 rounded-xl border ${
                isMobileMixerOpen
                  ? 'btn-active-orange'
                  : 'bg-slate-900 text-slate-300 hover:text-white border-slate-800'
              }`}
              title="Toggle Multi-Track Mixer"
            >
              {isMobileMixerOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
