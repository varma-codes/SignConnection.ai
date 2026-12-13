interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export function Logo({ size = 'md', showTagline = false }: LogoProps) {
  const iconDims =
    size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  const titleSize =
    size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <div className="inline-flex items-center gap-3">
      <div
        className={`${iconDims} flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 to-teal-600 shadow-sm`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 64 64" className="h-full w-full p-1" fill="none">
          <path
            d="M21 34V19a2.6 2.6 0 0 1 5.2 0v11m0-12v-3a2.6 2.6 0 0 1 5.2 0v15m0-12a2.6 2.6 0 0 1 5.2 0v14m0-9a2.6 2.6 0 0 1 5.2 0v13c0 7.6-5.2 13.2-12.2 13.2-5.2 0-9.6-3-11.5-7.6l-2.6-6.2a2.5 2.5 0 0 1 4.5-2.1L21 34Z"
            stroke="#ffffff"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M47 20c2.6 2.7 4 6.2 4 10s-1.4 7.3-4 10"
            stroke="#99f6e4"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M52.5 15c3.8 4 5.8 9.2 5.8 15s-2 11-5.8 15"
            stroke="#bae6fd"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div className="leading-tight">
        <span className={`${titleSize} block font-bold tracking-tight text-slate-900`}>
          AI <span className="text-sky-700">Gesture</span>
          <span className="text-teal-700">Talk</span>
        </span>
        {showTagline && (
          <span className="gt-text-muted block text-xs font-medium text-slate-600">
            Your Hands. Your Voice. Your Communication.
          </span>
        )}
      </div>
    </div>
  );
}
