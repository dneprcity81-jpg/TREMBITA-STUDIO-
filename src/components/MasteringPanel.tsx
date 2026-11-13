import React from 'react';
import {
  MasteringSettings,
  MasteringPresetType,
  Language,
} from '../types/studio';
import {
  Wand2,
  SlidersHorizontal,
  Volume2,
  Sparkles,
  Disc,
  Flame,
  Radio,
  Mic,
  Maximize2,
  Power,
  Music2,
  Layers,
  Activity,
  Zap,
} from 'lucide-react';
import { getTranslation } from '../i18n/translations';
import { TouchFader } from './TouchFader';

interface MasteringPanelProps {
  settings: MasteringSettings;
  language: Language;
  onUpdateSettings: (settings: MasteringSettings) => void;
  onApplyPreset: (preset: MasteringPresetType) => void;
}

export const MasteringPanel: React.FC<MasteringPanelProps> = ({
  settings,
  language,
  onUpdateSettings,
  onApplyPreset,
}) => {
  const t = (key: string) => getTranslation(language, key);

  const toggleBypass = () => {
    onUpdateSettings({
      ...settings,
      isBypassed: !settings.isBypassed,
    });
  };

  const handleEqChange = (band: keyof MasteringSettings, val: number) => {
    onUpdateSettings({
      ...settings,
      preset: 'custom',
      [band]: val,
    });
  };

  const handleParamChange = (key: keyof MasteringSettings, val: number) => {
    onUpdateSettings({
      ...settings,
      preset: 'custom',
      [key]: val,
    });
  };

  const presetList: {
    id: MasteringPresetType;
    titleKey: string;
    descKey: string;
    icon: React.FC<{ className?: string; style?: React.CSSProperties }>;
    color: string;
  }[] = [
    {
      id: 'streaming',
      titleKey: 'preset_streaming',
      descKey: 'preset_streaming_desc',
      icon: Radio,
      color: '#38bdf8',
    },
    {
      id: 'apple_digital',
      titleKey: 'preset_apple_digital',
      descKey: 'preset_apple_digital_desc',
      icon: Sparkles,
      color: '#a855f7',
    },
    {
      id: 'warm_tape',
      titleKey: 'preset_warm_tape',
      descKey: 'preset_warm_tape_desc',
      icon: Disc,
      color: '#f59e0b',
    },
    {
      id: 'club_edm',
      titleKey: 'preset_club_edm',
      descKey: 'preset_club_edm_desc',
      icon: Flame,
      color: '#f43f5e',
    },
    {
      id: 'hiphop_808',
      titleKey: 'preset_hiphop_808',
      descKey: 'preset_hiphop_808_desc',
      icon: Zap,
      color: '#ec4899',
    },
    {
      id: 'modern_pop',
      titleKey: 'preset_modern_pop',
      descKey: 'preset_modern_pop_desc',
      icon: Activity,
      color: '#06b6d4',
    },
    {
      id: 'hard_rock',
      titleKey: 'preset_hard_rock',
      descKey: 'preset_hard_rock_desc',
      icon: Flame,
      color: '#ef4444',
    },
    {
      id: 'acoustic_clarity',
      titleKey: 'preset_acoustic_clarity',
      descKey: 'preset_acoustic_clarity_desc',
      icon: Wand2,
      color: '#10b981',
    },
    {
      id: 'cinematic',
      titleKey: 'preset_cinematic',
      descKey: 'preset_cinematic_desc',
      icon: Layers,
      color: '#8b5cf6',
    },
    {
      id: 'vocal_air',
      titleKey: 'preset_vocal_air',
      descKey: 'preset_vocal_air_desc',
      icon: Mic,
      color: '#3b82f6',
    },
    {
      id: 'vinyl_master',
      titleKey: 'preset_vinyl_master',
      descKey: 'preset_vinyl_master_desc',
      icon: Disc,
      color: '#eab308',
    },
    {
      id: 'radio_broadcast',
      titleKey: 'preset_radio_broadcast',
      descKey: 'preset_radio_broadcast_desc',
      icon: Radio,
      color: '#06b6d4',
    },
    {
      id: 'heavy_bass_trap',
      titleKey: 'preset_heavy_bass_trap',
      descKey: 'preset_heavy_bass_trap_desc',
      icon: Zap,
      color: '#f43f5e',
    },
    {
      id: 'lofi_chill',
      titleKey: 'preset_lofi_chill',
      descKey: 'preset_lofi_chill_desc',
      icon: Wand2,
      color: '#a78bfa',
    },
    {
      id: 'dolby_atmos_spread',
      titleKey: 'preset_dolby_atmos_spread',
      descKey: 'preset_dolby_atmos_spread_desc',
      icon: Sparkles,
      color: '#38bdf8',
    },
    {
      id: 'edm_festival',
      titleKey: 'preset_edm_festival',
      descKey: 'preset_edm_festival_desc',
      icon: Flame,
      color: '#ec4899',
    },
  ];

  const eqBands: {
    key: 'eq32' | 'eq64' | 'eq125' | 'eq500' | 'eq1k' | 'eq2k' | 'eq6k' | 'eq12k';
    label: string;
    sublabel: string;
    hexColor: string;
  }[] = [
    { key: 'eq32', label: '32 Hz', sublabel: 'Sub', hexColor: '#a855f7' },
    { key: 'eq64', label: '64 Hz', sublabel: 'Bass', hexColor: '#6366f1' },
    { key: 'eq125', label: '125 Hz', sublabel: 'Punch', hexColor: '#3b82f6' },
    { key: 'eq500', label: '500 Hz', sublabel: 'Warmth', hexColor: '#06b6d4' },
    { key: 'eq1k', label: '1 kHz', sublabel: 'Body', hexColor: '#14b8a6' },
    { key: 'eq2k', label: '2 kHz', sublabel: 'Pres', hexColor: '#10b981' },
    { key: 'eq6k', label: '6 kHz', sublabel: 'Crisp', hexColor: '#f59e0b' },
    { key: 'eq12k', label: '12 kHz', sublabel: 'Air', hexColor: '#f43f5e' },
  ];

  return (
    <div className="w-full bg-[#080c16] border-b border-slate-800/80 p-4 sm:p-6 flex flex-col gap-6">
      {/* Top Banner & A/B Bypass Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex flex-col">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-pink-500 via-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-purple-500/25">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white tracking-tight font-['Plus_Jakarta_Sans']">
                {t('mastering_title')}
              </h2>
              <p className="text-xs text-slate-400">
                {t('mastering_subtitle')}
              </p>
            </div>
          </div>
        </div>

        {/* A/B Compare Button */}
        <div className="flex items-center gap-3">
          <button
            onClick={toggleBypass}
            className={`pad-3d flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold border shadow-md min-h-[44px] touch-manipulation ${
              !settings.isBypassed
                ? 'btn-active-orange'
                : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
            }`}
          >
            <Power
              className={`w-4 h-4 ${
                !settings.isBypassed ? 'text-white' : 'text-slate-500'
              }`}
            />
            <span>
              {settings.isBypassed ? t('bypassed') : t('mastered')}
            </span>
          </button>
        </div>
      </div>

      {/* Preset Cards Selection */}
      <div className="flex flex-col gap-2.5">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
          {t('mastering_presets_title')}
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
          {presetList.map((preset) => {
            const isSelected = settings.preset === preset.id && !settings.isBypassed;
            const Icon = preset.icon;

            return (
              <button
                key={preset.id}
                onClick={() => onApplyPreset(preset.id)}
                className={`tile-3d flex flex-col items-start p-3 rounded-xl border text-left min-h-[76px] touch-manipulation ${
                  isSelected
                    ? 'btn-active-orange'
                    : 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700 hover:bg-slate-900/40 text-slate-400'
                }`}
              >
                <div className="flex items-center gap-2 mb-1 w-full">
                  <div
                    className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                    style={
                      isSelected
                        ? { backgroundColor: 'rgba(255,255,255,0.2)', color: '#ffffff' }
                        : { backgroundColor: `${preset.color}20`, color: preset.color }
                    }
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <span
                    className={`text-xs font-bold truncate ${
                      isSelected ? 'text-white' : 'text-slate-300'
                    }`}
                  >
                    {t(preset.titleKey)}
                  </span>
                </div>
                <p className={`text-[10px] line-clamp-1 ${isSelected ? 'text-orange-100' : 'text-slate-500'}`}>
                  {t(preset.descKey)}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 8-Band Parametric Equalizer Rack with Touch Faders */}
      <div className="bg-[#0b0f17] border border-slate-800/80 rounded-2xl p-4 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-pink-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {t('eq_8band_title')}
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            32 Гц - 12 кГц (±12 dB)
          </span>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
          {eqBands.map((band) => {
            const val = (settings[band.key] as number) || 0;
            return (
              <div
                key={band.key}
                className="flex flex-col items-center bg-slate-950/70 border border-slate-800/80 rounded-xl p-2.5"
              >
                <span className="text-xs font-bold text-white mb-0.5">{band.label}</span>
                <span className="text-[10px] font-mono text-slate-400 mb-1">{band.sublabel}</span>

                <TouchFader
                  value={val}
                  min={-12}
                  max={12}
                  step={0.5}
                  height={96}
                  accentColor={band.hexColor}
                  onChange={(v) => handleEqChange(band.key, v)}
                />

                <span className="text-[11px] font-mono font-bold text-pink-400 mt-1">
                  {(val > 0 ? '+' : '') + val.toFixed(1)} dB
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Dynamics, Limiter & Space Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Dynamic Compressor */}
        <div className="bg-[#0b0f17] border border-slate-800/80 rounded-2xl p-4 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400 mb-3 flex items-center gap-2">
              <Activity className="w-4 h-4" />
              {t('dynamics_section')}
            </h3>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-300 mb-1">
                  <span>{t('threshold')}</span>
                  <span className="font-mono text-cyan-400">{settings.compressorThreshold} dB</span>
                </div>
                <input
                  type="range"
                  min="-40"
                  max="0"
                  step="1"
                  value={settings.compressorThreshold}
                  onChange={(e) =>
                    handleParamChange('compressorThreshold', parseFloat(e.target.value))
                  }
                  className="w-full h-2 accent-cyan-400 bg-slate-800 rounded-lg appearance-none cursor-pointer py-1"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-300 mb-1">
                  <span>{t('ratio')}</span>
                  <span className="font-mono text-cyan-400">{settings.compressorRatio}:1</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="12"
                  step="0.2"
                  value={settings.compressorRatio}
                  onChange={(e) =>
                    handleParamChange('compressorRatio', parseFloat(e.target.value))
                  }
                  className="w-full h-2 accent-cyan-400 bg-slate-800 rounded-lg appearance-none cursor-pointer py-1"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Makeup Gain & Limiter Ceiling */}
        <div className="bg-[#0b0f17] border border-slate-800/80 rounded-2xl p-4 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-3 flex items-center gap-2">
              <Zap className="w-4 h-4" />
              {t('gain_limiter_title')}
            </h3>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-300 mb-1">
                  <span>{t('makeup_gain')}</span>
                  <span className="font-mono text-amber-400">+{settings.compressorGain} dB</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="10"
                  step="0.5"
                  value={settings.compressorGain}
                  onChange={(e) =>
                    handleParamChange('compressorGain', parseFloat(e.target.value))
                  }
                  className="w-full h-2 accent-amber-400 bg-slate-800 rounded-lg appearance-none cursor-pointer py-1"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-300 mb-1">
                  <span>{t('limiter_ceiling')}</span>
                  <span className="font-mono text-amber-400">{settings.limiterCeiling} dB</span>
                </div>
                <input
                  type="range"
                  min="-2.0"
                  max="0.0"
                  step="0.1"
                  value={settings.limiterCeiling}
                  onChange={(e) =>
                    handleParamChange('limiterCeiling', parseFloat(e.target.value))
                  }
                  className="w-full h-2 accent-amber-400 bg-slate-800 rounded-lg appearance-none cursor-pointer py-1"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Space & Stereo Width */}
        <div className="bg-[#0b0f17] border border-slate-800/80 rounded-2xl p-4 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-violet-400 mb-3 flex items-center gap-2">
              <Maximize2 className="w-4 h-4" />
              {t('space_section')}
            </h3>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-300 mb-1">
                  <span>{t('reverb_space')}</span>
                  <span className="font-mono text-violet-400">
                    {Math.round(settings.reverbMix * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.5"
                  step="0.02"
                  value={settings.reverbMix}
                  onChange={(e) => handleParamChange('reverbMix', parseFloat(e.target.value))}
                  className="w-full h-2 accent-violet-400 bg-slate-800 rounded-lg appearance-none cursor-pointer py-1"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-300 mb-1">
                  <span>{t('stereo_width')}</span>
                  <span className="font-mono text-violet-400">
                    {settings.stereoWidth.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.05"
                  value={settings.stereoWidth}
                  onChange={(e) =>
                    handleParamChange('stereoWidth', parseFloat(e.target.value))
                  }
                  className="w-full h-2 accent-violet-400 bg-slate-800 rounded-lg appearance-none cursor-pointer py-1"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
