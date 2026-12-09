export default function DecorationThumbnail({
  item,
  className = 'h-9 w-9 sm:h-10 sm:w-10',
}) {
  const shape = item?.shape || 'bauble';
  const color = item?.defaultColor || '#D92626';
  const uid = `thumb-${item?.id || shape}`;

  if (item?.thumbnail) {
    return (
      <img
        src={item.thumbnail}
        alt=""
        draggable={false}
        className={`${className} object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]`}
        aria-hidden="true"
      />
    );
  }

  if (shape === 'gift') {
    return (
      <svg viewBox="0 0 64 64" className={`${className} drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]`} aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}-box`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={color} />
            <stop offset="100%" stopColor="#091512" stopOpacity="0.45" />
          </linearGradient>
          <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="50%" stopColor="#D6AD43" />
            <stop offset="100%" stopColor="#926B18" />
          </linearGradient>
        </defs>
        {/* Box body */}
        <rect x="13" y="24" width="38" height="30" rx="4" fill={color} />
        <rect x="13" y="24" width="38" height="30" rx="4" fill={`url(#${uid}-box)`} opacity="0.45" />
        {/* Lid */}
        <rect x="10" y="18" width="44" height="9" rx="3" fill={color} stroke="rgba(255,255,255,0.22)" strokeWidth="0.8" />
        {/* Gold vertical & horizontal ribbons */}
        <rect x="29" y="18" width="6" height="36" fill={`url(#${uid}-gold)`} />
        <rect x="13" y="34" width="38" height="5" fill={`url(#${uid}-gold)`} />
        {/* Bow */}
        <path d="M32 18 C25 9, 17 12, 22 18 Z" fill={`url(#${uid}-gold)`} />
        <path d="M32 18 C39 9, 47 12, 42 18 Z" fill={`url(#${uid}-gold)`} />
        <circle cx="32" cy="17.5" r="2.8" fill="#FDE68A" />
      </svg>
    );
  }

  if (shape === 'bell') {
    return (
      <svg viewBox="0 0 64 64" className={`${className} drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]`} aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}-bell`} x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="35%" stopColor={color} />
            <stop offset="100%" stopColor="#47340A" stopOpacity="0.85" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="11" r="3.5" fill="none" stroke="#F5D78E" strokeWidth="2.2" />
        <path
          d="M32 14 C22 14, 18 24, 17 36 L12 45 C11 47, 13 49, 16 49 L48 49 C51 49, 53 47, 52 45 L47 36 C46 24, 42 14, 32 14 Z"
          fill={`url(#${uid}-bell)`}
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="0.9"
        />
        <circle cx="32" cy="51.5" r="4.2" fill="#D6AD43" />
        <path d="M23 22 C21 28, 20 35, 18 41" stroke="rgba(255,255,255,0.45)" strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
    );
  }

  if (shape === 'star') {
    return (
      <svg viewBox="0 0 64 64" className={`${className} drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]`} aria-hidden="true">
        <defs>
          <radialGradient id={`${uid}-star`} cx="38%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="38%" stopColor={color} />
            <stop offset="100%" stopColor="#3B2506" stopOpacity="0.6" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="10" r="2.8" fill="none" stroke="#F5D78E" strokeWidth="1.8" />
        <polygon
          points="32,12 37.8,24.2 51.2,26 41.4,35.4 43.8,48.8 32,42.3 20.2,48.8 22.6,35.4 12.8,26 26.2,24.2"
          fill={`url(#${uid}-star)`}
          stroke="rgba(255,255,255,0.4)"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (shape === 'snowman') {
    return (
      <svg viewBox="0 0 64 64" className={`${className} drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]`} aria-hidden="true">
        <defs>
          <radialGradient id={`${uid}-snow1`} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </radialGradient>
        </defs>
        {/* Hat */}
        <rect x="24" y="8" width="16" height="9" rx="1.5" fill="#1E293B" />
        <rect x="20" y="16" width="24" height="3" rx="1.5" fill="#1E293B" />
        <rect x="24" y="14.5" width="16" height="2" fill="#D92626" />
        {/* Head & Body */}
        <circle cx="32" cy="25.5" r="8.5" fill={`url(#${uid}-snow1)`} />
        <circle cx="32" cy="43" r="12.5" fill={`url(#${uid}-snow1)`} />
        {/* Scarf */}
        <rect x="23" y="32" width="18" height="4" rx="2" fill="#D92626" />
        <rect x="35" y="34" width="4" height="9" rx="1.5" fill="#B91C1C" />
        {/* Eyes & Carrot nose */}
        <circle cx="29" cy="24" r="1.2" fill="#0F172A" />
        <circle cx="35" cy="24" r="1.2" fill="#0F172A" />
        <polygon points="32,25.5 39,27 32,28" fill="#F97316" />
        {/* Buttons */}
        <circle cx="32" cy="41" r="1.4" fill="#1E293B" />
        <circle cx="32" cy="46.5" r="1.4" fill="#1E293B" />
      </svg>
    );
  }

  if (shape === 'candycane') {
    return (
      <svg viewBox="0 0 64 64" className={`${className} drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]`} aria-hidden="true">
        <path
          d="M24 27 C24 16, 40 16, 40 27 L40 52"
          fill="none"
          stroke="#F8FAFC"
          strokeWidth="8.5"
          strokeLinecap="round"
        />
        <path
          d="M24 27 C24 16, 40 16, 40 27 L40 52"
          fill="none"
          stroke={color}
          strokeWidth="8.5"
          strokeLinecap="round"
          strokeDasharray="6 6"
        />
      </svg>
    );
  }

  if (shape === 'gingerbread') {
    return (
      <svg viewBox="0 0 64 64" className={`${className} drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]`} aria-hidden="true">
        <circle cx="32" cy="20" r="8.5" fill={color} />
        <path
          d="M17 31 L47 31 C49 31, 49 36, 47 36 L39 36 L42 52 C42.5 55, 37.5 56, 36.5 53 L32 42 L27.5 53 C26.5 56, 21.5 55, 22 52 L25 36 L17 36 C15 36, 15 31, 17 31 Z"
          fill={color}
        />
        <circle cx="29" cy="18.5" r="1.3" fill="#FFFBEB" />
        <circle cx="35" cy="18.5" r="1.3" fill="#FFFBEB" />
        <path d="M28.5 22.5 Q32 25.5 35.5 22.5" stroke="#FFFBEB" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        <circle cx="32" cy="34" r="1.6" fill="#EF4444" />
        <circle cx="32" cy="39" r="1.6" fill="#22C55E" />
      </svg>
    );
  }

  if (shape === 'bow') {
    return (
      <svg viewBox="0 0 64 64" className={`${className} drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]`} aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}-bow`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF7ED" stopOpacity="0.45" />
            <stop offset="45%" stopColor={color} />
            <stop offset="100%" stopColor="#1A0909" stopOpacity="0.55" />
          </linearGradient>
        </defs>
        <path d="M27 32 L15 53 L23 49 L29 55 L31 35 Z" fill={color} />
        <path d="M37 32 L49 53 L41 49 L35 55 L33 35 Z" fill={color} />
        <path d="M31 28 C19 14, 7 20, 12 31 C15 38, 25 36, 31 31 Z" fill={`url(#${uid}-bow)`} />
        <path d="M33 28 C45 14, 57 20, 52 31 C49 38, 39 36, 33 31 Z" fill={`url(#${uid}-bow)`} />
        <rect x="27.5" y="25" width="9" height="10" rx="3" fill={color} stroke="rgba(255,255,255,0.28)" strokeWidth="0.9" />
      </svg>
    );
  }

  // Default: glossy metallic bauble
  return (
    <svg viewBox="0 0 64 64" className={`${className} drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]`} aria-hidden="true">
      <defs>
        <radialGradient id={`${uid}-orb`} cx="34%" cy="28%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
          <stop offset="28%" stopColor={color} />
          <stop offset="100%" stopColor="#050D0B" stopOpacity="0.65" />
        </radialGradient>
      </defs>
      {/* Hanging loop & gold cap */}
      <circle cx="32" cy="10" r="3.2" fill="none" stroke="#F5D78E" strokeWidth="2" />
      <rect x="27" y="13" width="10" height="5" rx="1.5" fill="#D6AD43" />
      {/* Bauble sphere */}
      <circle
        cx="32"
        cy="36"
        r="19"
        fill={`url(#${uid}-orb)`}
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="0.9"
      />
      {/* Specular highlight */}
      <ellipse cx="25.5" cy="28" rx="4.2" ry="6.5" transform="rotate(-25 25.5 28)" fill="rgba(255,255,255,0.34)" />
    </svg>
  );
}
