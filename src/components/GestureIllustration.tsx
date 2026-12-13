import type { GestureId } from '../types/gesture';

interface GestureIllustrationProps {
  gestureId: GestureId;
  className?: string;
}

export function GestureIllustration({
  gestureId,
  className = 'h-32 w-32',
}: GestureIllustrationProps) {
  switch (gestureId) {
    case 'thumbs_up':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#EFF6FF" stroke="#BAE6FD" strokeWidth="2" />
          {/* Upward arrow hint */}
          <path d="M67 22v-8m0 0-5 5m5-5 5 5" stroke="#0D9488" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          {/* Thumb */}
          <path d="M62 63V37a7 7 0 0 1 14 0v22h17a9 9 0 0 1 8.8 10.9l-4.2 21A10 10 0 0 1 87.8 99H54a8 8 0 0 1-8-8V69a6 6 0 0 1 6-6h10Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="3" strokeLinejoin="round" />
          {/* Curled fingers */}
          <path d="M76 68h19M76 78h18M76 88h15" stroke="#0284C7" strokeWidth="2.6" strokeLinecap="round" />
          {/* Cuff */}
          <rect x="34" y="65" width="12" height="32" rx="4" fill="#0D9488" />
          {/* Key landmarks */}
          <circle cx="69" cy="36" r="3.5" fill="#14B8A6" />
          <circle cx="69" cy="52" r="3" fill="#0284C7" />
        </svg>
      );

    case 'thumbs_down':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#FFF1F2" stroke="#FECDD3" strokeWidth="2" />
          {/* Downward arrow hint */}
          <path d="M67 116v8m0 0-5-5m5 5 5-5" stroke="#E11D48" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          {/* Thumb pointing down */}
          <path d="M62 77v26a7 7 0 0 0 14 0V81h17a9 9 0 0 0 8.8-10.9l-4.2-21A10 10 0 0 0 87.8 41H54a8 8 0 0 0-8 8v22a6 6 0 0 0 6 6h10Z" fill="#FFFFFF" stroke="#E11D48" strokeWidth="3" strokeLinejoin="round" />
          <path d="M76 72h19M76 62h18M76 52h15" stroke="#E11D48" strokeWidth="2.6" strokeLinecap="round" />
          <rect x="34" y="43" width="12" height="32" rx="4" fill="#FB7185" />
          <circle cx="69" cy="103" r="3.5" fill="#E11D48" />
        </svg>
      );

    case 'open_palm':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#FFFBEB" stroke="#FDE68A" strokeWidth="2" />
          {/* Stationary hold brackets */}
          <path d="M26 52v32M114 52v32" stroke="#D97706" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="4 4" />
          {/* Open hand */}
          <path
            d="M46 72V44a5 5 0 0 1 10 0v22V32a5 5 0 0 1 10 0v33V28a5 5 0 0 1 10 0v37V36a5 5 0 0 1 10 0v42l7-9a5 5 0 0 1 8 6l-12 23c-3 6-9 10-16 10H61c-9 0-15-7-15-16V72Z"
            fill="#FFFFFF"
            stroke="#0284C7"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="51" cy="43" r="3" fill="#0D9488" />
          <circle cx="61" cy="31" r="3" fill="#0D9488" />
          <circle cx="71" cy="27" r="3" fill="#0D9488" />
          <circle cx="81" cy="35" r="3" fill="#0D9488" />
          <circle cx="96" cy="72" r="3" fill="#0D9488" />
        </svg>
      );

    case 'ok_sign':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#F0FDFA" stroke="#99F6E4" strokeWidth="2" />
          {/* 3 extended fingers */}
          <path
            d="M52 68V35a5 5 0 0 1 10 0v30V28a5 5 0 0 1 10 0v36V36a5 5 0 0 1 10 0v50c0 12-8 21-19 21h-8c-10 0-17-7-17-17V77"
            fill="#FFFFFF"
            stroke="#0D9488"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* OK Circle (index + thumb) */}
          <circle cx="82" cy="76" r="14" fill="#CCFBF1" stroke="#0284C7" strokeWidth="3.2" />
          <circle cx="82" cy="76" r="6" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2.4" />
          {/* Tip contact dot */}
          <circle cx="72" cy="67" r="3.5" fill="#0D9488" />
        </svg>
      );

    case 'raised_hand':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#EFF6FF" stroke="#7DD3FC" strokeWidth="2" />
          {/* Waving arcs left & right */}
          <path d="M24 44c-4 10-4 22 0 32M32 49c-3 7-3 15 0 22" stroke="#0284C7" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M116 44c4 10 4 22 0 32M108 49c3 7 3 15 0 22" stroke="#0D9488" strokeWidth="2.6" strokeLinecap="round" />
          {/* Slightly tilted waving hand */}
          <g transform="rotate(-7 70 78)">
            <path
              d="M46 72V44a5 5 0 0 1 10 0v22V32a5 5 0 0 1 10 0v33V28a5 5 0 0 1 10 0v37V36a5 5 0 0 1 10 0v42l7-9a5 5 0 0 1 8 6l-12 23c-3 6-9 10-16 10H61c-9 0-15-7-15-16V72Z"
              fill="#FFFFFF"
              stroke="#0284C7"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </g>
          {/* Side-to-side motion arrow */}
          <path d="M52 21h36m-36 0 6-4m-6 4 6 4m30-4-6-4m6 4-6 4" stroke="#0D9488" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'shaka':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#EEF2FF" stroke="#C7D2FE" strokeWidth="2" />
          {/* Shaka thumb + pinky extended, middle 3 folded */}
          <path
            d="M46 66 28 48a5.5 5.5 0 0 1 8-8l20 19h28l18-21a5 5 0 0 1 8 6.5L92 71v17c0 11-8 19-19 19H57c-9 0-16-7-16-16V76l5-10Z"
            fill="#FFFFFF"
            stroke="#4F46E5"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Three folded middle fingers */}
          <rect x="57" y="56" width="10" height="18" rx="4" fill="#E0E7FF" stroke="#4F46E5" strokeWidth="2.2" />
          <rect x="67" y="56" width="10" height="18" rx="4" fill="#E0E7FF" stroke="#4F46E5" strokeWidth="2.2" />
          <rect x="77" y="56" width="10" height="18" rx="4" fill="#E0E7FF" stroke="#4F46E5" strokeWidth="2.2" />
          <circle cx="31" cy="43" r="3.5" fill="#0D9488" />
          <circle cx="107" cy="41" r="3.5" fill="#0D9488" />
        </svg>
      );

    case 'index_up':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#ECFEFF" stroke="#A5F3FC" strokeWidth="2" />
          {/* Index finger extended upward */}
          <path
            d="M55 62V27a6 6 0 0 1 12 0v36h25a7 7 0 0 1 7 7v18c0 12-9 20-21 20H59c-10 0-17-7-17-17V72a10 10 0 0 1 13-10Z"
            fill="#FFFFFF"
            stroke="#0284C7"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Curled fingers */}
          <rect x="67" y="61" width="10" height="18" rx="4" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.2" />
          <rect x="77" y="63" width="10" height="16" rx="4" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.2" />
          <rect x="87" y="66" width="9" height="14" rx="4" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.2" />
          {/* Tucked thumb */}
          <path d="M51 74h19" stroke="#0D9488" strokeWidth="4" strokeLinecap="round" />
          <circle cx="61" cy="26" r="3.5" fill="#0D9488" />
        </svg>
      );

    case 'closed_fist':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#F5F3FF" stroke="#DDD6FE" strokeWidth="2" />
          {/* Fist body */}
          <rect x="40" y="48" width="60" height="52" rx="18" fill="#FFFFFF" stroke="#6D28D9" strokeWidth="3" />
          {/* Four folded finger segments */}
          <path d="M55 48v24M70 48v24M85 48v24" stroke="#6D28D9" strokeWidth="2.4" strokeLinecap="round" />
          {/* Thumb tucked horizontally across front */}
          <rect x="46" y="70" width="38" height="13" rx="6.5" fill="#EDE9FE" stroke="#0D9488" strokeWidth="2.6" />
          <circle cx="80" cy="76" r="3" fill="#0D9488" />
        </svg>
      );
  }
}

