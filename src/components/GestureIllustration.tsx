import type { GestureId } from '../types/gesture';

interface GestureIllustrationProps {
  gestureId: GestureId;
  illustrationId?: string;
  customIllustrationUrl?: string;
  symbol?: string;
  className?: string;
}

function GenericGestureBadge({
  symbol = '🖐️',
  className,
  bg = '#EFF6FF',
  stroke = '#7DD3FC',
  label,
}: {
  symbol?: string;
  className: string;
  bg?: string;
  stroke?: string;
  label?: string;
}) {
  return (
    <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
      <circle cx="70" cy="70" r="62" fill={bg} stroke={stroke} strokeWidth="2.4" />
      <circle cx="70" cy="70" r="46" fill="#FFFFFF" stroke={stroke} strokeWidth="1.5" strokeDasharray="4 3" />
      <text x="70" y="80" textAnchor="middle" fontSize="40">
        {symbol}
      </text>
      {label && (
        <text x="70" y="109" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0369A1">
          {label}
        </text>
      )}
    </svg>
  );
}

export function GestureIllustration({
  gestureId,
  illustrationId,
  customIllustrationUrl,
  symbol,
  className = 'h-32 w-32',
}: GestureIllustrationProps) {
  if (customIllustrationUrl) {
    return (
      <div
        className={`flex items-center justify-center overflow-hidden rounded-full border-2 border-sky-200 bg-sky-50 ${className}`}
      >
        <img
          src={customIllustrationUrl}
          alt=""
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  const key = illustrationId || gestureId;

  switch (key) {
    case 'thumbs_up':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#EFF6FF" stroke="#BAE6FD" strokeWidth="2" />
          <path d="M67 22v-8m0 0-5 5m5-5 5 5" stroke="#0D9488" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M62 63V37a7 7 0 0 1 14 0v22h17a9 9 0 0 1 8.8 10.9l-4.2 21A10 10 0 0 1 87.8 99H54a8 8 0 0 1-8-8V69a6 6 0 0 1 6-6h10Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="3" strokeLinejoin="round" />
          <path d="M76 68h19M76 78h18M76 88h15" stroke="#0284C7" strokeWidth="2.6" strokeLinecap="round" />
          <rect x="34" y="65" width="12" height="32" rx="4" fill="#0D9488" />
          <circle cx="69" cy="36" r="3.5" fill="#14B8A6" />
          <circle cx="69" cy="52" r="3" fill="#0284C7" />
        </svg>
      );

    case 'thumbs_down':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#FFF1F2" stroke="#FECDD3" strokeWidth="2" />
          <path d="M67 116v8m0 0-5-5m5 5 5-5" stroke="#E11D48" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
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
          <path d="M26 52v32M114 52v32" stroke="#D97706" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="4 4" />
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
          <path
            d="M52 68V35a5 5 0 0 1 10 0v30V28a5 5 0 0 1 10 0v36V36a5 5 0 0 1 10 0v50c0 12-8 21-19 21h-8c-10 0-17-7-17-17V77"
            fill="#FFFFFF"
            stroke="#0D9488"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="82" cy="76" r="14" fill="#CCFBF1" stroke="#0284C7" strokeWidth="3.2" />
          <circle cx="82" cy="76" r="6" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2.4" />
          <circle cx="72" cy="67" r="3.5" fill="#0D9488" />
        </svg>
      );

    case 'raised_hand':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#EFF6FF" stroke="#7DD3FC" strokeWidth="2" />
          <path d="M24 44c-4 10-4 22 0 32M32 49c-3 7-3 15 0 22" stroke="#0284C7" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M116 44c4 10 4 22 0 32M108 49c3 7 3 15 0 22" stroke="#0D9488" strokeWidth="2.6" strokeLinecap="round" />
          <g transform="rotate(-7 70 78)">
            <path
              d="M46 72V44a5 5 0 0 1 10 0v22V32a5 5 0 0 1 10 0v33V28a5 5 0 0 1 10 0v37V36a5 5 0 0 1 10 0v42l7-9a5 5 0 0 1 8 6l-12 23c-3 6-9 10-16 10H61c-9 0-15-7-15-16V72Z"
              fill="#FFFFFF"
              stroke="#0284C7"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </g>
          <path d="M52 21h36m-36 0 6-4m-6 4 6 4m30-4-6-4m6 4-6 4" stroke="#0D9488" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'shaka':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#EEF2FF" stroke="#C7D2FE" strokeWidth="2" />
          <path
            d="M46 66 28 48a5.5 5.5 0 0 1 8-8l20 19h28l18-21a5 5 0 0 1 8 6.5L92 71v17c0 11-8 19-19 19H57c-9 0-16-7-16-16V76l5-10Z"
            fill="#FFFFFF"
            stroke="#4F46E5"
            strokeWidth="3"
            strokeLinejoin="round"
          />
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
          <path
            d="M55 62V27a6 6 0 0 1 12 0v36h25a7 7 0 0 1 7 7v18c0 12-9 20-21 20H59c-10 0-17-7-17-17V72a10 10 0 0 1 13-10Z"
            fill="#FFFFFF"
            stroke="#0284C7"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <rect x="67" y="61" width="10" height="18" rx="4" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.2" />
          <rect x="77" y="63" width="10" height="16" rx="4" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.2" />
          <rect x="87" y="66" width="9" height="14" rx="4" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.2" />
          <path d="M51 74h19" stroke="#0D9488" strokeWidth="4" strokeLinecap="round" />
          <circle cx="61" cy="26" r="3.5" fill="#0D9488" />
        </svg>
      );

    case 'closed_fist':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#F5F3FF" stroke="#DDD6FE" strokeWidth="2" />
          <rect x="40" y="48" width="60" height="52" rx="18" fill="#FFFFFF" stroke="#6D28D9" strokeWidth="3" />
          <path d="M55 48v24M70 48v24M85 48v24" stroke="#6D28D9" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="46" y="70" width="38" height="13" rx="6.5" fill="#EDE9FE" stroke="#0D9488" strokeWidth="2.6" />
          <circle cx="80" cy="76" r="3" fill="#0D9488" />
        </svg>
      );

    case 'v_sign':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#EFF6FF" stroke="#BAE6FD" strokeWidth="2" />
          <path d="M53 66 44 29a5.5 5.5 0 0 1 10.7-2.6L64 62l10-35.5a5.5 5.5 0 0 1 10.6 2.9L76 66h16a7 7 0 0 1 7 7v16c0 12-9 20-21 20H59c-10 0-17-7-17-17V74a10 10 0 0 1 11-8Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="3" strokeLinejoin="round" />
          <rect x="77" y="65" width="10" height="17" rx="4" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.2" />
          <rect x="87" y="68" width="9" height="15" rx="4" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.2" />
          <path d="M50 78h21" stroke="#0D9488" strokeWidth="4" strokeLinecap="round" />
          <circle cx="49" cy="27" r="3.5" fill="#0D9488" />
          <circle cx="80" cy="28" r="3.5" fill="#0D9488" />
        </svg>
      );

    case 'pinch_sorry':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#FFFBEB" stroke="#FDE68A" strokeWidth="2" />
          <path d="M44 74c0-15 11-24 23-24h18a8 8 0 0 1 8 8v28c0 11-9 20-20 20H58c-8 0-14-6-14-14V74Z" fill="#FFFFFF" stroke="#D97706" strokeWidth="3" />
          <path d="M44 58c-10-12-2-27 13-22l12 6" stroke="#0284C7" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M44 64c-10 6-6 20 8 15l12-4" stroke="#0D9488" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="40" cy="52" r="4" fill="#0D9488" />
          <circle cx="40" cy="65" r="4" fill="#0284C7" />
        </svg>
      );

    case 'palm_flip_goodbye':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#F0FDFA" stroke="#99F6E4" strokeWidth="2" />
          <path d="M48 72V44a5 5 0 0 1 10 0v22V32a5 5 0 0 1 10 0v33V30a5 5 0 0 1 10 0v36V38a5 5 0 0 1 10 0v42l6-7a4.5 4.5 0 0 1 7 5.5l-10 21c-3 6-9 10-16 10H62c-8 0-14-6-14-15V72Z" fill="#FFFFFF" stroke="#0D9488" strokeWidth="3" strokeLinejoin="round" />
          <path d="M33 96c22 14 52 14 74 0" stroke="#0284C7" strokeWidth="3" strokeLinecap="round" />
          <path d="M98 92l10 4-4 10" stroke="#0284C7" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'ily_help':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#EEF2FF" stroke="#C7D2FE" strokeWidth="2" />
          <path d="M46 66 28 50a5 5 0 0 1 7-7l17 15V29a5.5 5.5 0 0 1 11 0v32h22V32a5.5 5.5 0 0 1 11 0v44c0 15-10 25-24 25H59c-9 0-16-6-16-15V74l3-8Z" fill="#FFFFFF" stroke="#4F46E5" strokeWidth="3" strokeLinejoin="round" />
          <rect x="63" y="61" width="11" height="17" rx="4" fill="#E0E7FF" stroke="#4F46E5" strokeWidth="2.2" />
          <rect x="74" y="61" width="11" height="17" rx="4" fill="#E0E7FF" stroke="#4F46E5" strokeWidth="2.2" />
          <circle cx="31" cy="46" r="3.5" fill="#0D9488" />
          <circle cx="57" cy="27" r="3.5" fill="#0D9488" />
          <circle cx="91" cy="30" r="3.5" fill="#0D9488" />
        </svg>
      );

    case 'beckon_come':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#ECFEFF" stroke="#A5F3FC" strokeWidth="2" />
          <path d="M52 66c0-18 12-30 22-24 8 4 5 16-3 18h20a7 7 0 0 1 7 7v19c0 12-9 20-21 20H59c-10 0-17-7-17-17V73a7 7 0 0 1 10-7Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="3" strokeLinejoin="round" />
          <path d="M52 34c-8 6-10 17-3 25" stroke="#0D9488" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M44 54l5 6 6-4" stroke="#0D9488" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'index_circle':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="2" />
          <circle cx="63" cy="31" r="15" stroke="#0D9488" strokeWidth="2.6" strokeDasharray="5 3" />
          <path d="M74 21l5 9-9 2" stroke="#0D9488" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M57 66V34a5.5 5.5 0 0 1 11 0v32h22a7 7 0 0 1 7 7v17c0 11-8 19-20 19H59c-9 0-16-7-16-16V74a10 10 0 0 1 14-8Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="62" cy="31" r="3.5" fill="#0284C7" />
        </svg>
      );

    case 'l_water':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#ECFEFF" stroke="#67E8F9" strokeWidth="2" />
          <path d="M54 66V26a6 6 0 0 1 12 0v40h26a7 7 0 0 1 7 7v16c0 11-8 19-20 19H56c-10 0-17-7-17-17V82H24a5.5 5.5 0 0 1 0-11h30Z" fill="#FFFFFF" stroke="#0891B2" strokeWidth="3" strokeLinejoin="round" />
          <rect x="66" y="66" width="10" height="16" rx="4" fill="#CFFAFE" stroke="#0891B2" strokeWidth="2.2" />
          <rect x="76" y="68" width="10" height="14" rx="4" fill="#CFFAFE" stroke="#0891B2" strokeWidth="2.2" />
          <rect x="86" y="70" width="9" height="12" rx="4" fill="#CFFAFE" stroke="#0891B2" strokeWidth="2.2" />
          <circle cx="60" cy="25" r="3.5" fill="#0D9488" />
          <circle cx="24" cy="76" r="3.5" fill="#0D9488" />
        </svg>
      );

    case 'three_food':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#FFFBEB" stroke="#FDE68A" strokeWidth="2" />
          <path d="M47 64V33a5 5 0 0 1 10 0v30V26a5 5 0 0 1 10 0v36V32a5 5 0 0 1 10 0v35h13a6 6 0 0 1 6 6v17c0 11-9 19-20 19H58c-9 0-16-7-16-16V70a6 6 0 0 1 5-6Z" fill="#FFFFFF" stroke="#D97706" strokeWidth="3" strokeLinejoin="round" />
          <path d="M47 76h24" stroke="#0D9488" strokeWidth="4" strokeLinecap="round" />
          <circle cx="52" cy="31" r="3" fill="#0D9488" />
          <circle cx="62" cy="25" r="3" fill="#0D9488" />
          <circle cx="72" cy="31" r="3" fill="#0D9488" />
        </svg>
      );

    case 'four_break':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#F5F3FF" stroke="#DDD6FE" strokeWidth="2" />
          <path d="M44 70V38a4.8 4.8 0 0 1 9.6 0v28V29a4.8 4.8 0 0 1 9.6 0v36V27a4.8 4.8 0 0 1 9.6 0v38V34a4.8 4.8 0 0 1 9.6 0v54c0 12-9 20-21 20H57c-8 0-13-6-13-15V70Z" fill="#FFFFFF" stroke="#6D28D9" strokeWidth="3" strokeLinejoin="round" />
          <rect x="48" y="75" width="32" height="11" rx="5.5" fill="#EDE9FE" stroke="#0D9488" strokeWidth="2.6" />
        </svg>
      );

    case 'three_sit':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#F0FDFA" stroke="#99F6E4" strokeWidth="2" />
          <path d="M51 64 46 31a5 5 0 0 1 10-1.5L60 61l8-33a5 5 0 0 1 9.8 2.2L70 64h20a7 7 0 0 1 7 7v18c0 11-9 19-20 19H57c-9 0-16-6-16-15V80L25 68a5 5 0 0 1 6.5-7.6L51 64Z" fill="#FFFFFF" stroke="#0D9488" strokeWidth="3" strokeLinejoin="round" />
          <rect x="74" y="64" width="10" height="16" rx="4" fill="#CCFBF1" stroke="#0D9488" strokeWidth="2.2" />
          <rect x="84" y="66" width="10" height="14" rx="4" fill="#CCFBF1" stroke="#0D9488" strokeWidth="2.2" />
        </svg>
      );

    case 'pinky_outside':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#ECFDF5" stroke="#A7F3D0" strokeWidth="2" />
          <path d="M44 70a7 7 0 0 1 7-7h28V31a5 5 0 0 1 10 0v57c0 11-8 20-20 20H56c-7 0-12-5-12-13V70Z" fill="#FFFFFF" stroke="#059669" strokeWidth="3" strokeLinejoin="round" />
          <rect x="49" y="63" width="10" height="16" rx="4" fill="#D1FAE5" stroke="#059669" strokeWidth="2" />
          <rect x="59" y="63" width="10" height="16" rx="4" fill="#D1FAE5" stroke="#059669" strokeWidth="2" />
          <rect x="69" y="63" width="10" height="16" rx="4" fill="#D1FAE5" stroke="#059669" strokeWidth="2" />
          <path d="M48 77h25" stroke="#0D9488" strokeWidth="4" strokeLinecap="round" />
          <circle cx="84" cy="30" r="3.5" fill="#059669" />
        </svg>
      );

    case 'point_left':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#EFF6FF" stroke="#BAE6FD" strokeWidth="2" />
          <path d="M62 56H25a5.5 5.5 0 0 0 0 11h37v24a7 7 0 0 0 7 7h19c11 0 19-8 19-20V60c0-10-7-17-17-17H71a9 9 0 0 0-9 13Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="3" strokeLinejoin="round" />
          <path d="M26 42H48m-22 0 6-5m-6 5 6 5" stroke="#0D9488" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="61.5" r="3.5" fill="#0D9488" />
        </svg>
      );

    case 'point_right':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#EFF6FF" stroke="#BAE6FD" strokeWidth="2" />
          <path d="M78 56h37a5.5 5.5 0 0 1 0 11H78v24a7 7 0 0 1-7 7H52c-11 0-19-8-19-20V60c0-10 7-17 17-17h19a9 9 0 0 1 9 13Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="3" strokeLinejoin="round" />
          <path d="M114 42H92m22 0-6-5m6 5-6 5" stroke="#0D9488" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="116" cy="61.5" r="3.5" fill="#0D9488" />
        </svg>
      );

    case 'point_down':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#ECFEFF" stroke="#A5F3FC" strokeWidth="2" />
          <path d="M55 78v35a6 6 0 0 0 12 0V77h25a7 7 0 0 0 7-7V52c0-12-9-20-21-20H59c-10 0-17 7-17 17v19a10 10 0 0 0 13 10Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="61" cy="114" r="3.5" fill="#0D9488" />
          <path d="M84 102v14m0 0-5-5m5 5 5-5" stroke="#0D9488" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'swipe_up':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#EFF6FF" stroke="#7DD3FC" strokeWidth="2" />
          <path d="M70 18v24m0-24-8 8m8-8 8 8" stroke="#0D9488" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M48 80V54a4.8 4.8 0 0 1 9.6 0v22V45a4.8 4.8 0 0 1 9.6 0v32V42a4.8 4.8 0 0 1 9.6 0v35V49a4.8 4.8 0 0 1 9.6 0v36l5-6a4 4 0 0 1 6.5 5l-9 18c-3 6-8 9-14 9H62c-8 0-14-6-14-14V80Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2.8" strokeLinejoin="round" />
        </svg>
      );

    case 'swipe_down':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#EEF2FF" stroke="#C7D2FE" strokeWidth="2" />
          <path d="M48 64V44a4.8 4.8 0 0 1 9.6 0v18V35a4.8 4.8 0 0 1 9.6 0v28V33a4.8 4.8 0 0 1 9.6 0v30V40a4.8 4.8 0 0 1 9.6 0v34l5-6a4 4 0 0 1 6.5 5l-9 18c-3 6-8 9-14 9H62c-8 0-14-6-14-14V64Z" fill="#FFFFFF" stroke="#4F46E5" strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M70 122V98m0 24-8-8m8 8 8-8" stroke="#4F46E5" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'palm_push':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#FFFBEB" stroke="#FDE68A" strokeWidth="2" />
          <circle cx="70" cy="70" r="49" stroke="#D97706" strokeWidth="2" strokeDasharray="5 4" />
          <path d="M48 74V48a4.8 4.8 0 0 1 9.6 0v20V37a4.8 4.8 0 0 1 9.6 0v32V34a4.8 4.8 0 0 1 9.6 0v35V41a4.8 4.8 0 0 1 9.6 0v38l6-7a4.5 4.5 0 0 1 7 5.5l-10 20c-3 6-9 10-16 10H62c-8 0-14-6-14-15V74Z" fill="#FFFFFF" stroke="#D97706" strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M26 26l10 10M114 26l-10 10M26 114l10-10M114 114l-10-10" stroke="#D97706" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'emergency_sos':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#FFF1F2" stroke="#FDA4AF" strokeWidth="2.5" />
          <rect x="42" y="54" width="56" height="46" rx="16" fill="#FFFFFF" stroke="#E11D48" strokeWidth="3" />
          <path d="M48 52V36M62 49V29M77 49V29M91 52V36" stroke="#E11D48" strokeWidth="3.2" strokeLinecap="round" strokeDasharray="3 4" />
          <circle cx="70" cy="77" r="10" fill="#FFE4E6" stroke="#E11D48" strokeWidth="2.2" />
          <path d="M70 72v6m0 4v.5" stroke="#E11D48" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case 'horns_alert':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#FFF1F2" stroke="#FDA4AF" strokeWidth="2" />
          <path d="M48 64V31a5.5 5.5 0 0 1 11 0v32h22V31a5.5 5.5 0 0 1 11 0v48c0 13-9 22-22 22H60c-9 0-16-7-16-16V70a6 6 0 0 1 4-6Z" fill="#FFFFFF" stroke="#E11D48" strokeWidth="3" strokeLinejoin="round" />
          <rect x="60" y="61" width="10" height="17" rx="4" fill="#FFE4E6" stroke="#E11D48" strokeWidth="2.2" />
          <rect x="70" y="61" width="10" height="17" rx="4" fill="#FFE4E6" stroke="#E11D48" strokeWidth="2.2" />
          <path d="M51 77h27" stroke="#0D9488" strokeWidth="4" strokeLinecap="round" />
          <circle cx="53.5" cy="29" r="3.5" fill="#E11D48" />
          <circle cx="86.5" cy="29" r="3.5" fill="#E11D48" />
        </svg>
      );

    case 'palm_inverted_alert':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
          <circle cx="70" cy="70" r="62" fill="#FFF1F2" stroke="#FDA4AF" strokeWidth="2" />
          <path d="M46 66v28a5 5 0 0 0 10 0V72v34a5 5 0 0 0 10 0V73v37a5 5 0 0 0 10 0V73v29a5 5 0 0 0 10 0V60l7 9a5 5 0 0 0 8-6l-12-23c-3-6-9-10-16-10H61c-9 0-15 7-15 16v20Z" fill="#FFFFFF" stroke="#E11D48" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="51" cy="95" r="3" fill="#E11D48" />
          <circle cx="61" cy="107" r="3" fill="#E11D48" />
          <circle cx="71" cy="111" r="3" fill="#E11D48" />
          <circle cx="81" cy="103" r="3" fill="#E11D48" />
        </svg>
      );

    default:
      return (
        <GenericGestureBadge
          symbol={symbol || '✋'}
          className={className}
          bg="#F1F5F9"
          stroke="#94A3B8"
        />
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
        <span className="text-xs font-medium text-slate-500">
          21 Landmarks • Static &amp; Dynamic • 0ms Cloud Delay
        </span>
      </div>

      <svg
        viewBox="0 0 440 280"
        className="w-full"
        role="img"
        aria-label="Illustration showing a hand with AI landmark nodes transforming into text message Yes everything is okay, thumbs up symbol, and spoken voice audio wave"
      >
        <rect x="12" y="18" width="190" height="236" rx="22" fill="#0F172A" />
        <rect x="22" y="28" width="170" height="216" rx="14" fill="#1E293B" />
        <path d="M36 52V40h12M166 40h12v12M36 220v12h12M166 232h12v-12" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />

        <path
          d="M96 132V74a10 10 0 0 1 20 0v42h24a12 12 0 0 1 11.7 14.5l-5.8 30A14 14 0 0 1 132.2 172H86a11 11 0 0 1-11-11v-20a9 9 0 0 1 9-9h12Z"
          fill="#334155"
          stroke="#38BDF8"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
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

        <path d="M210 136h38" stroke="#0284C7" strokeWidth="3" strokeDasharray="6 4" strokeLinecap="round" />
        <path d="M242 130l8 6-8 6" stroke="#0284C7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

        <rect x="256" y="28" width="172" height="114" rx="18" fill="#FFFFFF" stroke="#BAE6FD" strokeWidth="2" />
        <rect x="270" y="42" width="44" height="44" rx="12" fill="#E0F2FE" />
        <text x="292" y="72" textAnchor="middle" fontSize="24">👍</text>
        <text x="326" y="58" fontSize="11" fontWeight="700" fill="#0369A1">THUMBS UP</text>
        <text x="326" y="75" fontSize="10" fontWeight="600" fill="#0D9488">96% Confidence</text>
        <text x="270" y="108" fontSize="14" fontWeight="700" fill="#0F172A">&ldquo;Yes, everything</text>
        <text x="270" y="126" fontSize="14" fontWeight="700" fill="#0F172A">is okay.&rdquo;</text>

        <rect x="256" y="156" width="172" height="88" rx="18" fill="#0284C7" />
        <text x="274" y="182" fontSize="11" fontWeight="700" fill="#BAE6FD">ENGLISH VOICE OUTPUT</text>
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
