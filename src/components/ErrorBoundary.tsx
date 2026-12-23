import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let message = 'Something went wrong while loading Luna Lab Music.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) message = parsed.error;
    } catch {
      if (error.message) message = error.message;
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Luna Lab Music boundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F5F7] dark:bg-black text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-8 space-y-5 shadow-sm">
            <div className="flex items-center gap-3 text-[#FA243C]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <h1 className="text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">Unable to load view</h1>
            </div>
            <p className="text-sm text-[#6E6E73] dark:text-[#98989D] leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#FA243C] text-white rounded-xl hover:bg-[#E01831] transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              Reload app
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
