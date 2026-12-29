import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed && typeof parsed.error === 'string') {
        readable = parsed.error;
      }
    } catch {
      // Keep original message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application Error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#F6F6F3] text-[#111214]">
          <div className="kodra-card-obsidian max-w-[460px] w-full p-7 text-center">
            <div className="mx-auto w-10 h-10 rounded-[10px] bg-[#B83A2D]/20 border border-[#E07C72]/40 flex items-center justify-center text-[#F29B92]">
              <AlertCircle className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <h1 className="mt-4 text-[1.25rem] font-semibold tracking-[-0.02em] text-white">
              Something went wrong
            </h1>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[#C2C6CE]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 kodra-btn kodra-btn-pro w-full"
            >
              <RotateCcw className="w-4 h-4" strokeWidth={1.75} />
              Reload KODRA
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
