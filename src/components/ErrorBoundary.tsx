import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Сталася неочікувана помилка під час роботи зі звуком.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('TREMBITA ErrorBoundary caught:', error, info);
  }

  handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#080b11] text-slate-100 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#0e1422] border border-orange-500/40 rounded-2xl p-6 shadow-2xl flex flex-col items-center text-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-orange-500/15 border border-orange-500/40 flex items-center justify-center text-orange-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white mb-1">
                TREMBITA — відновлення сесії
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed break-words">
                {this.state.errorMessage}
              </p>
            </div>
            <div className="flex items-center gap-2.5 w-full">
              <button
                onClick={this.handleRecover}
                className="pad-3d flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Продовжити</span>
              </button>
              <button
                onClick={() => window.location.reload()}
                className="pad-3d py-2.5 px-4 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 hover:text-white text-xs font-bold"
              >
                Оновити
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