export function HeroGestureIllustration() {
  return (
    <div className="gt-card relative overflow-hidden rounded-3xl border border-sky-200/80 bg-gradient-to-br from-white via-sky-50/70 to-teal-50/70 p-6 shadow-xl sm:p-8">
      <div className="mb-4 flex items-center justify-between">
        <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
          <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
          On-Device AI Tracking
        </span>
        <span className="text-xs font-medium text-slate-500">21 Landmarks • 0ms Cloud Delay</span>
      </div>

      <svg
        viewBox="0 0 440 280"
        className="w-full"
        role="img"
        aria-label="Illustration showing a hand with AI landmark nodes transforming into text message Yes everything is okay, thumbs up symbol, and spoken voice audio wave"
      >
        {/* Left Camera Frame */}
        <rect x="12" y="18" width="190" height="236" rx="22" fill="#0F172A" />
        <rect x="22" y="28" width="170" height="216" rx="14" fill="#1E293B" />
        {/* Corner viewfinders */}
        <path d="M36 52V40h12M166 40h12v12M36 220v12h12M166 232h12v-12" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />

        {/* Hand silhouette inside camera */}
        <path
          d="M96 132V74a10 10 0 0 1 20 0v42h24a12 12 0 0 1 11.7 14.5l-5.8 30A14 14 0 0 1 132.2 172H86a11 11 0 0 1-11-11v-20a9 9 0 0 1 9-9h12Z"
          fill="#334155"
          stroke="#38BDF8"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Landmark skeleton overlay */}
        <path
          d="M106 160 L106 112 L106 76 M106 160 L132 152 L144 134 M106 144 L138 140"
          stroke="#2DD4BF"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="106" cy="76" r="4.5" fill="#FFFFFF" stroke="#0D9488" strokeWidth="2" />
        <circle cx="106" cy="112" r="4" fill="#38BDF8" />
        <circle cx="106" cy="160" r="4.5" fill="#38BDF8" />
        <circle cx="132" cy="152" r="4" fill="#2DD4BF" />
        <circle cx="144" cy="134" r="4" fill="#FFFFFF" stroke="#0D9488" strokeWidth="2" />
        <circle cx="138" cy="140" r="4" fill="#2DD4BF" />

        {/* Data flow connector */}
        <path d="M210 136h38" stroke="#0284C7" strokeWidth="3" strokeDasharray="6 4" strokeLinecap="round" />
        <path d="M242 130l8 6-8 6" stroke="#0284C7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

        {/* Right Output Cards */}
        {/* Card 1: Symbol & Message */}
        <rect x="256" y="28" width="172" height="114" rx="18" fill="#FFFFFF" stroke="#BAE6FD" strokeWidth="2" />
        <rect x="270" y="42" width="44" height="44" rx="12" fill="#E0F2FE" />
        <text x="292" y="72" textAnchor="middle" fontSize="24">👍</text>
        <text x="326" y="58" fontSize="11" fontWeight="700" fill="#0369A1">THUMBS UP</text>
        <text x="326" y="75" fontSize="10" fontWeight="600" fill="#0D9488">96% Confidence</text>
        <text x="270" y="108" fontSize="14" fontWeight="700" fill="#0F172A">&ldquo;Yes, everything</text>
        <text x="270" y="126" fontSize="14" fontWeight="700" fill="#0F172A">is okay.&rdquo;</text>

        {/* Card 2: Spoken Voice Output */}
        <rect x="256" y="156" width="172" height="88" rx="18" fill="#0284C7" />
        <text x="274" y="182" fontSize="11" fontWeight="700" fill="#BAE6FD">ENGLISH VOICE OUTPUT</text>
        {/* Audio waveform bars */}
        <rect x="274" y="204" width="6" height="16" rx="3" fill="#FFFFFF" />
        <rect x="286" y="196" width="6" height="32" rx="3" fill="#99F6E4" />
        <rect x="298" y="200" width="6" height="24" rx="3" fill="#FFFFFF" />
        <rect x="310" y="192" width="6" height="40" rx="3" fill="#99F6E4" />
        <rect x="322" y="198" width="6" height="28" rx="3" fill="#FFFFFF" />
        <rect x="334" y="204" width="6" height="16" rx="3" fill="#99F6E4" />
        <text x="352" y="216" fontSize="12" fontWeight="700" fill="#FFFFFF">Speaking...</text>
      </svg>
    </div>
  );
}
