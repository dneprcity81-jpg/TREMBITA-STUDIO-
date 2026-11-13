import { requestStudioAgent } from '../assistant/client';
import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Send,
  X,
  Bot,
  User,
  CheckCircle2,
  Wand2,
  Radio,
} from 'lucide-react';
import { TrackItem, Language, AiChatMessage, StemChannel, MasteringPresetType } from '../types/studio';
import { getTranslation } from '../i18n/translations';
import { audioEngine } from '../audio/AudioEngine';

interface AiMixingChatProps {
  isOpen: boolean;
  onClose: () => void;
  currentTrack: TrackItem | null;
  language: Language;
  onTrackUpdated: (updatedTrack: TrackItem) => void;
  onApplyMasteringPreset?: (preset: MasteringPresetType) => void;
  onApplyAgentActions?: (actions: any[]) => void;
}

export const AiMixingChat: React.FC<AiMixingChatProps> = ({
  isOpen,
  onClose,
  currentTrack,
  language,
  onTrackUpdated,
  onApplyMasteringPreset,
  onApplyAgentActions,
}) => {
  const t = (key: string) => getTranslation(language, key);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const initialGreeting: AiChatMessage = {
    id: 'msg-welcome',
    sender: 'assistant',
    text:
      language === 'uk'
        ? `Привіт! Я твій ІІ-звукорежисер у реальному часі. Опиши будь-яке звучання або обери пресет нижче — я миттєво налаштую частоти, компресію, ехо та простір доріжок!`
        : language === 'pl'
        ? `Cześć! Jestem Twoim inżynierem dźwięku AI na żywo. Napisz dowolne polecenie lub wybierz preset — natychmiast dostroję EQ, kompresję, echo i pogłos!`
        : language === 'ru'
        ? `Привет! Я твой ИИ-звукорежиссер в реальном времени. Напиши любой запрос своими словами или выбери пресет ниже — я сразу настрою эквалайзеры, эхо, зал и баланс дорожек!`
        : `Hey! I am your real-time AI Mixing Engineer. Type any request in your own words or choose a preset below to tune EQ, compression, echo, hall space, and levels live!`,
    timestamp: 'Зараз',
  };

  const [messages, setMessages] = useState<AiChatMessage[]>([initialGreeting]);
  const [inputValue, setInputValue] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [appliedSnapshots, setAppliedSnapshots] = useState<
    Record<number, { stems: StemChannel[] }>
  >({});

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [isOpen, messages]);

  if (!isOpen) return null;

  const quickPrompts = [
    {
      title: t('ai_quick_prompt_1'),
      prompt:
        language === 'ru'
          ? 'Очистить низкие частоты в вокале, добавить 2.5 кГц воздуха и мягкую компрессию'
          : 'Очистити низькі частоти у вокалі, додати 2.5 кГц повітря та легку компресію',
    },
    {
      title: t('ai_quick_prompt_2'),
      prompt:
        language === 'ru'
          ? 'Добавить плотности бочке и саб-басу, ламповый драйв и панчевый компрессор'
          : 'Додати щільності бочці та саб-басу, додати ламповий драйв і швидкий компресор',
    },
    {
      title: t('ai_quick_prompt_4'),
      prompt: 'Підготувати сучасний радіо-мікс з виділеним лід-вокалом і широкою панорамою',
    },
    {
      title: 'Lo-Fi Vintage Tape',
      prompt: 'Додати лампове тепло Warm Tape, зрізати високі та вирівняти вінтаж-мікс',
    },
    {
      title: 'Trap / 808 Sub Boom',
      prompt: 'Підсилити саб-бас 808, додати жорсткий панч на бочку та сухий вокал',
    },
    {
      title: 'Acoustic Clarity',
      prompt: 'Додати кришталевої прозорості акустичним гітарам і клавішним',
    },
    {
      title: 'Club EDM Dance Punch',
      prompt: 'Створити потужний клубний EDM мікс із максимальним панчем на 60 Гц',
    },
  ];

  const applyActionsToTrack = (track: TrackItem, actions: any[]): TrackItem => {
    const updatedStems = track.stems.map((stem) => {
      const s: StemChannel = { ...stem };
      actions.forEach((act: any) => {
        if (act.type === 'mastering_preset' && act.preset) {
          if (onApplyMasteringPreset) {
            onApplyMasteringPreset(act.preset);
          } else {
            audioEngine.applyMasteringPreset(act.preset);
          }
          return;
        }
        if (act.type === 'audio_fx_preset' && act.preset) {
          audioEngine.applyAudioFxPreset(act.preset);
          return;
        }

        const matchesTarget =
          act.stemType &&
          (s.type === act.stemType ||
            s.type.includes(act.stemType) ||
            (act.stemType === 'vocals' && s.type.includes('vocal')));
        if (!matchesTarget) return;

        if (act.type === 'stem_volume' && typeof act.value === 'number') {
          s.volume = Math.max(0, Math.min(1.5, act.value));
        } else if (act.type === 'stem_pan' && typeof act.value === 'number') {
          s.pan = Math.max(-1, Math.min(1, act.value));
        } else if (act.type === 'stem_reverb' && typeof act.value === 'number') {
          s.reverbSend = Math.max(0, Math.min(1, act.value));
        } else if (act.type === 'stem_delay' && typeof act.value === 'number') {
          s.delaySend = Math.max(0, Math.min(1, act.value));
        } else if (act.type === 'stem_comp' && typeof act.value === 'number') {
          s.compression = Math.max(0, Math.min(1, act.value));
        } else if (act.type === 'stem_drive' && typeof act.value === 'number') {
          s.drive = Math.max(0, Math.min(1, act.value));
        } else if (act.type === 'stem_eq') {
          if (act.band === 'low') s.eqLow = act.gain;
          if (act.band === 'mid') s.eqMid = act.gain;
          if (act.band === 'high') s.eqHigh = act.gain;
        }
      });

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
      return s;
    });

    return { ...track, stems: updatedStems };
  };

  const handleQuickPromptToggle = async (idx: number, title: string, promptText: string) => {
    if (!currentTrack || isProcessing) return;

    const existingSnap = appliedSnapshots[idx];
    if (existingSnap) {
      audioEngine.resetAudioFxPreset();
      const restoredStems = existingSnap.stems.map((s) => {
        audioEngine.updateChannelFx(s.id, {
          eqLow: s.eqLow || 0,
          eqMid: s.eqMid || 0,
          eqHigh: s.eqHigh || 0,
          compression: s.compression || 0,
          drive: s.drive || 0,
          reverbSend: s.reverbSend ?? 0.1,
          delaySend: s.delaySend || 0,
        });
        audioEngine.updateStemParameters(s.id, s.volume, s.pan, s.muted, s.soloed);
        return { ...s };
      });
      onTrackUpdated({ ...currentTrack, stems: restoredStems });
      setAppliedSnapshots((prev) => {
        const next = { ...prev };
        delete next[idx];
        return next;
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-rev-${Date.now()}`,
          sender: 'assistant',
          text:
            language === 'ru'
              ? `Отменил команду «${title}» и вернул исходный баланс каналов.`
              : `Скасовано команду «${title}» та повернуто попередній баланс каналів.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      return;
    }

    const snapshotCopy = currentTrack.stems.map((s) => ({ ...s }));
    const applied = await handleApplyPresetAction(promptText);
    if (applied) {
      setAppliedSnapshots((prev) => ({ ...prev, [idx]: { stems: snapshotCopy } }));
    }
  };

  const handleApplyPresetAction = async (promptText: string): Promise<boolean> => {
    if (!currentTrack || isProcessing) return false;
    setIsProcessing(true);

    const recentHistory = messages.slice(-6).map((m) => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      text: m.text,
    }));

    const userMsg: AiChatMessage = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text: promptText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, userMsg]);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 15000);

    try {
      const res = await requestStudioAgent({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: promptText,
          language,
          history: recentHistory,
          studioState: {
            bpm: currentTrack.bpm,
            key: currentTrack.key,
            stems: currentTrack.stems.map((s) => ({
              name: s.name,
              type: s.type,
              volume: s.volume,
            })),
            chords: currentTrack.chords,
          },
        }),
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();
      const actions = Array.isArray(data.actions) ? data.actions : [];
      if (actions.length > 0) {
        if (onApplyAgentActions) {
          onApplyAgentActions(actions);
        } else {
          const updatedTrack = applyActionsToTrack(currentTrack, actions);
          onTrackUpdated(updatedTrack);
        }
      }

      const aiResponse: AiChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'assistant',
        text:
          data.message ||
          (language === 'ru'
            ? 'Готово!'
            : 'Готово!'),
        appliedChangesSummary:
          actions.length > 0 ? `${t('ai_applied_notice')} (${actions.length})` : undefined,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, aiResponse]);
      return actions.length > 0;
    } catch {
      clearTimeout(timeoutId);
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: 'assistant',
          text:
            language === 'ru'
              ? 'Не удалось получить ответ от сервера за отведённое время. Попробуйте ещё раз.'
              : language === 'pl'
              ? 'Nie udało się uzyskać odpowiedzi na czas. Spróbuj ponownie.'
              : language === 'en'
              ? 'Request timed out. Please try sending your message again.'
              : 'Не вдалося вчасно отримати відповідь від сервера. Спробуйте ще раз.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      return false;
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSend = () => {
    if (!inputValue.trim()) return;
    const text = inputValue.trim();
    setInputValue('');
    void handleApplyPresetAction(text);
  };

  return (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 transition-opacity duration-200"
      />
      <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-[700px] md:w-[780px] max-w-[98vw] bg-[#0c1017] border-l border-slate-800 shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="h-14 sm:h-16 px-4 sm:px-5 border-b border-slate-800 flex items-center justify-between bg-[#0e131d] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-violet-600 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-violet-500/20 shrink-0">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm text-white tracking-tight flex items-center gap-2 truncate">
                <span className="truncate">{t('ai_chat_title')}</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/30 shrink-0">
                  LIVE AI
                </span>
              </h3>
              <p className="text-[11px] text-slate-400 truncate max-w-[260px]">
                {currentTrack ? currentTrack.title : 'Без треку'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="pad-3d w-9 h-9 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700/60 flex items-center justify-center text-slate-400 hover:text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Independent 2-Column Body: Quick Commands Left/Top, Chat + Input Right/Bottom */}
        <div className="flex-1 min-h-0 grid grid-cols-1 grid-rows-[44%_56%] sm:grid-cols-[42%_58%] sm:grid-rows-1 overflow-hidden">
          {/* LEFT / TOP COLUMN: Quick Engineer Presets */}
          <div className="p-2.5 sm:p-3 bg-slate-900/40 border-b sm:border-b-0 sm:border-r border-slate-800/80 overflow-y-auto min-h-0">
            <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-1 flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5 text-violet-400 shrink-0" />
              <span className="truncate">{t('quick_sound_engineer_cmds')}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-2">
              {quickPrompts.map((item, idx) => {
                const isApplied = Boolean(appliedSnapshots[idx]);
                return (
                  <button
                    key={idx}
                    onClick={() => void handleQuickPromptToggle(idx, item.title, item.prompt)}
                    disabled={isProcessing || !currentTrack}
                    className={`tile-3d p-2.5 rounded-xl border text-left text-[11px] font-semibold disabled:opacity-50 flex flex-col gap-0.5 ${
                      isApplied
                        ? 'btn-active-orange'
                        : 'bg-slate-800/70 hover:bg-slate-800 border-slate-700/60 hover:border-orange-500/40 text-slate-200 hover:text-white'
                    }`}
                  >
                    <span className="line-clamp-2 leading-snug">{item.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT COLUMN: Independent Messages Scroll Area + Pinned Input */}
          <div className="flex flex-col min-h-0 h-full overflow-hidden bg-[#0a0e16]">
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3 scrollbar-thin scrollbar-thumb-slate-800">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-2.5 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.sender === 'assistant' && (
                    <div className="w-7 h-7 rounded-lg bg-violet-600/30 border border-violet-500/40 flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-3.5 h-3.5 text-violet-400" />
                    </div>
                  )}

                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                      msg.sender === 'user'
                        ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-tr-xs'
                        : 'bg-slate-900/90 border border-slate-800 text-slate-200 rounded-tl-xs'
                    }`}
                  >
                    <p className="break-words">{msg.text}</p>

                    {msg.appliedChangesSummary && (
                      <div className="mt-2 pt-1.5 border-t border-slate-800/80 flex items-center gap-1.5 text-[10px] font-medium text-emerald-400">
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                        <span>{msg.appliedChangesSummary}</span>
                      </div>
                    )}

                    <div
                      className={`text-[9px] mt-1 tabular-nums ${
                        msg.sender === 'user' ? 'text-violet-200/80' : 'text-slate-500'
                      } text-right`}
                    >
                      {msg.timestamp}
                    </div>
                  </div>

                  {msg.sender === 'user' && (
                    <div className="w-7 h-7 rounded-lg bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-3.5 h-3.5 text-indigo-300" />
                    </div>
                  )}
                </div>
              ))}

              {isProcessing && (
                <div className="flex gap-2.5 items-center text-xs text-slate-400 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                  <Radio className="w-4 h-4 text-violet-400 animate-spin shrink-0" />
                  <span>{t('ai_calc_curves')}</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Pinned Input Area */}
            <div className="p-2.5 bg-[#0e131d] border-t border-slate-800 shrink-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder={t('ai_chat_placeholder')}
                  disabled={isProcessing || !currentTrack}
                  className="flex-1 min-w-0 bg-slate-900 border border-slate-700/80 focus:border-violet-500 focus:outline-hidden rounded-xl px-3 py-2.5 text-xs text-white placeholder-slate-500 transition disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={!inputValue.trim() || isProcessing || !currentTrack}
                  className="pad-3d h-10 px-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-violet-600/20 shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
