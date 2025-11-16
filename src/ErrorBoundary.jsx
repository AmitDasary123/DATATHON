import React from 'react';
import { Activity } from 'lucide-react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f5f5f7] flex items-center justify-center p-4">
          <div className="apple-card max-w-md w-full">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-[#ff3b30] bg-opacity-10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Activity className="w-8 h-8 text-[#ff3b30]" />
              </div>
              <h2 className="text-[22px] font-semibold text-black mb-2" style={{ letterSpacing: '-0.02em' }}>
                Something Went Wrong
              </h2>
              <p className="text-[15px] text-[#8e8e93] mb-4">
                {this.state.error?.message || 'An unexpected error occurred'}
              </p>
              <button
                onClick={() => window.location.reload()}
                className="apple-button w-full flex items-center justify-center gap-2 mt-4"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;

