import React, { useState } from 'react';
import { Volume2, VolumeX, Minus, Plus, Bell } from 'lucide-react';
import { Language } from '../types/studio';
import { getTranslation } from '../i18n/translations';

interface SmartMetronomeProps {
  bpm: number;
  originalBpm: number;
  timeSignature: '4/4' | '3/4' | '6/8';
  metronomeEnabled: boolean;
  metronomeVolume: number;
  currentBeat: number;
  isDownbeat: boolean;
  language: Language;
  onToggleMetronome: () => void;
  onChangeBpm: (newBpm: number) => void;
  onChangeTimeSignature: (ts: '4/4' | '3/4' | '6/8') => void;
  onChangeVolume: (vol: number) => void;
}

export const SmartMetronome: React.FC<SmartMetronomeProps> = React.memo(({
  bpm,
  originalBpm,
  timeSignature,
  metronomeEnabled,
  metronomeVolume,
  currentBeat,
  isDownbeat,
  language,
  onToggleMetronome,
  onChangeBpm,
  onChangeTimeSignature,
  onChangeVolume,
}) => {
  const t = (key: Parameters<typeof getTranslation>[1]) => getTranslation(language, key);
  const [tapTimes, setTapTimes] = useState<number[]>([]);

  // Tap tempo calculator
  const handleTapTempo = () => {
    const now = Date.now();
    const recentTaps = [...tapTimes.filter((t) => now - t < 3000), now];
    setTapTimes(recentTaps);

    if (recentTaps.length >= 3) {
      const intervals = [];
      for (let i = 1; i < recentTaps.length; i++) {
        intervals.push(recentTaps[i] - recentTaps[i - 1]);
      }
      const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      const calculatedBpm = Math.round(60000 / avgInterval);
      if (calculatedBpm >= 40 && calculatedBpm <= 280) {
        onChangeBpm(calculatedBpm);
      }
    }
  };

  const beatsCount = timeSignature === '3/4' ? 3 : (timeSignature === '6/8' ? 6 : 4);

  return (
    <div className="bg-[#0b0f19] border-b border-slate-800/80 px-4 py-3 flex flex-wrap items-center justify-between gap-4">
      {/* Left: BPM Control & Tap */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-xl p-1">
          <button
            onClick={() => onChangeBpm(Math.max(40, bpm - 1))}
            className="w-7 h-7 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition"
            title="Decrease BPM"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          
          <div className="flex flex-col items-center px-2">
            <span className="text-sm sm:text-base font-bold font-mono text-cyan-400 tabular-nums leading-none">
              {Math.round(bpm)}
            </span>
            <span className="text-[9px] font-semibold tracking-wider text-slate-500 uppercase mt-0.5">
              {t('bpm')}
            </span>
          </div>

          <button
            onClick={() => onChangeBpm(Math.min(260, bpm + 1))}
            className="w-7 h-7 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition"
            title="Increase BPM"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {bpm !== originalBpm && (
          <button
            onClick={() => onChangeBpm(originalBpm)}
            className="text-[11px] font-mono text-amber-400 hover:text-amber-300 underline"
            title={`${t('reset_bpm')} (${originalBpm})`}
          >
            {t('reset_bpm')} ({originalBpm})
          </button>
        )}

        <button
          onClick={handleTapTempo}
          className="px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg transition active:scale-95"
          title={t('tap_tempo')}
        >
          {t('tap_tempo')}
        </button>

        {/* Time Signature Dropdown */}
        <select
          value={timeSignature}
          onChange={(e) => onChangeTimeSignature(e.target.value as '4/4' | '3/4' | '6/8')}
          className="bg-slate-900 border border-slate-800 text-xs font-mono font-semibold text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-cyan-500"
        >
          <option value="4/4">4/4</option>
          <option value="3/4">3/4</option>
          <option value="6/8">6/8</option>
        </select>
      </div>

      {/* Center: Visual Metronome Beat Indicator */}
      <div className="flex items-center gap-1.5">
        {Array.from({ length: beatsCount }).map((_, i) => {
          const beatNum = i + 1;
          const isActive = currentBeat === beatNum;
          const isDown = beatNum === 1;

          return (
            <div
              key={i}
              className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold transition-all duration-75 ${
                isActive
                  ? isDown
                    ? 'bg-rose-500 text-white scale-110 shadow-[0_0_12px_rgba(244,63,94,0.9)]'
                    : 'bg-cyan-500 text-slate-950 scale-105 shadow-[0_0_10px_rgba(6,182,212,0.8)]'
                  : 'bg-slate-900/80 text-slate-500 border border-slate-800'
              }`}
            >
              {beatNum}
            </div>
          );
        })}
      </div>

      {/* Right: Metronome Audio Click Toggle & Volume */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleMetronome}
          className={`pad-3d flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold whitespace-nowrap min-h-[36px] ${
            metronomeEnabled
              ? 'btn-active-orange'
              : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
          }`}
          title="Toggle Metronome Audio Click Track"
        >
          {metronomeEnabled ? <Volume2 className="w-4 h-4 text-white" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          <span>{t('click_track')}</span>
        </button>

        {metronomeEnabled && (
          <div className="hidden sm:flex items-center gap-1.5">
            <span className="text-[10px] text-slate-400 font-mono">{t('vol')}</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={metronomeVolume}
              onChange={(e) => onChangeVolume(parseFloat(e.target.value))}
              className="w-16 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
          </div>
        )}
      </div>
    </div>
  );
});
