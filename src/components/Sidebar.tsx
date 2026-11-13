import React from 'react';
import {
  SlidersHorizontal,
  Layers,
  Wand2,
  Music2,
  Library,
  ChevronLeft,
  ChevronRight,
  Flame,
  Radio,
  Timer,
  Code2,
  Globe2,
} from 'lucide-react';
import { ViewMode, Language, TrackItem } from '../types/studio';
import { getTranslation } from '../i18n/translations';

interface SidebarProps {
  currentView: ViewMode;
  onViewChange: (view: ViewMode) => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  currentTrack: TrackItem | null;
  onOpenLibrary: () => void;
  onOpenBackendModal: () => void;
  onOpenExportModal: () => void;
  onToggleAiChat: () => void;
  isAiChatOpen: boolean;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onOpenSeparation?: () => void;
  onToggleStudioDrawer?: () => void;
  isStudioDrawerOpen?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onViewChange,
  language,
  onLanguageChange,
  currentTrack,
  onOpenLibrary,
  onOpenBackendModal,
  isExpanded,
  onToggleExpand,
}) => {
  const t = (key: string) => getTranslation(language, key);

  const languages: { code: Language; label: string }[] = [
    { code: 'uk', label: 'UK' },
    { code: 'pl', label: 'PL' },
    { code: 'ru', label: 'RU' },
    { code: 'en', label: 'EN' },
  ];

  const navItems = [
    {
      id: 'mixer' as ViewMode,
      label: t('nav_mixer'),
      icon: SlidersHorizontal,
      badge: `${currentTrack?.stems.length || 8}`,
    },
    {
      id: 'timeline' as ViewMode,
      label: t('nav_timeline'),
      icon: Layers,
    },
    {
      id: 'mixing' as ViewMode,
      label: t('nav_mixing'),
      icon: Flame,
    },
    {
      id: 'mastering' as ViewMode,
      label: t('nav_mastering'),
      icon: Wand2,
    },
    {
      id: 'chords' as ViewMode,
      label: t('nav_chords'),
      icon: Music2,
    },
    {
      id: 'metronome' as ViewMode,
      label: t('nav_metronome'),
      icon: Timer,
    },
  ];

  return (
    <aside
      className={`h-full shrink-0 flex flex-col bg-[#0a0d15] border-r border-slate-800/80 select-none transition-all duration-200 z-20 ${
        isExpanded ? 'w-56 sm:w-60' : 'w-[56px]'
      }`}
    >
      {/* Top Column Control Header: Brand (only when expanded) + Universal Collapse/Expand Button */}
      <div className="h-12 flex items-center justify-between px-2 border-b border-slate-800/80 shrink-0 bg-[#0d121c]">
        {isExpanded && (
          <div className="flex items-center gap-2 min-w-0 pl-1">
            <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center shrink-0 shadow">
              <Radio className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-black text-xs tracking-wide text-white truncate">
              TREMBITA
            </span>
          </div>
        )}

        <button
          onClick={onToggleExpand}
          title={
            isExpanded
              ? language === 'ru'
                ? 'Свернуть меню'
                : 'Згорнути меню'
              : language === 'ru'
              ? 'Развернуть меню'
              : 'Розгорнути меню'
          }
          className={`pad-3d w-9 h-8 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center shrink-0 ${
            !isExpanded ? 'mx-auto' : ''
          }`}
        >
          {isExpanded ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
      </div>

      {/* Independently Scrollable Navigation Stack (Sections + Track Library only — zero duplicates!) */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-1.5 py-2.5 space-y-2 scrollbar-thin scrollbar-thumb-slate-800">
        {isExpanded && (
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-1.5">
            {t('sidebar_sections')}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onViewChange(item.id)}
                className={`pad-3d w-full flex items-center gap-2.5 px-2 py-2 rounded-xl text-xs font-bold border min-h-[42px] touch-manipulation ${
                  isExpanded ? 'justify-start' : 'justify-center'
                } ${
                  isActive
                    ? 'btn-active-orange'
                    : 'bg-slate-900/75 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
                title={item.label}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {isExpanded && (
                  <div className="flex-1 text-left flex items-center justify-between min-w-0">
                    <span className="truncate">{item.label}</span>
                    {item.badge && (
                      <span
                        className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded shrink-0 ${
                          isActive ? 'bg-black/25 text-white' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Track Library & Source Code (Sidebar Tools) */}
        <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
          <button
            onClick={onOpenLibrary}
            className={`pad-3d w-full flex items-center gap-2.5 px-2 py-2 rounded-xl text-xs font-bold border bg-slate-900/75 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white min-h-[42px] touch-manipulation ${
              isExpanded ? 'justify-start' : 'justify-center'
            }`}
            title={t('song_library')}
          >
            <Library className="w-4 h-4 shrink-0 text-cyan-400" />
            {isExpanded && <span className="truncate flex-1 text-left">{t('song_library')}</span>}
          </button>

          <button
            onClick={onOpenBackendModal}
            className={`pad-3d w-full flex items-center gap-2.5 px-2 py-2 rounded-xl text-xs font-bold border bg-slate-900/75 border-amber-500/30 text-amber-300 hover:bg-slate-800 hover:text-white min-h-[42px] touch-manipulation ${
              isExpanded ? 'justify-start' : 'justify-center'
            }`}
            title={language === 'ru' ? 'Исходный код / Скачать ZIP' : 'Вихідний код / Завантажити ZIP'}
          >
            <Code2 className="w-4 h-4 shrink-0 text-amber-400" />
            {isExpanded && (
              <span className="truncate flex-1 text-left">
                {language === 'en' ? 'Code' : 'Код'}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Bottom Language Switcher inside Sidebar */}
      <div className="p-1.5 border-t border-slate-800/80 bg-[#0d121c] shrink-0">
        {isExpanded ? (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <Globe2 className="w-3 h-3 text-slate-400" />
              <span>
                {language === 'ru'
                  ? 'Язык'
                  : language === 'pl'
                  ? 'Język'
                  : language === 'en'
                  ? 'Language'
                  : 'Мова'}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1 bg-slate-900 border border-slate-800 rounded-xl p-1 text-[10px] font-mono">
              {languages.map((l) => (
                <button
                  key={l.code}
                  onClick={() => onLanguageChange(l.code)}
                  className={`py-1.5 rounded-lg font-extrabold border transition-colors ${
                    language === l.code
                      ? 'btn-active-orange'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <button
            onClick={() => {
              const idx = languages.findIndex((l) => l.code === language);
              const next = languages[(idx + 1) % languages.length];
              onLanguageChange(next.code);
            }}
            className="pad-3d w-full py-2 rounded-xl bg-slate-900 border border-slate-800 text-orange-300 hover:text-white text-[10px] font-mono font-extrabold flex items-center justify-center touch-manipulation"
            title="Мова / Язык / Language"
          >
            {language.toUpperCase()}
          </button>
        )}
      </div>
    </aside>
  );
};
