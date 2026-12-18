import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] de-canvas de-hero-mesh flex items-center justify-center p-4">
          <div className="max-w-md w-full de-modal border rounded-3xl p-7 text-center space-y-5">
            <div className="w-14 h-14 bg-red-500/12 border border-red-500/25 text-red-500 rounded-2xl flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
                Something went wrong
              </h2>
              <p className="text-[var(--text-secondary)] text-sm leading-relaxed">
                An unexpected error interrupted this screen. Reload below to safely resume where you left off.
              </p>
            </div>
            <button
              onClick={() => {
                this.setState({ hasError: false });
                window.location.reload();
              }}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 de-bg-accent font-semibold py-3 px-4 rounded-xl text-sm cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
