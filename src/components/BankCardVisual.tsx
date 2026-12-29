import { Wifi } from 'lucide-react';
import type { CardStatus, CardTier, Currency } from '../../shared/types.ts';
import { formatMoney } from '../../shared/validation.ts';
import { NexusLogo } from './NexusLogo.tsx';

interface BankCardVisualProps {
  tier: CardTier;
  holderName: string;
  maskedNumber: string;
  fullNumber?: string;
  expiry: string;
  cvv: string;
  balance?: number;
  currency?: Currency;
  status?: CardStatus;
  revealed?: boolean;
  compact?: boolean;
}

const TIER_STYLES: Record<CardTier, { bg: string; label: string; accent: string }> = {
  premium: {
    bg: 'bg-gradient-to-br from-[#071A33] via-[#102B4C] to-[#051224]',
    label: 'NEXUS Premium',
    accent: 'text-[#FF8A00]',
  },
  classic: {
    bg: 'bg-gradient-to-br from-[#102B4C] via-[#173A63] to-[#0A1E36]',
    label: 'NEXUS Classic',
    accent: 'text-slate-200',
  },
  virtual: {
    bg: 'bg-gradient-to-br from-[#0B1E38] via-[#162C4B] to-[#2B1910]',
    label: 'NEXUS Virtual',
    accent: 'text-[#FF6B00]',
  },
};

export function BankCardVisual({
  tier,
  holderName,
  maskedNumber,
  fullNumber,
  expiry,
  cvv,
  balance,
  currency = 'EUR',
  status = 'active',
  revealed = false,
  compact = false,
}: BankCardVisualProps) {
  const style = TIER_STYLES[tier];
  const isLocked = status === 'blocked' || status === 'inactive';

  return (
    <div
      className={`relative w-full aspect-[1.586/1] rounded-2xl overflow-hidden text-white select-none border border-white/10 shadow-xl transition-transform duration-200 ${style.bg} ${
        isLocked ? 'opacity-75 grayscale-[35%]' : ''
      } ${compact ? 'p-5' : 'p-6 sm:p-7'}`}
    >
      {/* Subtle geometric accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-[#FF6B00]/18 blur-3xl"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 260 160"
        className="pointer-events-none absolute right-0 bottom-0 w-44 h-36 opacity-[0.09]"
        fill="none"
      >
        <path d="M20 140L110 20L155 95L220 10L250 140" stroke="#FF8A00" strokeWidth="2.5" />
        <circle cx="110" cy="20" r="5" fill="#FF8A00" />
        <circle cx="155" cy="95" r="5" fill="#FFFFFF" />
        <circle cx="220" cy="10" r="5" fill="#FF6B00" />
      </svg>

      <div className="relative z-10 flex flex-col justify-between h-full">
        <div className="flex items-start justify-between gap-2">
          <div>
            <NexusLogo tone="dark" size="sm" />
            <p className={`mt-1 text-xs font-medium tracking-wide ${style.accent}`}>
              {style.label} · Démo
            </p>
          </div>
          <div className="flex items-center gap-2 text-white/75">
            {status !== 'active' && (
              <span className="text-xs font-medium text-[#FF8A00]">
                {status === 'blocked' ? 'Bloquée' : 'Inactive'}
              </span>
            )}
            <Wifi className="w-5 h-5 rotate-90" aria-hidden="true" />
          </div>
        </div>

        <div className="space-y-2">
          {/* Chip motif */}
          <div className="flex items-center justify-between">
            <div className="w-10 h-7 rounded-md border border-amber-200/40 bg-gradient-to-br from-amber-100/30 to-amber-400/15" />
            {typeof balance === 'number' && (
              <div className="text-right">
                <span className="block text-[11px] text-white/60">Solde démo carte</span>
                <span className="font-mono text-sm sm:text-base font-semibold tabular-nums">
                  {formatMoney(balance, currency)}
                </span>
              </div>
            )}
          </div>

          <p className="font-mono text-base sm:text-lg tracking-[0.14em] tabular-nums text-white/95">
            {revealed && fullNumber ? fullNumber : maskedNumber}
          </p>
        </div>

        <div className="flex items-end justify-between gap-4 text-xs">
          <div className="min-w-0">
            <span className="block text-[10px] text-white/55 tracking-wide">Titulaire</span>
            <span className="font-medium tracking-wider truncate block">{holderName}</span>
          </div>
          <div className="flex items-center gap-5 shrink-0 font-mono tabular-nums">
            <div>
              <span className="block text-[10px] font-sans text-white/55">Exp.</span>
              <span>{expiry}</span>
            </div>
            <div>
              <span className="block text-[10px] font-sans text-white/55">CVV</span>
              <span>{revealed ? cvv : '•••'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
