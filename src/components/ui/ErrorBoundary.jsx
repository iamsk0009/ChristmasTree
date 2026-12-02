import { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

/**
 * Top-level reusable React Error Boundary to catch unexpected rendering
 * or WebGL/route failures without crashing the entire application blank.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[ErrorBoundary] Uncaught rendering error:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex min-h-dvh flex-col items-center justify-center bg-[#041418] px-4 text-center text-[#F7F3E9]">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D6AD43]/30 bg-[#071C16]">
            <AlertTriangle className="h-7 w-7 text-[#D6AD43]" />
          </div>
          <h1 className="font-editorial text-2xl font-semibold">
            Something went wrong
          </h1>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-[#8BA399]">
            An unexpected error occurred while rendering this view. You can try
            recovering or reload the page.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleRetry}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F7F3E9]/20 px-4 py-2 text-xs font-medium text-[#F7F3E9] transition-colors hover:border-[#D6AD43]/50"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D6AD43] px-4 py-2 text-xs font-semibold text-[#061812] transition-colors hover:bg-[#E7C66E]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
