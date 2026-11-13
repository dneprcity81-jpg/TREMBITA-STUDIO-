import React from 'react';
import { TrackItem, Language, ViewMode } from '../types/studio';
import {
  Music,
  Download,
  Sparkles,
  Bot,
} from 'lucide-react';
import { getTranslation } from '../i18n/translations';

interface StudioHeaderProps {
  currentTrack: TrackItem;
  language: Language;
  viewMode: ViewMode;
  onChangeLanguage?: (lang: Language) => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onOpenLibrary: () => void;
  onOpenExport: () => void;
  onOpenBackendModal?: () => void;
  onOpenPwaGuide: () => void;
  onToggleSidebar: () => void;
  onToggleAiChat: () => void;
  isAiChatOpen: boolean;
  onToggleStudioDrawer?: () => void;
  isStudioDrawerOpen?: boolean;
  onUploadFile?: (file: File) => void;
}

export const StudioHeader: React.FC<StudioHeaderProps> = ({
  currentTrack,
  language,
  viewMode,
  onOpenExport,
  onToggleAiChat,
  isAiChatOpen,
  onToggleStudioDrawer,
  isStudioDrawerOpen = false,
}) => {
  const t = (key: string) => getTranslation(language, key);

  const viewLabelMap: Record<ViewMode, string> = {
    library: t('nav_library'),
    mixer: t('view_mixer'),
    timeline: t('view_timeline'),
    mixing: t('view_mixing'),
    mastering: t('view_mastering'),
    chords: t('nav_chords'),
    metronome: t('nav_metronome'),
  };

  return (
    <header className="flex items-center justify-between gap-1 sm:gap-2 px-2 sm:px-4 py-2 bg-[#090d16] border-b border-slate-800/80 z-30 select-none shrink-0 min-h-[56px] w-full">
      {/* Left: Brand & Active Section Name */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-tr from-cyan-500 via-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-cyan-500/15 shrink-0">
          <Music className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
        </div>
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs sm:text-sm font-black tracking-wide text-white whitespace-nowrap">
              TREMBITA
            </span>
            <span className="hidden sm:inline-block text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-300 border border-orange-500/30 whitespace-nowrap">
              {viewLabelMap[viewMode]}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 truncate max-w-[140px] sm:max-w-[280px]">
            {currentTrack.title} • {currentTrack.bpm} BPM
          </p>
        </div>
      </div>

      {/* Right: AI Assistant, Studio Agent, Export (Code & Language moved to Sidebar) */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* AI Mixing Assistant Trigger Toggle */}
        <button
          onClick={onToggleAiChat}
          className={`pad-3d flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold border min-h-[36px] sm:min-h-[38px] shrink-0 whitespace-nowrap touch-manipulation ${
            isAiChatOpen
              ? 'btn-active-orange'
              : 'bg-violet-950/50 border-violet-800/50 text-violet-300 hover:bg-violet-900/60'
          }`}
          title="ІІ Звукорежисер TREMBITA"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden md:inline">{t('ai_assistant_btn')}</span>
        </button>

        {/* Studio Agent Trigger Toggle */}
        {onToggleStudioDrawer && (
          <button
            onClick={onToggleStudioDrawer}
            className={`pad-3d flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold border min-h-[36px] sm:min-h-[38px] shrink-0 whitespace-nowrap touch-manipulation ${
              isStudioDrawerOpen
                ? 'btn-active-orange'
                : 'bg-cyan-950/40 border-cyan-800/40 text-cyan-300 hover:bg-cyan-900/50'
            }`}
            title="Студійний агент TREMBITA"
          >
            <Bot className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden lg:inline">Агент</span>
          </button>
        )}

        {/* Export Button */}
        <button
          onClick={onOpenExport}
          className="pad-3d flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-xs font-extrabold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 rounded-xl min-h-[36px] sm:min-h-[38px] shrink-0 whitespace-nowrap touch-manipulation"
          title="Експорт треку"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">{t('export_mix')}</span>
        </button>
      </div>
    </header>
  );
};
