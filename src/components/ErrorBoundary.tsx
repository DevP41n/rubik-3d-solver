import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode | ((error: Error, reset: () => void) => React.ReactNode);
  onError?: (error: Error, info: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    this.props.onError?.(error, info);
    if (typeof console !== 'undefined') {
      console.error('[ErrorBoundary]', error, info);
    }
  }

  private handleReset = (): void => {
    this.setState({ error: null });
  };

  render(): React.ReactNode {
    const { error } = this.state;
    if (error) {
      if (typeof this.props.fallback === 'function') {
        return this.props.fallback(error, this.handleReset);
      }
      if (this.props.fallback !== undefined) {
        return this.props.fallback;
      }
      return null;
    }
    return this.props.children;
  }
}

export const AppErrorBoundary: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ErrorBoundary
    fallback={(error, reset) => (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#0b0d12] text-[#f5f5f7]">
        <div className="max-w-md w-full rounded-2xl border border-white/15 bg-[#12151c] p-6 space-y-4 shadow-xl">
          <div className="space-y-1">
            <h1 className="text-base font-bold text-white">
              Không thể hiển thị giao diện / Unable to render UI
            </h1>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Ứng dụng gặp lỗi khởi tạo trên trình duyệt này. Bạn có thể thử tải lại hoặc xóa dữ liệu lưu cục bộ.
            </p>
          </div>
          <pre className="text-[11px] font-mono text-rose-300 bg-black/40 border border-rose-500/30 rounded-lg p-3 overflow-auto max-h-32 whitespace-pre-wrap break-words">
            {error.message || String(error)}
          </pre>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                reset();
                window.location.reload();
              }}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0A84FF] hover:bg-[#2997FF] text-white cursor-pointer"
            >
              Tải lại trang
            </button>
            <button
              type="button"
              onClick={() => {
                try {
                  window.localStorage.clear();
                } catch {
                  // Ignore storage restrictions
                }
                window.location.reload();
              }}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/15 text-zinc-200 cursor-pointer"
            >
              Reset cài đặt &amp; tải lại
            </button>
          </div>
        </div>
      </div>
    )}
  >
    {children}
  </ErrorBoundary>
);
