import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected workspace error.',
    };
  }

  override componentDidCatch(_error: Error, _errorInfo: React.ErrorInfo): void {
    // Error captured in state for clean user recovery UI
  }

  handleReload = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  override render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-[#5B21B6] dark:bg-violet-950 dark:text-violet-300">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display text-xs font-extrabold tracking-wider text-[#5B21B6] dark:text-violet-400">
                  SMART ASSETZ
                </div>
                <h1 className="text-base font-bold text-slate-900 dark:text-white">
                  Workspace Session Interrupted
                </h1>
              </div>
            </div>

            <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
              A module needed to refresh after a connection change. Reload to continue seamlessly.
            </p>
            {this.state.errorMessage && (
              <p className="mt-2 rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {this.state.errorMessage}
              </p>
            )}

            <button
              type="button"
              onClick={this.handleReload}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#5B21B6] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-800"
            >
              <RefreshCw className="h-4 w-4" />
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
