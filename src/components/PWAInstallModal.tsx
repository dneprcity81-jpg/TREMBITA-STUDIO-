import React from 'react';
import { Smartphone, X, Download, Share2, Check } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isIOS, install } = usePWAInstall();

  if (!isOpen) return null;

  const handleInstall = async () => {
    if (isInstallable) {
      await install();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-[#0f1422] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-bold text-white">Установка для Android & iOS</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-cyan-950/40 border border-cyan-800/60">
            <div className="w-10 h-10 rounded-lg bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-cyan-200">Полноэкранное PWA приложение</h3>
              <p className="text-[11px] text-slate-400">
                Запускается автономно на смартфоне с плавными сенсорными ползунками и быстрым доступом.
              </p>
            </div>
          </div>

          {/* Android Chrome Instructions */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Инструкция для Android (Chrome / Samsung Internet):
            </h4>
            <div className="space-y-1.5 text-xs text-slate-300 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
              <div className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-slate-800 text-cyan-400 flex items-center justify-center font-bold text-[10px] shrink-0">1</span>
                <span>В браузере Chrome нажмите меню <strong>«три точки» (⋮)</strong> в верхнем правом углу.</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-slate-800 text-cyan-400 flex items-center justify-center font-bold text-[10px] shrink-0">2</span>
                <span>Выберите пункт <strong>«Установить приложение»</strong> или <strong>«Добавить на главный экран»</strong>.</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-slate-800 text-cyan-400 flex items-center justify-center font-bold text-[10px] shrink-0">3</span>
                <span>Иконка TREMBITA появится на рабочем столе смартфона!</span>
              </div>
            </div>
          </div>

          {/* iOS Safari Instructions */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Инструкция для iPhone / iPad (Safari):
            </h4>
            <div className="space-y-1.5 text-xs text-slate-300 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
              <div className="flex items-start gap-2">
                <Share2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <span>Нажмите кнопку <strong>«Поделиться»</strong> (значок со стрелкой) в нижней панели Safari.</span>
              </div>
              <div className="flex items-start gap-2">
                <Check className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <span>Прокрутите вниз и выберите <strong>«На экран "Домой"»</strong>.</span>
              </div>
            </div>
          </div>

          {/* Direct Install Button if supported by browser */}
          {isInstallable && (
            <button
              onClick={handleInstall}
              className="w-full py-2.5 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 transition active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>Установить прямо сейчас</span>
            </button>
          )}

          <button
            onClick={onClose}
            className="w-full py-2 text-xs font-medium text-slate-400 hover:text-white transition text-center"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
};
