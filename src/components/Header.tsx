import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Check, Share2 } from 'lucide-react';

interface HeaderProps {
  user: User | null;
  isAdmin: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenNominate: () => void;
}

function getShareableUrl(): string {
  try {
    const url = new URL(window.location.href);
    if (url.hostname.startsWith('ais-dev-')) {
      url.hostname = url.hostname.replace(/^ais-dev-/, 'ais-pre-');
    }
    return `${url.origin}${url.pathname === '/' ? '' : url.pathname}`;
  } catch {
    return window.location.href;
  }
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below if Clipboard API is restricted
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function Header({
  user,
  isAdmin,
  onSignIn,
  onSignOut,
  onOpenNominate,
}: HeaderProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const shortName = user?.displayName?.split(' ')[0] || 'Account';

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleShareClick = async () => {
    const shareUrl = getShareableUrl();
    const success = await copyTextToClipboard(shareUrl);
    if (!success) return;
    setCopied(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
    }, 2500);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#09090B]/95 backdrop-blur-md border-b border-white/[0.08]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3 sm:gap-6">
        <a
          href="#top"
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3B82F6]"
        >
          AOTY 2026
        </a>

        <nav
          aria-label="Navigazione principale"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-400"
        >
          <a
            href="#classifica"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Classifica
          </a>
          <a
            href="#commenti"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Commenti
          </a>
          <a
            href="#criteri"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Criteri
          </a>
          <a
            href="#statistiche"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Numeri
          </a>
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleShareClick()}
            aria-label="Condividi classifica"
            data-testid="share-leaderboard-btn"
            className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6] ${
              copied
                ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300'
                : 'border-white/15 bg-[#1A1A22] text-zinc-200 hover:border-white/30 hover:text-white'
            }`}
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Share2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden sm:inline" aria-live="polite">
              {copied ? 'Link copiato!' : 'Condividi classifica'}
            </span>
            <span className="sm:hidden" aria-live="polite">
              {copied ? 'Copiato!' : 'Condividi'}
            </span>
          </button>

          {isAdmin ? (
            <button
              type="button"
              onClick={onOpenNominate}
              className="px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
            >
              Pubblica album
            </button>
          ) : user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="px-3.5 sm:px-4 py-2 text-xs font-semibold text-zinc-200 bg-[#1A1A22] border border-white/15 hover:border-white/30 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
            >
              Esci ({shortName})
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
            >
              Accedi con Google
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
