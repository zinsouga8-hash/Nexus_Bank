interface NexusLogoProps {
  variant?: 'full' | 'mark';
  tone?: 'dark' | 'light' | 'auto';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function NexusLogo({
  variant = 'full',
  tone = 'auto',
  size = 'md',
  className = '',
}: NexusLogoProps) {
  const markSize = size === 'sm' ? 28 : size === 'lg' ? 40 : 34;
  const wordClass =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  const primaryText =
    tone === 'dark'
      ? 'text-white'
      : tone === 'light'
      ? 'text-[#071A33]'
      : 'text-[#071A33] dark:text-white';

  const markStroke =
    tone === 'dark'
      ? '#FFFFFF'
      : tone === 'light'
      ? '#071A33'
      : 'currentColor';

  const markBg =
    tone === 'dark'
      ? '#102B4C'
      : tone === 'light'
      ? '#071A33'
      : '#071A33';

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 whitespace-nowrap select-none ${className}`}>
      <svg
        width={markSize}
        height={markSize}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="16" fill={markBg} />
        <path
          d="M17 47V17L29.5 31.5V17"
          stroke={tone === 'light' ? '#FFFFFF' : tone === 'dark' ? '#FFFFFF' : markStroke === 'currentColor' ? '#FFFFFF' : markStroke}
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M34.5 47V32.5L47 47V17"
          stroke="#FF6B00"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="32" cy="32" r="3.4" fill="#FF8A00" />
      </svg>
      {variant === 'full' && (
        <span className={`font-display font-bold tracking-[0.04em] ${wordClass} ${primaryText}`}>
          NEXUS <span className="text-[#FF6B00]">BANK</span>
        </span>
      )}
    </span>
  );
}
