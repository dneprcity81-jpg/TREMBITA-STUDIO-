import React, { useState } from 'react';
import {
  Flame,
  RotateCcw,
  Mic,
  Disc3,
  Waves,
  Music,
  Radio,
  Sliders,
  SlidersHorizontal,
  Activity,
  Layers,
} from 'lucide-react';
import { TrackItem, Language, StemChannel, StemType, AudioFxPresetType } from '../types/studio';
import { getTranslation } from '../i18n/translations';
import { audioEngine, AUDIO_FX_PRESETS } from '../audio/AudioEngine';
import { TouchFader } from './TouchFader';

interface DedicatedMixingViewProps {
  currentTrack: TrackItem | null;
  language: Language;
  onTrackUpdated: (updatedTrack: TrackItem) => void;
  onOpenAiChat?: () => void;
}

const STEM_ICONS: Record<
  StemType,
  React.FC<{ className?: string; style?: React.CSSProperties }>
> = {
  lead_vocals: Mic,
  backing_vocals: Mic,
  drums: Disc3,
  bass: Waves,
  guitar_electric: Music,
  guitar_acoustic: Music,
  piano: Music,
  synth_fx: Radio,
  vocals: Mic,
  guitar: Music,
  other: SlidersHorizontal,
};

export const DedicatedMixingView: React.FC<DedicatedMixingViewProps> = ({
  currentTrack,
  language,
  onTrackUpdated,
}) => {
  const t = (key: string) => getTranslation(language, key);
  const [selectedStemId, setSelectedStemId] = useState<string | null>(
    currentTrack?.stems[0]?.id || null
  );
  const [activeFxPresetId, setActiveFxPresetId] = useState<AudioFxPresetType | null>(null);

  const handleSelectFxPreset = (presetId: AudioFxPresetType) => {
    if (activeFxPresetId === presetId) {
      setActiveFxPresetId(null);
      audioEngine.resetAudioFxPreset();
      return;
    }
    setActiveFxPresetId(presetId);
    audioEngine.applyAudioFxPreset(presetId);
  };

  if (!currentTrack) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-center text-slate-500">
        <div>
          <Layers className="w-12 h-12 mx-auto mb-3 opacity-40 text-cyan-400" />
          <p className="text-base font-semibold text-slate-300">{t('select_track_prompt')}</p>
        </div>
      </div>
    );
  }

  const handleUpdateStemFx = (stemId: string, updates: Partial<StemChannel>) => {
    const updatedStems = currentTrack.stems.map((s) => {
      if (s.id === stemId) {
        const next = { ...s, ...updates };
        audioEngine.updateChannelFx(stemId, updates);
        if (
          updates.volume !== undefined ||
          updates.pan !== undefined ||
          updates.muted !== undefined ||
          updates.soloed !== undefined
        ) {
          audioEngine.updateStemParameters(
            stemId,
            next.volume,
            next.pan,
            next.muted,
            next.soloed
          );
        }
        return next;
      }
      return s;
    });

    onTrackUpdated({
      ...currentTrack,
      stems: updatedStems,
    });
  };

  const handleResetAllFx = () => {
    const updatedStems = currentTrack.stems.map((s) => {
      const resetValues = {
        volume: 1.0,
        pan: 0.0,
        muted: false,
        soloed: false,
        eqLow: 0,
        eqMid: 0,
        eqHigh: 0,
        compression: 0,
        drive: 0,
        reverbSend: 0.1,
        delaySend: 0,
      };
      audioEngine.updateChannelFx(s.id, resetValues);
      audioEngine.updateStemParameters(s.id, 1.0, 0.0, false, false);
      return { ...s, ...resetValues };
    });

    onTrackUpdated({
      ...currentTrack,
      stems: updatedStems,
    });
  };

  const selectedStem = currentTrack.stems.find((s) => s.id === selectedStemId) || currentTrack.stems[0];

  return (
    <div className="flex-1 flex flex-col bg-[#080b11] overflow-y-auto">
      {/* Top Banner & AI Mixing Assistant CTA */}
      <div className="px-4 sm:px-6 py-4 border-b border-slate-800/80 bg-gradient-to-r from-slate-900/90 via-[#0d131d] to-[#120e1e] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h2 className="text-base sm:text-lg font-extrabold text-white tracking-tight font-['Plus_Jakarta_Sans']">
              {t('mixing_title')}
            </h2>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
            {t('mixing_subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={handleResetAllFx}
            className="pad-3d flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700/80 min-h-[40px] touch-manipulation"
            title={t('reset_all_fx')}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('reset_all_fx')}</span>
          </button>
        </div>
      </div>

      {/* Main Mixing Console Area */}
      <div className="flex-1 p-3 sm:p-5 space-y-5">
        {/* Horizontal Channel Strip Rack (All 8 Stems) */}
        <div className="bg-[#0b0f17] border border-slate-800/80 rounded-2xl p-4 shadow-xl">
          <div className="flex items-center justify-between mb-4 px-1">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyan-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                {t('channel_strips_title')}
              </h3>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              {currentTrack.stems.length} {t('channels')}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {currentTrack.stems.map((stem) => {
              const Icon = STEM_ICONS[stem.type] || SlidersHorizontal;

              return (
                <div
                  key={stem.id}
                  onClick={() => setSelectedStemId(stem.id)}
                  className="cursor-pointer rounded-xl p-3 flex flex-col items-center border border-slate-800/80 bg-slate-950/75 hover:border-slate-700/90 touch-manipulation select-none"
                >
                  {/* Stem Icon & Name */}
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center mb-1.5 shadow-xs"
                    style={{ backgroundColor: `${stem.color}25`, color: stem.color }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>

                  <span className="text-xs font-bold text-white truncate max-w-full text-center">
                    {t(stem.type)}
                  </span>

                  {/* Volume Level Indicator */}
                  <div className="my-1 text-[11px] font-mono font-bold text-slate-400">
                    {Math.round(stem.volume * 100)}%
                  </div>

                  {/* Touch-Friendly Vertical Volume Fader */}
                  <TouchFader
                    value={stem.volume}
                    min={0}
                    max={1.5}
                    step={0.01}
                    height={90}
                    accentColor={stem.color}
                    onChange={(val) => handleUpdateStemFx(stem.id, { volume: val })}
                  />

                  {/* Pan Slider with Touch padding */}
                  <div className="w-full mt-2">
                    <div className="flex justify-between text-[9px] font-mono text-slate-400 mb-0.5">
                      <span>L</span>
                      <span>{stem.pan === 0 ? 'C' : `${Math.round(stem.pan * 100)}`}</span>
                      <span>R</span>
                    </div>
                    <input
                      type="range"
                      min="-1.0"
                      max="1.0"
                      step="0.05"
                      value={stem.pan}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        handleUpdateStemFx(stem.id, { pan: val });
                      }}
                      className="w-full h-2 accent-indigo-400 bg-slate-800 rounded-lg appearance-none cursor-pointer py-1"
                    />
                  </div>

                  {/* Solo & Mute Buttons */}
                  <div className="grid grid-cols-2 gap-1.5 w-full mt-2.5">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleUpdateStemFx(stem.id, { soloed: !stem.soloed });
                      }}
                      className={`pad-3d py-1.5 text-[10px] font-extrabold rounded-lg min-h-[34px] touch-manipulation ${
                        stem.soloed
                          ? 'btn-active-orange'
                          : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      S
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleUpdateStemFx(stem.id, { muted: !stem.muted });
                      }}
                      className={`pad-3d py-1.5 text-[10px] font-extrabold rounded-lg min-h-[34px] touch-manipulation ${
                        stem.muted
                          ? 'btn-active-orange'
                          : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      M
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Channel Deep FX Strip */}
        {selectedStem && (
          <div className="bg-[#0b0f17] border border-cyan-500/30 rounded-2xl p-4 sm:p-5 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-cyan-500 via-indigo-500 to-violet-500" />

            {/* Header of selected channel */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-800/80">
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shadow-lg"
                  style={{ backgroundColor: `${selectedStem.color}33`, color: selectedStem.color }}
                >
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
                    {t(selectedStem.type)}
                    <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                      {t('channel_num')} #{currentTrack.stems.findIndex((s) => s.id === selectedStem.id) + 1}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    {t('channel_subdesc')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    handleUpdateStemFx(selectedStem.id, {
                      eqLow: 0,
                      eqMid: 0,
                      eqHigh: 0,
                      compression: 0,
                      drive: 0,
                      reverbSend: 0.1,
                      delaySend: 0,
                    });
                  }}
                  className="pad-3d px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-400 hover:text-white touch-manipulation min-h-[38px]"
                >
                  {t('reset_channel')}
                </button>
              </div>
            </div>

            {/* Parameter Sliders Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* 3-Band Parametric Equalizer */}
              <div className="bg-slate-950/80 border border-slate-800/80 rounded-xl p-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-400 mb-3 flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4" />
                  {t('eq_3band_title')}
                </h4>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-300 mb-1">
                      <span>{t('eq_low')}</span>
                      <span className="font-mono text-cyan-400">
                        {((selectedStem.eqLow || 0) > 0 ? '+' : '') + (selectedStem.eqLow || 0).toFixed(1)} dB
                      </span>
                    </div>
                    <input
                      type="range"
                      min="-12"
                      max="12"
                      step="0.5"
                      value={selectedStem.eqLow || 0}
                      onChange={(e) =>
                        handleUpdateStemFx(selectedStem.id, { eqLow: parseFloat(e.target.value) })
                      }
                      className="w-full h-2 accent-cyan-400 bg-slate-800 rounded-lg appearance-none cursor-pointer py-1"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-300 mb-1">
                      <span>{t('eq_mid')}</span>
                      <span className="font-mono text-cyan-400">
                        {((selectedStem.eqMid || 0) > 0 ? '+' : '') + (selectedStem.eqMid || 0).toFixed(1)} dB
                      </span>
                    </div>
                    <input
                      type="range"
                      min="-12"
                      max="12"
                      step="0.5"
                      value={selectedStem.eqMid || 0}
                      onChange={(e) =>
                        handleUpdateStemFx(selectedStem.id, { eqMid: parseFloat(e.target.value) })
                      }
                      className="w-full h-2 accent-cyan-400 bg-slate-800 rounded-lg appearance-none cursor-pointer py-1"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-300 mb-1">
                      <span>{t('eq_high')}</span>
                      <span className="font-mono text-cyan-400">
                        {((selectedStem.eqHigh || 0) > 0 ? '+' : '') + (selectedStem.eqHigh || 0).toFixed(1)} dB
                      </span>
                    </div>
                    <input
                      type="range"
                      min="-12"
                      max="12"
                      step="0.5"
                      value={selectedStem.eqHigh || 0}
                      onChange={(e) =>
                        handleUpdateStemFx(selectedStem.id, { eqHigh: parseFloat(e.target.value) })
                      }
                      className="w-full h-2 accent-cyan-400 bg-slate-800 rounded-lg appearance-none cursor-pointer py-1"
                    />
                  </div>
                </div>
              </div>

              {/* Dynamic Processor & Analog Saturation */}
              <div className="bg-slate-950/80 border border-slate-800/80 rounded-xl p-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-3 flex items-center gap-2">
                  <Flame className="w-4 h-4" />
                  {t('dynamics_drive_title')}
                </h4>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-300 mb-1">
                      <span>{t('channel_comp')}</span>
                      <span className="font-mono text-amber-400">
                        {Math.round((selectedStem.compression || 0) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={selectedStem.compression || 0}
                      onChange={(e) =>
                        handleUpdateStemFx(selectedStem.id, {
                          compression: parseFloat(e.target.value),
                        })
                      }
                      className="w-full h-2 accent-amber-400 bg-slate-800 rounded-lg appearance-none cursor-pointer py-1"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      {t('comp_desc')}
                    </p>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-300 mb-1">
                      <span>{t('analog_drive')}</span>
                      <span className="font-mono text-amber-400">
                        {Math.round((selectedStem.drive || 0) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={selectedStem.drive || 0}
                      onChange={(e) =>
                        handleUpdateStemFx(selectedStem.id, {
                          drive: parseFloat(e.target.value),
                        })
                      }
                      className="w-full h-2 accent-orange-500 bg-slate-800 rounded-lg appearance-none cursor-pointer py-1"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      {t('drive_desc')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Space & Ambience Send Buses */}
              <div className="bg-slate-950/80 border border-slate-800/80 rounded-xl p-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-violet-400 mb-3 flex items-center gap-2">
                  <Waves className="w-4 h-4" />
                  {t('space_sends_title')}
                </h4>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-300 mb-1">
                      <span>{t('reverb_send')}</span>
                      <span className="font-mono text-violet-400">
                        {Math.round((selectedStem.reverbSend || 0) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={selectedStem.reverbSend || 0}
                      onChange={(e) =>
                        handleUpdateStemFx(selectedStem.id, {
                          reverbSend: parseFloat(e.target.value),
                        })
                      }
                      className="w-full h-2 accent-violet-400 bg-slate-800 rounded-lg appearance-none cursor-pointer py-1"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      {t('reverb_desc')}
                    </p>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-300 mb-1">
                      <span>{t('delay_send')}</span>
                      <span className="font-mono text-violet-400">
                        {Math.round((selectedStem.delaySend || 0) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={selectedStem.delaySend || 0}
                      onChange={(e) =>
                        handleUpdateStemFx(selectedStem.id, {
                          delaySend: parseFloat(e.target.value),
                        })
                      }
                      className="w-full h-2 accent-fuchsia-400 bg-slate-800 rounded-lg appearance-none cursor-pointer py-1"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      {t('delay_desc')}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Studio Audio FX Presets Rack (10 Presets: Concert Hall, Cathedral, Plate, etc.) */}
        <div className="bg-[#0b0f17] border border-slate-800/80 rounded-2xl p-4 shadow-xl">
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2">
              <Waves className="w-4 h-4 text-fuchsia-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                {language === 'ru' ? 'Студийные пресеты пространства и дилея' : 'Студійні пресети простору та ділею (Audio FX)'}
              </h3>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-fuchsia-500/10 text-fuchsia-400 border border-fuchsia-500/30">
              10 Presets
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {AUDIO_FX_PRESETS.map((preset) => {
              const isSelected = activeFxPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  onClick={() => handleSelectFxPreset(preset.id)}
                  className={`tile-3d p-3 rounded-xl border text-left flex flex-col gap-1.5 ${
                    isSelected
                      ? 'btn-active-orange'
                      : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 w-full">
                    <span className="text-xs font-bold truncate">{preset.name}</span>
                    <span
                      className={`text-[9px] uppercase font-mono px-1.5 py-0.5 rounded shrink-0 ${
                        isSelected ? 'bg-black/25 text-white' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {preset.category}
                    </span>
                  </div>
                  <p
                    className={`text-[10px] line-clamp-2 leading-relaxed ${
                      isSelected ? 'text-orange-100' : 'text-slate-400'
                    }`}
                  >
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
