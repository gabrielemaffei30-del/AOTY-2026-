import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Errore imprevisto durante la connessione ai dati.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let displayMessage =
        'Si è verificato un problema temporaneo con il database o i permessi di accesso.';

      try {
        const parsed = JSON.parse(this.state.errorMessage) as { error?: string };
        if (parsed.error && parsed.error.toLowerCase().includes('quota exceeded')) {
          displayMessage =
            'Limite giornaliero gratuito di Firestore raggiunto. La quota si ripristinerà domani.';
        }
      } catch {
        // Non-JSON error message
      }

      return (
        <div className="min-h-screen bg-[#09090B] text-zinc-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#121217] border border-white/10 rounded-2xl p-6 text-center">
            <h1 className="font-display text-xl font-bold text-white">
              Errore di caricamento
            </h1>
            <p className="mt-2 text-sm text-zinc-400">{displayMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 px-4 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg cursor-pointer"
            >
              Ricarica pagina
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
