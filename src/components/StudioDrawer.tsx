import { requestStudioAgent } from '../assistant/client';
import React, { useState } from 'react';
import {
  StudioDrawerTab,
  Language,
  TrackItem,
  AmpModelType,
  VoiceModelType,
  SampleItem,
} from '../types/studio';
import { audioEngine } from '../audio/AudioEngine';
import { createSamplePeaks } from '../data/demoTracks';
import {
  Sparkles,
  Music,
  Send,
  Loader2,
  X,
  Play,
  Pause,
  Plus,
  Sliders,
  Zap,
  Wand2,
  Mic,
  Guitar,
  Disc,
  Waves,
  CheckCircle2,
} from 'lucide-react';

interface StudioDrawerProps {
  isOpen: boolean;
  activeTab: StudioDrawerTab;
  onClose: () => void;
  language: Language;
  currentTrack: TrackItem;
  onUpdateBpm: (bpm: number) => void;
  onAddChord: (chord: string, bar: number) => void;
  onAddSampleClip: (sample: SampleItem) => void;
  onApplyAmpModel: (amp: AmpModelType) => void;
  onClearAmpModel?: () => void;
  onApplyVoiceModel?: (voice: VoiceModelType) => void;
  onClearVoiceModel?: () => void;
  onApplyAgentActions?: (actions: any[]) => void;
  onTrackUpdated?: (updatedTrack: TrackItem) => void;
}

export const DEMO_SAMPLES: SampleItem[] = [
  {
    id: 's-drum-1',
    name: 'Funk Groovy Breakbeat 120',
    category: 'drums',
    bpm: 120,
    duration: 8,
    color: '#f59e0b',
    waveformPeaks: createSamplePeaks('drums', 64),
    isHiFi: true,
  },
  {
    id: 's-drum-2',
    name: 'Punchy Studio Pop Kit',
    category: 'drums',
    bpm: 124,
    duration: 8,
    color: '#f97316',
    waveformPeaks: createSamplePeaks('drums', 64),
    isHiFi: true,
  },
  {
    id: 's-bass-1',
    name: 'Deep 808 Sub Glissando',
    category: 'bass',
    bpm: 120,
    duration: 8,
    color: '#06b6d4',
    waveformPeaks: createSamplePeaks('bass', 64),
    isHiFi: true,
  },
  {
    id: 's-bass-2',
    name: 'Moog Analog Bassline',
    category: 'bass',
    bpm: 118,
    duration: 8,
    color: '#0891b2',
    waveformPeaks: createSamplePeaks('bass', 64),
    isHiFi: true,
  },
  {
    id: 's-guitar-1',
    name: 'Crisp Neo-Soul Strum',
    category: 'guitar',
    bpm: 120,
    duration: 8,
    color: '#10b981',
    waveformPeaks: createSamplePeaks('guitar', 64),
    isHiFi: true,
  },
  {
    id: 's-guitar-2',
    name: 'Arena Rock Power Riff',
    category: 'guitar',
    bpm: 128,
    duration: 8,
    color: '#ef4444',
    waveformPeaks: createSamplePeaks('guitar', 64),
    isHiFi: true,
  },
  {
    id: 's-keys-1',
    name: 'Warm Lo-Fi Rhodes Chords',
    category: 'keys',
    bpm: 120,
    duration: 8,
    color: '#38bdf8',
    waveformPeaks: createSamplePeaks('keys', 64),
    isHiFi: true,
  },
  {
    id: 's-vocal-1',
    name: 'Harmonic Vocal Hook Riser',
    category: 'vocal',
    bpm: 120,
    duration: 4,
    color: '#c084fc',
    waveformPeaks: createSamplePeaks('vocal', 64),
    isHiFi: true,
  },
  {
    id: 's-synth-1',
    name: 'Dreamy Atmos Synth Pad',
    category: 'synth',
    bpm: 120,
    duration: 8,
    color: '#ec4899',
    waveformPeaks: createSamplePeaks('synth', 64),
    isHiFi: true,
  },
  {
    id: 's-strings-1',
    name: 'Orchestral Cinema Strings',
    category: 'strings',
    bpm: 110,
    duration: 8,
    color: '#14b8a6',
    waveformPeaks: createSamplePeaks('strings', 64),
    isHiFi: true,
  },
];

const VOICE_MODELS: {
  id: VoiceModelType;
  name: string;
  type: string;
  img: string;
  style: string;
}[] = [
  { id: 'zuri', name: 'Зурі (Zuri)', type: 'Соул Меццо', img: '🎵', style: 'Теплий оксамитовий вокал' },
  { id: 'emi', name: 'Емі (Emi)', type: 'Modern Pop', img: '🎙️', style: 'Яскравий дзвінкий поп' },
  { id: 'marcus', name: 'Маркус (Marcus)', type: 'Deep Baritone', img: '🎧', style: 'Глибокий грудний тембр' },
  { id: 'elena', name: 'Олена (Elena)', type: 'Opera Soprano', img: '✨', style: 'Високе академічне сопрано' },
  { id: 'drake_ai', name: 'Drake Flow AI', type: 'Autotune Trap', img: '🔥', style: 'Мелодійний треп автотюн' },
  { id: 'billie_ai', name: 'Billie Whisper', type: 'Intimate Air', img: '🌙', style: 'Близький шепіт та повітря' },
  { id: 'daft_vocoder', name: 'Daft Vocoder', type: 'Electro Robot', img: '🤖', style: 'Роботизований токбокс' },
  { id: 'freddie_ai', name: 'Freddie Rock', type: 'Stadium Tenor', img: '👑', style: 'Потужне рок-вібрато' },
  { id: 'ariana_whistle', name: 'Ariana Whistle', type: 'High Whistle', img: '💫', style: 'Кристальні високі обертони' },
  { id: 'cash_baritone', name: 'Cash Country', type: 'Warm Deep Low', img: '🤠', style: 'Щільний акустичний баритон' },
  { id: 'jazz_crooner', name: 'Frank Crooner', type: 'Vintage Jazz', img: '🎷', style: 'Теплий ламповий джаз-вокал' },
  { id: 'cyber_choir', name: 'Cyber Choir FX', type: 'Stereo Chorus', img: '⚡', style: 'Широкий вокальний хор 3D' },
];

