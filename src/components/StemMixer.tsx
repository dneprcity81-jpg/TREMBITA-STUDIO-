import React, { useEffect, useState } from 'react';
import { StemChannel, StemType, Language } from '../types/studio';
import { Mic, Disc, Radio, Guitar, Piano, Sliders, Volume2, VolumeX, Eye } from 'lucide-react';
import { audioEngine } from '../audio/AudioEngine';
import { getTranslation } from '../i18n/translations';
import { TouchFader } from './TouchFader';

interface StemMixerProps {
  stems: StemChannel[];
  isPlaying: boolean;
  language: Language;
  onUpdateStem: (stemId: string, volume: number, pan: number, muted: boolean, soloed: boolean) => void;
  onResetMixer: () => void;
}

const STEM_ICONS: Partial<Record<StemType, React.FC<{ className?: string; style?: React.CSSProperties }>>> = {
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

export const StemMixer: React.FC<StemMixerProps> = ({
  stems,
  isPlaying,
  language,
  onUpdateStem,
  onResetMixer,
}) => {
  const t = (key: Parameters<typeof getTranslation>[1]) => getTranslation(language, key);
  // Peak levels for live VU meters
  const [meterLevels, setMeterLevels] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!isPlaying) {
      setMeterLevels({});
      return;
    }

    let animId: number;
    let lastTime = 0;

    const updateMeters = (timestamp: number) => {
      // Throttle live VU meter state updates to ~20fps (every 50ms) to prevent mobile browser memory and render saturation
      if (timestamp - lastTime >= 50) {
        lastTime = timestamp;
        const levels: Record<string, number> = {};
        stems.forEach((stem) => {
          levels[stem.id] = audioEngine.getChannelLevels(stem.id);
        });
        setMeterLevels(levels);
      }
      animId = requestAnimationFrame(updateMeters);
    };

    animId = requestAnimationFrame(updateMeters);
    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [isPlaying, stems]);

  const handleVolumeChange = (stem: StemChannel, val: number) => {
    onUpdateStem(stem.id, val, stem.pan, stem.muted, stem.soloed);
  };

  const handlePanChange = (stem: StemChannel, val: number) => {
    onUpdateStem(stem.id, stem.volume, val, stem.muted, stem.soloed);
  };

  const handleToggleMute = (stem: StemChannel) => {
    onUpdateStem(stem.id, stem.volume, stem.pan, !stem.muted, stem.soloed);
  };

  const handleToggleSolo = (stem: StemChannel) => {
    onUpdateStem(stem.id, stem.volume, stem.pan, stem.muted, !stem.soloed);
  };

  const handleIsolate = (stem: StemChannel) => {
    // Solo only this stem and unmute
    stems.forEach((s) => {
      onUpdateStem(s.id, s.volume, s.pan, false, s.id === stem.id);
    });
  };

  const anySoloed = stems.some((s) => s.soloed);

  return (
    <div className="w-full bg-[#080c16] p-4 flex flex-col gap-4">
      {/* Top Header of Mixer */}
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-cyan-400" />
          <h2 className="text-sm font-bold text-white uppercase tracking-wider">
            {t('multi_track_mixer')}
          </h2>
          <span className="text-xs text-slate-500 font-mono">({stems.length} {t('channels')})</span>
        </div>

        <button
          onClick={onResetMixer}
          className="pad-3d text-xs text-slate-400 hover:text-white px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700"
          title={t('reset_mixer')}
        >
          {t('reset_mixer')}
        </button>
      </div>

      {/* Grid of Stem Channel Strips */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {stems.map((stem) => {
          const Icon = STEM_ICONS[stem.type] || Sliders;
          const isEffectiveMuted = anySoloed ? !stem.soloed || stem.muted : stem.muted;
          const level = meterLevels[stem.id] || 0;
          const dB = stem.volume === 0 ? '-inf' : `${((stem.volume - 1) * 6).toFixed(1)} dB`;

          return (
            <div
              key={stem.id}
              className={`flex flex-col bg-[#0e1322] border rounded-xl p-3 relative overflow-hidden group shadow-md ${
                stem.muted
                  ? 'border-slate-800/50 opacity-60'
                  : 'border-slate-800/80'
              }`}
            >
              {/* Channel Accent Top Line */}
              <div
                className="absolute top-0 left-0 right-0 h-1"
                style={{ backgroundColor: stem.color }}
              />

              {/* Channel Header */}
              <div className="flex items-center justify-between gap-1 mb-2">
                <div className="flex items-center gap-1.5 truncate">
                  <div
                    className="w-5 h-5 rounded-md flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${stem.color}25` }}
                  >
                    <Icon className="w-3 h-3" style={{ color: stem.color }} />
                  </div>
                  <span className="text-xs font-semibold text-slate-200 truncate">
                    {t(stem.type) || stem.name}
                  </span>
                </div>

                {/* Quick Isolate Button */}
                <button
                  onClick={() => handleIsolate(stem)}
                  className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-slate-400 hover:text-cyan-400"
                  title="Isolate this stem"
                >
                  <Eye className="w-3 h-3" />
                </button>
              </div>

              {/* Mute and Solo Buttons */}
              <div className="grid grid-cols-2 gap-1.5 mb-3">
                <button
                  onClick={() => handleToggleMute(stem)}
                  className={`pad-3d py-1 text-[11px] font-bold rounded font-mono min-h-[30px] ${
                    stem.muted
                      ? 'btn-active-orange'
                      : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                  title="Mute Channel"
                >
                  M
                </button>
                <button
                  onClick={() => handleToggleSolo(stem)}
                  className={`pad-3d py-1 text-[11px] font-bold rounded font-mono min-h-[30px] ${
                    stem.soloed
                      ? 'btn-active-orange'
                      : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                  title="Solo Channel"
                >
                  S
                </button>
              </div>

              {/* Panning Potentiometer Slider */}
              <div className="flex flex-col gap-1 mb-3">
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span>Pan</span>
                  <span>
                    {stem.pan === 0
                      ? 'C'
                      : stem.pan < 0
                      ? `${Math.abs(Math.round(stem.pan * 100))}L`
                      : `${Math.round(stem.pan * 100)}R`}
                  </span>
                </div>
                <input
                  type="range"
                  min="-1"
                  max="1"
                  step="0.05"
                  value={stem.pan}
                  onChange={(e) => handlePanChange(stem, parseFloat(e.target.value))}
                  onDoubleClick={() => handlePanChange(stem, 0)} // double click to center
                  className="w-full h-1 bg-slate-800 rounded cursor-pointer"
                  title="Stereo Pan (Double click to center)"
                />
              </div>

              {/* Fader & VU Meter Layout */}
              <div className="flex items-center gap-3 my-2 h-44">
                {/* Volume Fader (Vertical) */}
                <div className="flex-1 h-full flex flex-col items-center justify-between py-1">
                  <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                    {dB}
                  </span>
                  <div className="relative h-32 flex items-center justify-center">
                    <TouchFader
                      value={stem.volume}
                      min={0}
                      max={1.5}
                      step={0.01}
                      height={115}
                      accentColor={stem.color}
                      onChange={(v) => handleVolumeChange(stem, v)}
                    />
                  </div>
                  <span className="text-[9px] font-mono text-slate-500">
                    {Math.round(stem.volume * 100)}%
                  </span>
                </div>

                {/* Live LED VU Peak Meter */}
                <div className="w-2.5 h-32 bg-slate-950 rounded-sm border border-slate-800/80 p-0.5 flex flex-col-reverse gap-0.5 overflow-hidden">
                  {Array.from({ length: 16 }).map((_, i) => {
                    const threshold = i / 16;
                    const isLit = !isEffectiveMuted && level > threshold;
                    let color = 'bg-emerald-500';
                    if (i >= 11) color = 'bg-amber-400';
                    if (i >= 14) color = 'bg-rose-500';

                    return (
                      <div
                        key={i}
                        className={`w-full h-1 rounded-[1px] transition-opacity duration-75 ${
                          isLit ? `${color} opacity-100 shadow-[0_0_4px_currentColor]` : 'bg-slate-800/40 opacity-20'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Status Footer */}
              <div className="mt-auto pt-2 border-t border-slate-800/60 flex items-center justify-between text-[10px] text-slate-500 font-mono">
                <span>{stem.type}</span>
                {stem.soloed ? (
                  <span className="text-amber-400 font-bold">{t('solo')}</span>
                ) : stem.muted ? (
                  <span className="text-rose-400">{t('muted')}</span>
                ) : (
                  <span className="text-emerald-400">{t('active')}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
