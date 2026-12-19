import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Gen yon erè ki rive nan aplikasyon an.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#090710] text-[#F4F0F7] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#120E1D] border border-white/10 rounded-xl p-8 space-y-5">
            <h1 className="font-display text-3xl text-white">CUPIDON — Erè Sistèm</h1>
            <p className="text-sm text-[#A197B0] leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#FF2E7E] hover:bg-[#e62570] text-white text-sm font-medium rounded-lg transition-colors"
            >
              Rechaje Aplikasyon an
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