export const StudioDrawer: React.FC<StudioDrawerProps> = ({
  isOpen,
  activeTab,
  onClose,
  language,
  currentTrack,
  onUpdateBpm,
  onAddChord,
  onAddSampleClip,
  onApplyAmpModel,
  onClearAmpModel,
  onApplyVoiceModel,
  onClearVoiceModel,
  onApplyAgentActions,
  onTrackUpdated,
}) => {
  const chatEndRef = React.useRef<HTMLDivElement | null>(null);
  const [currentTab, setCurrentTab] = useState<StudioDrawerTab>(activeTab || 'agent');
  const [promptInput, setPromptInput] = useState<string>('');
  const [chatHistory, setChatHistory] = useState<
    { sender: 'user' | 'agent'; text: string; time: string; actionText?: string }[]
  >([
    {
      sender: 'agent',
      text:
        language === 'ru'
          ? 'Привет, я агент TREMBITA. Напиши любой запрос или выбери пресет слева — плитка станет оранжевой. Нажми повторно, чтобы отменить!'
          : language === 'pl'
          ? 'Cześć, jestem agentem TREMBITA. Kliknij preset po lewej — stanie się pomarańczowy. Kliknij ponownie, aby cofnąć!'
          : language === 'en'
          ? 'Hi, I am TREMBITA studio agent. Click any preset on the left (turns orange) and click again to revert!'
          : 'Привіт, я агент TREMBITA. Натисни пресет ліворуч (стане помаранчевим). Натисни повторно, щоб скасувати!',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [playingSampleId, setPlayingSampleId] = useState<string | null>(null);
  const [addedSampleIds, setAddedSampleIds] = useState<Record<string, boolean>>({});
  const [addedSampleToast, setAddedSampleToast] = useState<string | null>(null);
  const [appliedVoiceBanner, setAppliedVoiceBanner] = useState<string | null>(null);
  const [appliedPresetSnapshots, setAppliedPresetSnapshots] = useState<Record<string, TrackItem>>({});

  // Amp Modeling State (null = unapplied neutral amp)
  const [selectedAmp, setSelectedAmp] = useState<AmpModelType | null>(null);
  const [testingAmpId, setTestingAmpId] = useState<AmpModelType | null>(null);

  // Voice Conversion State (null = clean neutral vocals)
  const [selectedVoice, setSelectedVoice] = useState<VoiceModelType | null>(null);
  const [testingVoiceId, setTestingVoiceId] = useState<VoiceModelType | null>(null);
  const [isVoiceHiFi, setIsVoiceHiFi] = useState<boolean>(true);

  // Sample Generator State
  const [genCategory, setGenCategory] = useState<'drums' | 'bass' | 'guitar' | 'keys' | 'vocal' | 'synth'>('drums');
  const [genPrompt, setGenPrompt] = useState<string>('');
  const [isGenHiFi, setIsGenHiFi] = useState<boolean>(true);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  // Sync tab if prop changes
  React.useEffect(() => {
    if (activeTab && activeTab !== 'none') {
      setCurrentTab(activeTab);
    }
  }, [activeTab]);

  // Keep right-column chat pinned to newest preset command or AI reply
  React.useEffect(() => {
    if (isOpen && currentTab === 'agent') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, currentTab, chatHistory, isLoading]);

  if (!isOpen) return null;

  const executeAgentActions = (actions: any[]) => {
    if (onApplyAgentActions) {
      onApplyAgentActions(actions);
      return;
    }

    actions.forEach((act: any) => {
      if (act.type === 'bpm' && act.value) {
        onUpdateBpm(act.value);
      } else if (act.type === 'add_chord' && act.chord) {
        onAddChord(act.chord, act.bar || 1);
      } else if (act.type === 'amp_model' && act.model) {
        onApplyAmpModel(act.model as AmpModelType);
      } else if (act.type === 'audio_fx_preset' && act.preset) {
        audioEngine.applyAudioFxPreset(act.preset);
      } else if (act.type === 'mastering_preset' && act.preset) {
        audioEngine.applyMasteringPreset(act.preset);
      } else if (act.stemType) {
        const stem = currentTrack.stems.find((s) => s.type.includes(act.stemType));
        if (!stem) return;
        if (act.type === 'stem_volume') {
          audioEngine.updateStemParameters(stem.id, act.value, stem.pan, stem.muted, stem.soloed);
        } else if (act.type === 'stem_pan') {
          audioEngine.updateStemParameters(stem.id, stem.volume, act.value, stem.muted, stem.soloed);
        } else if (act.type === 'stem_reverb') {
          audioEngine.updateChannelFx(stem.id, { reverbSend: act.value });
        } else if (act.type === 'stem_delay') {
          audioEngine.updateChannelFx(stem.id, { delaySend: act.value });
        } else if (act.type === 'stem_comp') {
          audioEngine.updateChannelFx(stem.id, { compression: act.value });
        } else if (act.type === 'stem_drive') {
          audioEngine.updateChannelFx(stem.id, { drive: act.value });
        } else if (act.type === 'stem_eq') {
          if (act.band === 'low') audioEngine.updateChannelFx(stem.id, { eqLow: act.gain });
          if (act.band === 'mid') audioEngine.updateChannelFx(stem.id, { eqMid: act.gain });
          if (act.band === 'high') audioEngine.updateChannelFx(stem.id, { eqHigh: act.gain });
        }
      }
    });
  };

  // Send real-time query to /api/studio-agent with multi-turn context
  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || promptInput).trim();
    if (!text || isLoading) return;

    const recentHistory = chatHistory.slice(-6).map((m) => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      text: m.text,
    }));

    const userMsg = {
      sender: 'user' as const,
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setChatHistory((prev) => [...prev, userMsg]);
    setPromptInput('');
    setIsLoading(true);

    const controller = new AbortController();
    const abortId = window.setTimeout(() => controller.abort(), 15000);

    try {
      const res = await requestStudioAgent({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: text,
          language,
          history: recentHistory,
          studioState: {
            bpm: currentTrack.bpm,
            key: currentTrack.key,
            stems: currentTrack.stems.map((s) => ({ name: s.name, type: s.type, volume: s.volume })),
            chords: currentTrack.chords,
          },
        }),
      });
      clearTimeout(abortId);

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();
      const message =
        data.message ||
        (language === 'ru'
          ? 'Готово! Проверь ответ выше.'
          : 'Готово!');
      const actions = Array.isArray(data.actions) ? data.actions : [];

      if (actions.length > 0) {
        executeAgentActions(actions);
      }

      setChatHistory((prev) => [
        ...prev,
        {
          sender: 'agent',
          text: message,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          actionText:
            actions.length > 0
              ? language === 'ru'
                ? `Применено действий: ${actions.length}`
                : `Застосовано дій: ${actions.length}`
              : undefined,
        },
      ]);
    } catch {
      clearTimeout(abortId);
      setChatHistory((prev) => [
        ...prev,
        {
          sender: 'agent',
          text:
            language === 'ru'
              ? 'Не удалось получить ответ от сервера за отведённое время. Попробуйте отправить сообщение ещё раз.'
              : language === 'pl'
              ? 'Nie udało się uzyskać odpowiedzi serwera na czas. Spróbuj wysłać wiadomość ponownie.'
              : language === 'en'
              ? 'Could not reach the studio assistant in time. Please try sending your message again.'
              : 'Не вдалося вчасно отримати відповідь від сервера. Спробуйте надіслати повідомлення ще раз.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleInspireMe = () => {
    const ideas = [
      'Фанковий 8-тактовий грув на 118 BPM з акцентом на відкритий хай-хет',
      'Теплий нео-соул бас із глибоким саб-низом 808',
      'Хрусткий джазовий акорд на вінтажному Rhodes піаніно',
      'Енергійний рок-риф з овердрайвом Marshall у стилі 80-х',
      'Атмосферний синтезаторний пед із реверберацією Зал та дилеєм',
    ];
    const random = ideas[Math.floor(Math.random() * ideas.length)];
    setGenPrompt(random);
  };

  const handleToggleAgentPreset = (title: string, prompt: string) => {
    const existingSnapshot = appliedPresetSnapshots[prompt];
    if (existingSnapshot) {
      // Second click cancels preset and restores stem FX snapshot
      if (onTrackUpdated) {
        onTrackUpdated(existingSnapshot);
      }
      existingSnapshot.stems.forEach((s) => {
        audioEngine.updateChannelFx(s.id, {
          eqLow: s.eqLow,
          eqMid: s.eqMid,
          eqHigh: s.eqHigh,
          compression: s.compression,
          drive: s.drive,
          reverbSend: s.reverbSend,
          delaySend: s.delaySend,
        });
        audioEngine.updateStemParameters(s.id, s.volume, s.pan, s.muted, s.soloed);
      });
      audioEngine.resetAudioFxPreset();
      setAppliedPresetSnapshots((prev) => {
        const next = { ...prev };
        delete next[prompt];
        return next;
      });
      setChatHistory((prev) => [
        ...prev,
        {
          sender: 'agent',
          text:
            language === 'ru'
              ? `Опция «${title}» отменена — параметры возвращены.`
              : `Опцію «${title}» скасовано — параметри повернено.`,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          actionText: language === 'ru' ? 'Сброс пресета' : 'Скидання пресета',
        },
      ]);
      return;
    }

    // First click: save snapshot and apply
    const snapshot: TrackItem = {
      ...currentTrack,
      stems: currentTrack.stems.map((s) => ({ ...s })),
    };
    setAppliedPresetSnapshots((prev) => ({ ...prev, [prompt]: snapshot }));
    void handleSendMessage(prompt);
  };

  const handleTogglePlaySample = (sample: SampleItem) => {
    try {
      if (playingSampleId === sample.id) {
        setPlayingSampleId(null);
      } else {
        setPlayingSampleId(sample.id);
        void audioEngine.previewSample(sample.category, sample.bpm);
        setTimeout(() => setPlayingSampleId((curr) => (curr === sample.id ? null : curr)), 2200);
      }
    } catch {
      setPlayingSampleId(null);
    }
  };

  const handleAddSampleWithFeedback = (sample: SampleItem) => {
    try {
      onAddSampleClip(sample);
      void audioEngine.previewSample(sample.category, sample.bpm);
      setAddedSampleIds((prev) => ({ ...prev, [sample.id]: true }));
      setAddedSampleToast(sample.name);
      setTimeout(() => setAddedSampleToast(null), 2000);
    } catch (err) {
      console.error('Add sample failed:', err);
    }
  };

  const handleGenerateSample = async () => {
    if (isGenerating) return;
    setIsGenerating(true);
    try {
      await new Promise((r) => setTimeout(r, 350));

      const safeBpm = Number.isFinite(currentTrack?.bpm) ? currentTrack.bpm : 120;
      const newSample: SampleItem = {
        id: `gen-${Date.now()}`,
        name: genPrompt.trim().slice(0, 26) || `${genCategory.toUpperCase()} Hi-Fi Loop`,
        category: genCategory,
        bpm: safeBpm,
        duration: 8,
        color:
          genCategory === 'drums'
            ? '#f59e0b'
            : genCategory === 'bass'
            ? '#06b6d4'
            : genCategory === 'synth'
            ? '#ec4899'
            : '#10b981',
        waveformPeaks: createSamplePeaks(genCategory, 64),
        isHiFi: isGenHiFi,
      };

      void audioEngine.previewSample(newSample.category, newSample.bpm);
      onAddSampleClip(newSample);
      setAddedSampleToast(newSample.name);
      setTimeout(() => setAddedSampleToast(null), 2200);
      setGenPrompt('');
    } catch (err) {
      console.error('Generate sample failed:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectVoice = (v: typeof VOICE_MODELS[0]) => {
    if (selectedVoice === v.id) {
      setSelectedVoice(null);
      if (onClearVoiceModel) {
        onClearVoiceModel();
      } else {
        audioEngine.clearVoiceModel();
      }
      setAppliedVoiceBanner(null);
      return;
    }
    setSelectedVoice(v.id);
    if (onApplyVoiceModel) {
      onApplyVoiceModel(v.id);
    } else {
      audioEngine.applyVoiceModel(v.id);
    }
    setAppliedVoiceBanner(v.name);
  };

  const handleSelectAmp = (ampId: AmpModelType) => {
    if (selectedAmp === ampId) {
      setSelectedAmp(null);
      if (onClearAmpModel) {
        onClearAmpModel();
      } else {
        audioEngine.clearAmpModel();
      }
      return;
    }
    setSelectedAmp(ampId);
    onApplyAmpModel(ampId);
  };

  return (
    <>
      {/* Backdrop overlay */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 transition-opacity duration-200"
        aria-label="Закрити панель"
      />

      <div
        className={`fixed top-0 right-0 bottom-0 w-full ${
          currentTab === 'agent'
            ? 'sm:w-[700px] md:w-[780px] max-w-[98vw]'
            : 'sm:w-[460px] max-w-[98vw]'
        } bg-[#0c101d] border-l border-slate-800 z-50 flex flex-col shadow-2xl text-white animate-in slide-in-from-right duration-200`}
      >
        {/* Drawer Header with 5-column Grid Tabs so nothing clips */}
        <div className="border-b border-slate-800 bg-[#0e1424] p-3 flex flex-col gap-2 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <span className="font-bold text-sm tracking-tight">
                {currentTab === 'agent'
                  ? 'Студійний агент TREMBITA'
                  : currentTab === 'library'
                  ? 'Бібліотека семплів'
                  : currentTab === 'generator'
                  ? 'Генератор Hi-Fi семплів'
                  : currentTab === 'amps'
                  ? 'Моделювання підсилювачів'
                  : 'Моделі голосу AI'}
              </span>
            </div>
            <button
              onClick={onClose}
              className="pad-3d p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/80"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Grid of all 5 tabs: every tab is always 100% visible with zero clipping */}
          <div className="grid grid-cols-5 gap-1.5 text-[11px]">
            {[
              { id: 'agent', label: 'Агент', icon: Sparkles },
              { id: 'library', label: 'Семпли', icon: Music },
              { id: 'generator', label: 'Генер.', icon: Wand2 },
              { id: 'amps', label: 'Ампи', icon: Guitar },
              { id: 'voices', label: 'Голоси', icon: Mic },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = currentTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setCurrentTab(tab.id as StudioDrawerTab)}
                  className={`pad-3d flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg font-bold border min-w-0 ${
                    active
                      ? 'btn-active-orange'
                      : 'text-slate-400 hover:text-white bg-slate-900/70 border-slate-800/60'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Drawer Body */}
        <div
          className={`flex-1 min-h-0 flex flex-col ${
            currentTab === 'agent' ? 'p-2.5 sm:p-3 overflow-hidden' : 'overflow-y-auto p-4'
          }`}
        >
          {/* TAB 1: Студійний агент TREMBITA — Independent 2-Column Presets & Chat (stacks cleanly on narrow phones) */}
          {currentTab === 'agent' && (
            <div className="grid grid-cols-1 grid-rows-[46%_54%] sm:grid-cols-[44%_56%] sm:grid-rows-1 h-full min-h-0 gap-2.5 overflow-hidden">
              {/* LEFT / TOP COLUMN: Independent Scrollable Presets & Quick Commands */}
              <div className="flex flex-col gap-3 overflow-y-auto pr-1 pb-2 sm:pb-0 border-b sm:border-b-0 sm:border-r border-slate-800/80 min-h-0">
                <div className="bg-gradient-to-r from-cyan-950/40 to-slate-900/60 p-2.5 rounded-xl border border-cyan-500/20 shrink-0">
                  <h3 className="text-xs font-extrabold text-cyan-400">
                    {language === 'ru' ? 'Быстрые пресеты TREMBITA' : 'Швидкі пресети TREMBITA'}
                  </h3>
                  <p className="text-[10px] text-slate-300 mt-0.5 leading-snug">
                    {language === 'ru'
                      ? 'Нажмите плитку — станет оранжевой. Повторное нажатие — отмена'
                      : 'Натисніть плитку — стане помаранчевою. Повторне натискання — скасування'}
                  </p>
                </div>

                {/* Preset Sections */}
                <div className="flex flex-col gap-3.5 pb-2">
                  {/* Category 1: Пространство и Эффекты */}
                  <div className="flex flex-col gap-2">
                    <span className="text-[10px] font-extrabold text-fuchsia-400 uppercase tracking-wider flex items-center gap-1">
                      <Waves className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {language === 'ru' ? 'Пространство и эффекты' : 'Простір та ефекти'}
                      </span>
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {[
                        {
                          title: language === 'ru' ? 'Концертный зал' : 'Концертний зал',
                          prompt: 'Додати реверберацію Концертний зал для об’єму',
                        },
                        {
                          title: language === 'ru' ? 'Органный зал / Собор' : 'Органний зал / Собор',
                          prompt: 'Увімкнути пресет Органний зал з глибокою луною',
                        },
                        {
                          title: language === 'ru' ? 'Студийная комната' : 'Студійна кімната',
                          prompt: 'Зробити акустику Студійна кімната для близького вокалу',
                        },
                        {
                          title: language === 'ru' ? 'Ленточное эхо / Дилей' : 'Стрічкове ехо / Ділей',
                          prompt: 'Додати тепле стрічкове ехо та пінг-понг дилей',
                        },
                      ].map((item, idx) => {
                        const isApplied = Boolean(appliedPresetSnapshots[item.prompt]);
                        return (
                          <button
                            key={idx}
                            onClick={() => handleToggleAgentPreset(item.title, item.prompt)}
                            className={`tile-3d text-left p-2.5 rounded-xl border text-xs flex flex-col justify-between gap-1 min-w-0 ${
                              isApplied
                                ? 'btn-active-orange'
                                : 'bg-fuchsia-950/25 hover:bg-fuchsia-900/35 border-fuchsia-800/40 text-fuchsia-200'
                            }`}
                          >
                            <span className="font-bold text-white text-[11px] leading-tight break-words">
                              {item.title}
                            </span>
                            <span className={`text-[9px] line-clamp-1 ${isApplied ? 'text-orange-100' : 'text-slate-400'}`}>
                              {item.prompt}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Category 2: Вокал */}
                  <div className="flex flex-col gap-2">
                    <span className="text-[10px] font-extrabold text-purple-400 uppercase tracking-wider flex items-center gap-1">
                      <Mic className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {language === 'ru' ? 'Вокал и голос' : 'Вокал та голос'}
                      </span>
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {[
                        {
                          title: language === 'ru' ? 'Кристальный поп-вокал' : 'Кристальний поп-вокал',
                          prompt: 'Підняти повітря 10 кГц на вокалі та додати м’яку компресію',
                        },
                        {
                          title: language === 'ru' ? 'Широкие бэк-вокалы' : 'Широкі бек-вокали',
                          prompt: 'Розвести бек-вокали по стереопанорамі з ділеєм',
                        },
                        {
                          title: language === 'ru' ? 'Выдвинуть вокал вперед' : 'Вивести вокал уперед',
                          prompt: 'Зробити вокал гучнішим та чіткішим у міксі',
                        },
                        {
                          title: language === 'ru' ? 'Радио-вокал (Telephone)' : 'Радіо-вокал (Telephone)',
                          prompt: 'Зробити ефект вінтажного радіо-вокалу',
                        },
                      ].map((item, idx) => {
                        const isApplied = Boolean(appliedPresetSnapshots[item.prompt]);
                        return (
                          <button
                            key={idx}
                            onClick={() => handleToggleAgentPreset(item.title, item.prompt)}
                            className={`tile-3d text-left p-2.5 rounded-xl border text-xs flex flex-col justify-between gap-1 min-w-0 ${
                              isApplied
                                ? 'btn-active-orange'
                                : 'bg-purple-950/25 hover:bg-purple-900/35 border-purple-800/40 text-purple-200'
                            }`}
                          >
                            <span className="font-bold text-white text-[11px] leading-tight break-words">
                              {item.title}
                            </span>
                            <span className={`text-[9px] line-clamp-1 ${isApplied ? 'text-orange-100' : 'text-slate-400'}`}>
                              {item.prompt}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Category 3: Барабаны и Бас */}
                  <div className="flex flex-col gap-2">
                    <span className="text-[10px] font-extrabold text-amber-400 uppercase tracking-wider flex items-center gap-1">
                      <Disc className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {language === 'ru' ? 'Барабаны и Бас' : 'Барабани та Бас'}
                      </span>
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {[
                        {
                          title: language === 'ru' ? 'Панчевый рок-кик' : 'Панчевий рок-кік',
                          prompt: 'Додати панчу бочці та барабанам з швидкою компресією',
                        },
                        {
                          title: '808 Sub-Bass Boom',
                          prompt: 'Підсилити саб-бас 808 та додати м’який драйв',
                        },
                        {
                          title: language === 'ru' ? 'Фанковый грув 118 BPM' : 'Фанковий грув 118 BPM',
                          prompt: 'Встановити темп 118 BPM та щільний бас',
                        },
                        {
                          title: language === 'ru' ? 'Хрустящий Lo-Fi снеер' : 'Хрусткий Lo-Fi снеєр',
                          prompt: 'Додати ламповий овердрайв на ударні в стилі Lo-Fi',
                        },
                      ].map((item, idx) => {
                        const isApplied = Boolean(appliedPresetSnapshots[item.prompt]);
                        return (
                          <button
                            key={idx}
                            onClick={() => handleToggleAgentPreset(item.title, item.prompt)}
                            className={`tile-3d text-left p-2.5 rounded-xl border text-xs flex flex-col justify-between gap-1 min-w-0 ${
                              isApplied
                                ? 'btn-active-orange'
                                : 'bg-amber-950/25 hover:bg-amber-900/35 border-amber-800/40 text-amber-200'
                            }`}
                          >
                            <span className="font-bold text-white text-[11px] leading-tight break-words">
                              {item.title}
                            </span>
                            <span className={`text-[9px] line-clamp-1 ${isApplied ? 'text-orange-100' : 'text-slate-400'}`}>
                              {item.prompt}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Category 4: Мастеринг */}
                  <div className="flex flex-col gap-2">
                    <span className="text-[10px] font-extrabold text-cyan-400 uppercase tracking-wider flex items-center gap-1">
                      <Sliders className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {language === 'ru' ? 'Мастеринг и Баланс' : 'Мастеринг та Баланс'}
                      </span>
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {[
                        {
                          title: 'Warm Analog Tape',
                          prompt: 'Застосувати мастеринг Warm Tape з теплою компресією',
                        },
                        {
                          title: 'Club EDM Master',
                          prompt: 'Увімкнути клубний мастеринг EDM Master',
                        },
                        {
                          title: 'Modern Pop Mix',
                          prompt: 'Збалансувати мікс для сучасного поп-радіо',
                        },
                        {
                          title: 'Atmos Stereo 140%',
                          prompt: 'Розширити стереобазу міксу Atmos',
                        },
                      ].map((item, idx) => {
                        const isApplied = Boolean(appliedPresetSnapshots[item.prompt]);
                        return (
                          <button
                            key={idx}
                            onClick={() => handleToggleAgentPreset(item.title, item.prompt)}
                            className={`tile-3d text-left p-2.5 rounded-xl border text-xs flex flex-col justify-between gap-1 min-w-0 ${
                              isApplied
                                ? 'btn-active-orange'
                                : 'bg-cyan-950/25 hover:bg-cyan-900/35 border-cyan-800/40 text-cyan-200'
                            }`}
                          >
                            <span className="font-bold text-white text-[11px] leading-tight break-words">
                              {item.title}
                            </span>
                            <span className={`text-[9px] line-clamp-1 ${isApplied ? 'text-orange-100' : 'text-slate-400'}`}>
                              {item.prompt}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: Independent Chat Column with Live Commands & Input */}
              <div className="flex flex-col min-h-0 h-full justify-between bg-[#090d18]/70 rounded-2xl border border-slate-800/80 overflow-hidden">
                <div className="px-3 py-2 border-b border-slate-800/80 bg-[#0b1020] flex items-center justify-between shrink-0">
                  <span className="text-[11px] font-bold text-slate-200">
                    {language === 'ru' ? 'Чат команд в реальном времени' : 'Чат команд у реальному часі'}
                  </span>
                  <span className="text-[10px] font-mono text-cyan-400 tabular-nums">
                    {chatHistory.length}
                  </span>
                </div>

                {/* Independent Chat Scroll Feed */}
                <div className="flex-1 min-h-0 overflow-y-auto p-2.5 flex flex-col gap-2.5">
                  {chatHistory.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`p-2.5 rounded-2xl max-w-[92%] text-xs ${
                        msg.sender === 'user'
                          ? 'ml-auto bg-gradient-to-r from-cyan-600 to-indigo-600 text-white shadow-md'
                          : 'mr-auto bg-slate-900 border border-slate-800 text-slate-200'
                      }`}
                    >
                      <p className="leading-relaxed break-words">{msg.text}</p>
                      {msg.actionText && (
                        <div className="mt-1.5 pt-1.5 border-t border-slate-800 flex items-center gap-1.5 text-[10px] text-cyan-400 font-semibold">
                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                          <span>{msg.actionText}</span>
                        </div>
                      )}
                      <span className="block text-[9px] text-slate-400 mt-1 text-right tabular-nums">
                        {msg.time}
                      </span>
                    </div>
                  ))}
                  {isLoading && (
                    <div className="mr-auto p-2.5 rounded-2xl bg-slate-900 border border-slate-800 text-xs flex items-center gap-2 text-cyan-400">
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>Обробляю запит у реальному часі...</span>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Pinned Input Form at bottom of Chat Column */}
                <div className="p-2 border-t border-slate-800/80 bg-[#0b1020] shrink-0">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendMessage();
                    }}
                    className="flex items-center gap-1.5 bg-[#090d18] border border-slate-800 rounded-xl p-1"
                  >
                    <input
                      type="text"
                      value={promptInput}
                      onChange={(e) => setPromptInput(e.target.value)}
                      placeholder={language === 'ru' ? 'Команда ИИ...' : 'Команда ШІ...'}
                      className="flex-1 min-w-0 bg-transparent px-2.5 py-1.5 text-xs text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isLoading || !promptInput.trim()}
                      className="pad-3d w-8 h-8 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center justify-center font-bold shrink-0 disabled:opacity-40"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Библиотека семплов */}
          {currentTab === 'library' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs border-b border-slate-800 pb-2">
                <span className="font-bold text-slate-300">Колекція студійних семплів</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  10 Hi-Fi Loops
                </span>
              </div>

              {addedSampleToast && (
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Додано на таймлайн: {addedSampleToast}</span>
                </div>
              )}

              <div className="flex flex-col gap-2.5">
                {DEMO_SAMPLES.map((sample) => {
                  const isPlayingThis = playingSampleId === sample.id;
                  const isAdded = Boolean(addedSampleIds[sample.id]);
                  return (
                    <div
                      key={sample.id}
                      className={`tile-3d p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                        isAdded
                          ? 'bg-orange-950/25 border-orange-500/60'
                          : 'bg-slate-900/90 border-slate-800 hover:border-cyan-500/40'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          onClick={() => handleTogglePlaySample(sample)}
                          className={`pad-3d w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                            isPlayingThis
                              ? 'btn-active-orange'
                              : 'bg-cyan-500/20 border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/30'
                          }`}
                          title="Прослухати семпл"
                        >
                          {isPlayingThis ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                        </button>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{sample.name}</div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-0.5">
                            <span className="uppercase font-mono">{sample.category}</span>
                            <span>•</span>
                            <span>{sample.bpm} BPM</span>
                            <span>•</span>
                            <span>Hi-Fi {sample.duration}s</span>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => handleAddSampleWithFeedback(sample)}
                        className={`pad-3d px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 shrink-0 whitespace-nowrap ${
                          isAdded
                            ? 'btn-active-orange'
                            : 'bg-slate-800 border-slate-700 hover:bg-cyan-500 hover:text-slate-950 text-slate-300'
                        }`}
                        title={isAdded ? 'Скасувати' : 'Додати на таймлайн'}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{isAdded ? 'Додано' : 'Додати'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: Генератор семплов */}
          {currentTab === 'generator' && (
            <div className="flex flex-col gap-4">
              {addedSampleToast && (
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Сгенеровано і додано на таймлайн: {addedSampleToast}</span>
                </div>
              )}

              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                {language === 'ru' ? 'Категория семпла' : 'Категорія семплу'}
              </h4>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { id: 'drums', label: 'Ударні' },
                  { id: 'bass', label: 'Бас' },
                  { id: 'guitar', label: 'Гітари' },
                  { id: 'keys', label: 'Клавіші' },
                  { id: 'vocal', label: 'Вокал' },
                  { id: 'synth', label: 'Синти' },
                ].map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setGenCategory(c.id as any)}
                    className={`pad-3d p-2 rounded-xl text-xs font-bold border ${
                      genCategory === c.id
                        ? 'btn-active-orange'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2 text-xs">
                  <span className="text-slate-400">Швидкі пресети опису</span>
                  <button
                    onClick={handleInspireMe}
                    className="pad-3d text-cyan-400 hover:underline flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-slate-900/60 border border-slate-800"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Надихни мене</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 mb-2.5">
                  {[
                    'Punchy Trap 808',
                    'Vintage Vinyl Drum Break',
                    'Neo-Soul Guitar Riff',
                    'Warm Analog Pad',
                  ].map((presetText) => {
                    const active = genPrompt === presetText;
                    return (
                      <button
                        key={presetText}
                        onClick={() => setGenPrompt(active ? '' : presetText)}
                        className={`pad-3d text-[10px] px-2.5 py-1.5 rounded-lg border font-bold ${
                          active
                            ? 'btn-active-orange'
                            : 'bg-slate-900 border-slate-800 hover:border-cyan-500/40 text-slate-300'
                        }`}
                      >
                        {presetText}
                      </button>
                    );
                  })}
                </div>
                <textarea
                  rows={3}
                  value={genPrompt}
                  onChange={(e) => setGenPrompt(e.target.value)}
                  placeholder="Опиши бажаний семпл: жанр, стиль, характер звучання..."
                  className="w-full bg-[#090d18] border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-cyan-500/50"
                />
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-900/80 rounded-xl border border-slate-800">
                <div className="flex items-center gap-2 text-xs">
                  <Zap className={`w-4 h-4 ${isGenHiFi ? 'text-orange-400' : 'text-cyan-400'}`} />
                  <span className="font-bold">Hi-Fi 24-bit Режим генерації</span>
                </div>
                <button
                  onClick={() => setIsGenHiFi(!isGenHiFi)}
                  className={`w-10 h-5 rounded-full p-0.5 transition ${
                    isGenHiFi ? 'bg-orange-500' : 'bg-slate-700'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      isGenHiFi ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <button
                onClick={handleGenerateSample}
                disabled={isGenerating}
                className="pad-3d mt-1 w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-black text-xs shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2"
              >
                {isGenerating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Wand2 className="w-4 h-4" />
                )}
                <span>Сгенерувати і додати в мікс</span>
              </button>
            </div>
          )}

          {/* TAB 4: Моделирование усилителей Tone3000 */}
          {currentTab === 'amps' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  {language === 'ru' ? 'Усилители Tone3000 (повтор — отмена)' : 'Підсилювачі Tone3000 (повтор — скасувати)'}
                </span>
                <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
                  9 Models
                </span>
              </div>

              {[
                {
                  id: 'dumble_steel_string' as AmpModelType,
                  name: 'Дамбл Стілл Стрінг Сінгер',
                  author: 'wendycabs на Tone3000',
                  color: '#10b981',
                  desc: 'Кришталевий чистий тон та гладкий бутиковий овердрайв',
                },
                {
                  id: 'fender_blues_deville' as AmpModelType,
                  name: 'Fender Blues DeVille 4x10',
                  author: 'OutmodedElectronics',
                  color: '#38bdf8',
                  desc: 'Теплий твідовий брейкап з потужним низом 4х10',
                },
                {
                  id: 'fender_super_reverb' as AmpModelType,
                  name: 'Fender Super Reverb 1977',
                  author: 'tone3000',
                  color: '#818cf8',
                  desc: 'Вінтажна пружинна реверберація та дзвінкий вершок',
                },
                {
                  id: 'marshall_jcm2000' as AmpModelType,
                  name: 'Marshall JCM2000 TSL100',
                  author: 'kenazmusic',
                  color: '#f59e0b',
                  desc: 'Класичний британський хай-гейн кранч',
                },
                {
                  id: 'mesa_boogie_rectifier' as AmpModelType,
                  name: 'Mesa/Boogie Dual Rectifier',
                  author: 'metalhead_dsp',
                  color: '#ef4444',
                  desc: 'Ударна стіна звуку, металевий хай-гейн дисторшн',
                },
                {
                  id: 'vox_ac30_top_boost' as AmpModelType,
                  name: 'Vox AC30 Top Boost 1964',
                  author: 'abbey_tone',
                  color: '#14b8a6',
                  desc: 'Дзвінкий британський дженгл та яскраві верхні частоти',
                },
                {
                  id: 'orange_rockerverb' as AmpModelType,
                  name: 'Orange Rockerverb 50 MkIII',
                  author: 'fuzz_lord',
                  color: '#f97316',
                  desc: 'Щільний фузовий овердрайв з густою серединою',
                },
                {
                  id: 'ampeg_svt_bass' as AmpModelType,
                  name: 'Ampeg SVT Bass Classic',
                  author: 'groove_tube',
                  color: '#a855f7',
                  desc: 'Легендарний ламповий бас-підсилювач 300W',
                },
                {
                  id: 'roland_jc120' as AmpModelType,
                  name: 'Roland Jazz Chorus JC-120',
                  author: 'stereo_clean',
                  color: '#06b6d4',
                  desc: 'Діамантовий стерео-хорус та чистий транзістор',
                },
              ].map((amp) => {
                const selected = selectedAmp === amp.id;
                const isTesting = testingAmpId === amp.id;
                return (
                  <div
                    key={amp.id}
                    onClick={() => handleSelectAmp(amp.id)}
                    className={`tile-3d p-3 rounded-xl border cursor-pointer flex items-center justify-between gap-3 ${
                      selected
                        ? 'btn-active-orange'
                        : 'bg-[#090d18] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-9 h-9 rounded-lg flex items-center justify-center font-bold shrink-0"
                        style={{
                          backgroundColor: selected ? 'rgba(0,0,0,0.22)' : `${amp.color}25`,
                          color: selected ? '#ffffff' : amp.color,
                        }}
                      >
                        <Guitar className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{amp.name}</div>
                        <div className={`text-[10px] truncate ${selected ? 'text-orange-100' : 'text-slate-500'}`}>
                          {amp.author}
                        </div>
                        <div className={`text-[10px] mt-0.5 line-clamp-1 ${selected ? 'text-orange-50' : 'text-slate-400'}`}>
                          {amp.desc}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setTestingAmpId(amp.id);
                          void audioEngine.previewAmpModel(amp.id);
                          setTimeout(() => setTestingAmpId((c) => (c === amp.id ? null : c)), 1200);
                        }}
                        className={`pad-3d px-2.5 py-1 rounded border text-[10px] font-bold flex items-center gap-1 ${
                          isTesting
                            ? 'btn-active-orange'
                            : 'bg-slate-800 border-slate-700 hover:bg-cyan-500 hover:text-slate-950 text-slate-200'
                        }`}
                        title="Прослухати тестовий риф"
                      >
                        <Play className="w-3 h-3" />
                        <span>Тест</span>
                      </button>
                      {selected && <CheckCircle2 className="w-4 h-4 text-white shrink-0" />}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 5: Модели голоса AI (12 моделей) */}
          {currentTab === 'voices' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">
                  {language === 'ru' ? 'Голоса AI (повтор — отмена)' : 'Голоси AI (повтор — скасувати)'}
                </span>
                <span className="text-[10px] font-mono text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20 shrink-0">
                  12 Models
                </span>
              </div>

              {appliedVoiceBanner && (
                <div className="p-2.5 rounded-xl bg-orange-500/15 border border-orange-400/60 text-orange-200 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0" />
                  <span className="truncate">Застосовано до вокалу: {appliedVoiceBanner}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {VOICE_MODELS.map((v) => {
                  const selected = selectedVoice === v.id;
                  const isTesting = testingVoiceId === v.id;
                  return (
                    <div
                      key={v.id}
                      onClick={() => handleSelectVoice(v)}
                      className={`tile-3d p-3 rounded-xl border cursor-pointer flex flex-col justify-between gap-1.5 min-w-0 ${
                        selected
                          ? 'btn-active-orange'
                          : 'bg-[#090d18] border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xl mb-1 leading-none">{v.img}</div>
                        <div className="text-xs font-bold text-white truncate">{v.name}</div>
                        <div className={`text-[10px] font-medium truncate ${selected ? 'text-orange-100' : 'text-purple-400'}`}>
                          {v.type}
                        </div>
                        <div className={`text-[9px] mt-0.5 line-clamp-1 ${selected ? 'text-orange-50' : 'text-slate-500'}`}>
                          {v.style}
                        </div>
                      </div>

                      <div className="flex items-center justify-between mt-1 pt-1.5 border-t border-white/10">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setTestingVoiceId(v.id);
                            void audioEngine.previewVoiceModel(v.id);
                            setTimeout(() => setTestingVoiceId((c) => (c === v.id ? null : c)), 1200);
                          }}
                          className={`pad-3d text-[10px] font-bold flex items-center gap-1 px-2 py-0.5 rounded border ${
                            isTesting
                              ? 'btn-active-orange'
                              : selected
                              ? 'bg-black/25 border-white/25 text-white hover:bg-black/40'
                              : 'bg-slate-900 border-slate-800 text-purple-300 hover:text-white'
                          }`}
                          title="Прослухати голос"
                        >
                          <Play className="w-3 h-3 shrink-0" />
                          <span>Тест</span>
                        </button>
                        {selected && <CheckCircle2 className="w-3.5 h-3.5 text-white shrink-0" />}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-2 p-3 bg-slate-900/80 rounded-xl border border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold">Hi-Fi Студійний голос (24-bit)</span>
                <button
                  onClick={() => setIsVoiceHiFi(!isVoiceHiFi)}
                  className={`w-9 h-5 rounded-full p-0.5 transition ${
                    isVoiceHiFi ? 'bg-orange-500' : 'bg-slate-700'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      isVoiceHiFi ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
