import { ORNAMENT_ITEMS } from '../../data/decorationCatalog';

/**
 * Crisp, lightweight SVG ornament artwork for UI pickers, previews,
 * wish cards, and success/locked modals (no extra WebGL canvases).
 */
export default function OrnamentVisual({
  ornamentId,
  size = 48,
  className = '',
}) {
  const item = ORNAMENT_ITEMS.find((o) => o.id === ornamentId) || ORNAMENT_ITEMS[0];
  const color = item.defaultColor || '#D92626';
  const shape = item.shape || 'bauble';
  const uid = `orn-${item.id}-${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.35)] ${className}`}
    >
      <defs>
        <radialGradient id={`${uid}-glow`} cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
          <stop offset="42%" stopColor={color} stopOpacity="1" />
          <stop offset="100%" stopColor="#091512" stopOpacity="0.45" />
        </radialGradient>
        <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="50%" stopColor="#D6AD43" />
          <stop offset="100%" stopColor="#9A741E" />
        </linearGradient>
      </defs>

      {/* Gold hanging loop */}
      <circle cx="32" cy="9" r="3.5" stroke={`url(#${uid}-gold)`} strokeWidth="2.2" />

      {shape === 'bauble' && (
        <>
          <rect x="27" y="12" width="10" height="5" rx="1.5" fill={`url(#${uid}-gold)`} />
          <circle cx="32" cy="37" r="20" fill={color} />
          <circle cx="32" cy="37" r="20" fill={`url(#${uid}-glow)`} />
          <path
            d="M16 36 C22 41, 42 41, 48 36"
            stroke="#FDE68A"
            strokeOpacity="0.55"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <ellipse cx="25" cy="28" rx="4.5" ry="2.5" transform="rotate(-25 25 28)" fill="#ffffff" fillOpacity="0.5" />
        </>
      )}

      {shape === 'bell' && (
        <>
          <rect x="28" y="12" width="8" height="4" rx="1.5" fill={`url(#${uid}-gold)`} />
          <path
            d="M32 16 C22 16 18 24 17 34 L13 46 C12.5 48 14 50 16 50 L48 50 C50 50 51.5 48 51 46 L47 34 C46 24 42 16 32 16 Z"
            fill={color}
          />
          <path
            d="M32 16 C22 16 18 24 17 34 L13 46 C12.5 48 14 50 16 50 L48 50 C50 50 51.5 48 51 46 L47 34 C46 24 42 16 32 16 Z"
            fill={`url(#${uid}-glow)`}
          />
          <circle cx="32" cy="53" r="4" fill={`url(#${uid}-gold)`} />
          <path d="M24 23 C22 28 21 35 19 42" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}

      {shape === 'star' && (
        <>
          <path
            d="M32 13 L37.2 25.4 L50.6 26.6 L40.4 35.4 L43.5 48.6 L32 41.6 L20.5 48.6 L23.6 35.4 L13.4 26.6 L26.8 25.4 Z"
            fill={color}
            stroke="#FFFBEB"
            strokeOpacity="0.45"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M32 13 L37.2 25.4 L50.6 26.6 L40.4 35.4 L43.5 48.6 L32 41.6 L20.5 48.6 L23.6 35.4 L13.4 26.6 L26.8 25.4 Z"
            fill={`url(#${uid}-glow)`}
          />
        </>
      )}

      {shape === 'snowman' && (
        <>
          <rect x="28" y="12" width="8" height="3.5" rx="1.2" fill={`url(#${uid}-gold)`} />
          <circle cx="32" cy="43" r="13.5" fill="#F8FAFC" />
          <circle cx="32" cy="25" r="9.5" fill="#F8FAFC" />
          <path d="M23 32 Q32 35 41 32" stroke="#DC2626" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="29" cy="23.5" r="1.3" fill="#1E293B" />
          <circle cx="35" cy="23.5" r="1.3" fill="#1E293B" />
          <polygon points="32,25.5 38,27 32,28" fill="#F97316" />
          <circle cx="32" cy="40" r="1.4" fill="#1E293B" />
          <circle cx="32" cy="45.5" r="1.4" fill="#1E293B" />
        </>
      )}

      {shape === 'candycane' && (
        <>
          <path
            d="M24 27 C24 18 39 18 39 27 L39 51"
            stroke="#F8FAFC"
            strokeWidth="7.5"
            strokeLinecap="round"
          />
          <path
            d="M24 27 C24 18 39 18 39 27 L39 51"
            stroke={color}
            strokeWidth="7.5"
            strokeDasharray="5 5"
            strokeLinecap="round"
          />
        </>
      )}

      {shape === 'bow' && (
        <>
          <path d="M32 29 C22 18 11 21 13 31 C15 39 26 35 32 31 Z" fill={color} />
          <path d="M32 29 C42 18 53 21 51 31 C49 39 38 35 32 31 Z" fill={color} />
          <path d="M29 33 L21 53 L28 50 L31 35 Z" fill={color} opacity="0.9" />
          <path d="M35 33 L43 53 L36 50 L33 35 Z" fill={color} opacity="0.9" />
          <circle cx="32" cy="30" r="4.5" fill={color} stroke="#FDE68A" strokeOpacity="0.45" strokeWidth="1.2" />
        </>
      )}
    </svg>
  );
}
