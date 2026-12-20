import { useId, type CSSProperties, type ReactNode } from "react";

export function BrandSeal({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path d="M32 3 39.5 18.5 57 11l-7.5 17.5L61 32l-11.5 3.5L57 53l-17.5-7.5L32 61l-7.5-15.5L7 53l7.5-17.5L3 32l11.5-3.5L7 11l17.5 7.5L32 3Z" stroke="currentColor" strokeWidth="1.4" />
      <path d="M32 12 36.5 25.5 50 20l-5.5 13.5L52 32l-7.5 5.5L50 44l-13.5-5.5L32 52l-4.5-13.5L14 44l5.5-6.5L12 32l7.5-5.5L14 20l13.5 5.5L32 12Z" stroke="currentColor" strokeWidth="0.8" opacity="0.75" />
      <circle cx="32" cy="32" r="11.5" stroke="currentColor" strokeWidth="1" />
      <circle cx="32" cy="32" r="7.5" fill="currentColor" opacity="0.12" />
      <path d="M32 23v18M23 32h18M25.5 25.5l13 13M38.5 25.5l-13 13" stroke="currentColor" strokeWidth="0.8" />
      <circle cx="32" cy="32" r="3.2" fill="currentColor" />
    </svg>
  );
}

function CornerFiligree() {
  const gradientId = `corner-gold-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 380 380" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="30" y1="20" x2="340" y2="350" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7c5624" />
          <stop offset="0.28" stopColor="#e2c77e" />
          <stop offset="0.5" stopColor="#9b742f" />
          <stop offset="0.74" stopColor="#f0d993" />
          <stop offset="1" stopColor="#6e4a1d" />
        </linearGradient>
      </defs>
      <g stroke={`url(#${gradientId})`}>
        <path d="M18 362V18h344" strokeWidth="1.2" />
        <path d="M27 350V27h323" strokeWidth="0.45" opacity="0.65" />
        <path d="M42 308V42h266" strokeWidth="0.65" opacity="0.55" />
        <path d="M42 142C42 84 84 42 142 42M42 102C42 68 68 42 102 42" strokeWidth="1" />
        <path d="M58 280C58 152 152 58 280 58" strokeWidth="0.8" opacity="0.7" />
        <path d="M70 260C70 150 150 70 260 70" strokeWidth="0.45" strokeDasharray="2 7" opacity="0.75" />
        <path d="M44 196C90 196 112 174 112 132C112 96 86 76 58 88C30 100 36 138 62 140C82 142 92 126 82 114" strokeWidth="1.25" />
        <path d="M52 184C88 180 100 160 100 133C100 110 84 96 66 102C48 108 50 128 66 130C77 131 82 122 76 116" strokeWidth="0.55" opacity="0.8" />
        <path d="M196 44C196 90 174 112 132 112C96 112 76 86 88 58C100 30 138 36 140 62C142 82 126 92 114 82" strokeWidth="1.25" />
        <path d="M184 52C180 88 160 100 133 100C110 100 96 84 102 66C108 48 128 50 130 66C132 77 122 82 116 76" strokeWidth="0.55" opacity="0.8" />
        <path d="M112 112C160 128 184 160 184 208M112 112C128 160 160 184 208 184" strokeWidth="0.8" />
        <path d="M142 142C162 126 188 132 194 152C200 172 184 190 164 184C148 179 148 160 160 154C170 149 178 156 174 164" strokeWidth="1.1" />
        <path d="M142 142C126 162 132 188 152 194C172 200 190 184 184 164" strokeWidth="0.65" />
        <path d="M112 112C92 150 96 184 126 202M112 112C150 92 184 96 202 126" strokeWidth="0.55" opacity="0.75" />
        <path d="M208 184C236 184 252 200 252 224C252 244 236 256 220 250M184 208C184 236 200 252 224 252C244 252 256 236 250 220" strokeWidth="0.75" />
        <path d="M280 58C280 92 266 108 240 108M58 280C92 280 108 266 108 240" strokeWidth="0.55" opacity="0.65" />
      </g>
      <g fill={`url(#${gradientId})`}>
        <path d="M42 32l5 10-5 10-5-10 5-10ZM32 42l10 5-10 5-10-5 10-5Z" />
        <path d="M112 102c12-14 26-12 30 0-12 12-24 12-30 0ZM102 112c14-12 26-12 30 0-12 12-24 12-30 0Z" opacity="0.85" />
        <circle cx="142" cy="142" r="4" />
        <circle cx="184" cy="184" r="3" />
        <circle cx="58" cy="88" r="2.5" />
        <circle cx="88" cy="58" r="2.5" />
      </g>
      <g fill="#2b8b8c" stroke="#d7ba70" strokeWidth="0.8">
        <circle cx="42" cy="42" r="6" />
        <circle cx="112" cy="112" r="5" />
        <circle cx="280" cy="58" r="3.5" />
        <circle cx="58" cy="280" r="3.5" />
      </g>
      <g fill="#d9c17a">
        <circle cx="142" cy="42" r="2" /><circle cx="182" cy="42" r="2" /><circle cx="222" cy="42" r="2" /><circle cx="262" cy="42" r="2" />
        <circle cx="42" cy="142" r="2" /><circle cx="42" cy="182" r="2" /><circle cx="42" cy="222" r="2" /><circle cx="42" cy="262" r="2" />
      </g>
    </svg>
  );
}

export function MinakariBackground() {
  const patternId = `minakari-tile-${useId().replace(/:/g, "")}`;
  return (
    <div className="minakari-field" aria-hidden="true">
      <svg className="minakari-pattern" width="100%" height="100%">
        <defs>
          <pattern id={patternId} width="180" height="180" patternUnits="userSpaceOnUse">
            <g fill="none" stroke="#c8a75d" strokeWidth="0.7">
              <path d="M90 18 103 57l39-15-15 39 39 9-39 9 15 39-39-15-13 39-13-39-39 15 15-39-39-9 39-9-15-39 39 15 13-39Z" opacity="0.42" />
              <circle cx="90" cy="90" r="41" opacity="0.35" />
              <circle cx="90" cy="90" r="28" strokeDasharray="1 5" opacity="0.5" />
              <path d="M0 90C25 90 38 72 38 48C38 28 22 18 8 26C-6 34 0 54 14 54C24 54 28 46 22 40M180 90C155 90 142 72 142 48C142 28 158 18 172 26C186 34 180 54 166 54C156 54 152 46 158 40" opacity="0.65" />
              <path d="M90 0C90 25 72 38 48 38C28 38 18 22 26 8C34-6 54 0 54 14C54 24 46 28 40 22M90 180C90 155 72 142 48 142C28 142 18 158 26 172C34 186 54 180 54 166C54 156 46 152 40 158" opacity="0.65" />
              <path d="M48 48C64 58 72 72 72 90M132 48C116 58 108 72 108 90M48 132C64 122 72 108 72 90M132 132C116 122 108 108 108 90" opacity="0.45" />
            </g>
            <g fill="#2a8b8d" opacity="0.22">
              <path d="M90 62c14 12 14 28 0 40-14-12-14-28 0-40ZM62 90c12-14 28-14 40 0-12 14-28 14-40 0ZM90 118c-14-12-14-28 0-40 14 12 14 28 0 40ZM118 90c-12 14-28 14-40 0 12-14 28-14 40 0Z" />
              <circle cx="48" cy="48" r="4" /><circle cx="132" cy="48" r="4" /><circle cx="48" cy="132" r="4" /><circle cx="132" cy="132" r="4" />
            </g>
            <g fill="#d7ba70" opacity="0.4">
              <circle cx="90" cy="90" r="3" /><circle cx="0" cy="0" r="2" /><circle cx="180" cy="0" r="2" /><circle cx="0" cy="180" r="2" /><circle cx="180" cy="180" r="2" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
      <div className="corner-filigree corner-tl"><CornerFiligree /></div>
      <div className="corner-filigree corner-tr"><CornerFiligree /></div>
      <div className="corner-filigree corner-bl"><CornerFiligree /></div>
      <div className="corner-filigree corner-br"><CornerFiligree /></div>
    </div>
  );
}

export function Medallion({ children }: { children: ReactNode }) {
  const svgId = `medallion-${useId().replace(/:/g, "")}`;
  const petals = Array.from({ length: 16 }, (_, index) => index);
  return (
    <div className="medallion" aria-hidden="false">
      <svg className="medallion-svg" viewBox="0 0 480 480" fill="none">
        <defs>
          <linearGradient id={`${svgId}-gold`} x1="90" y1="52" x2="390" y2="430" gradientUnits="userSpaceOnUse">
            <stop stopColor="#6f4818" />
            <stop offset="0.18" stopColor="#c49a4a" />
            <stop offset="0.36" stopColor="#f2dda0" />
            <stop offset="0.52" stopColor="#a67932" />
            <stop offset="0.7" stopColor="#e4c476" />
            <stop offset="0.86" stopColor="#8a5d22" />
            <stop offset="1" stopColor="#d8b667" />
          </linearGradient>
          <radialGradient id={`${svgId}-enamel`} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(198 164) rotate(52) scale(310)">
            <stop stopColor="#1b5b68" />
            <stop offset="0.35" stopColor="#103e55" />
            <stop offset="0.72" stopColor="#0a263f" />
            <stop offset="1" stopColor="#051627" />
          </radialGradient>
          <linearGradient id={`${svgId}-petal-enamel`} x1="240" y1="42" x2="240" y2="132" gradientUnits="userSpaceOnUse">
            <stop stopColor="#1c6c70" />
            <stop offset="0.5" stopColor="#104252" />
            <stop offset="1" stopColor="#081e35" />
          </linearGradient>
          <filter id={`${svgId}-shadow`} x="-30%" y="-30%" width="160%" height="170%">
            <feDropShadow dx="0" dy="14" stdDeviation="16" floodColor="#000814" floodOpacity="0.65" />
          </filter>
          <filter id={`${svgId}-soft-gold`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <g filter={`url(#${svgId}-shadow)`}>
          <g className="medallion-rotor">
            {petals.map((petal) => (
              <ellipse key={petal} cx="240" cy="55" rx="31" ry="47" transform={`rotate(${petal * 22.5} 240 240)`} fill={`url(#${svgId}-gold)`} stroke="#f0d99a" strokeOpacity="0.45" strokeWidth="0.7" />
            ))}
            {petals.map((petal) => (
              <circle key={`dot-${petal}`} cx="240" cy="25" r="2.2" transform={`rotate(${petal * 22.5 + 11.25} 240 240)`} fill="#f3dfa4" />
            ))}
          </g>
          <circle cx="240" cy="240" r="207" fill={`url(#${svgId}-gold)`} stroke="#f5dfa0" strokeWidth="1.2" />
          <circle cx="240" cy="240" r="199" fill="#071a2b" stroke="#6f4d1d" strokeWidth="2" />
          <circle cx="240" cy="240" r="193" stroke="#d7b76a" strokeWidth="0.8" strokeDasharray="1 5" />
          <g>
            {petals.map((petal) => (
              <g key={`petal-${petal}`} transform={`rotate(${petal * 22.5} 240 240)`}>
                <path d="M240 42C259 62 263 88 240 116C217 88 221 62 240 42Z" fill={petal % 2 === 0 ? `url(#${svgId}-petal-enamel)` : "#0b2d49"} stroke="#c7a55a" strokeWidth="1" />
                <path d="M240 53V103M240 70C250 66 254 59 255 52M240 70C230 66 226 59 225 52" stroke="#d9bc72" strokeWidth="0.65" opacity="0.75" />
                <circle cx="240" cy="119" r="2.4" fill="#d9bc72" />
              </g>
            ))}
          </g>
          <path d="M240 126 257 197 323 157 283 223 354 240 283 257 323 323 257 283 240 354 223 283 157 323 197 257 126 240 197 223 157 157 223 197 240 126Z" stroke="#b9954e" strokeWidth="1" opacity="0.7" />
          <circle cx="240" cy="240" r="148" fill={`url(#${svgId}-gold)`} stroke="#f0d58c" strokeWidth="1" />
          <circle cx="240" cy="240" r="141" fill={`url(#${svgId}-enamel)`} stroke="#604519" strokeWidth="2" />
          <circle cx="240" cy="240" r="133" stroke="#d6b76b" strokeWidth="0.75" opacity="0.55" />
          <circle cx="240" cy="240" r="126" stroke="#d6b76b" strokeWidth="1" strokeDasharray="1 7" opacity="0.48" />
          <path d="M240 103 248 122 240 141 232 122 240 103ZM240 339l8 19-8 19-8-19 8-19ZM103 240l19-8 19 8-19 8-19-8ZM339 240l19-8 19 8-19 8-19-8Z" fill="#d8ba70" filter={`url(#${svgId}-soft-gold)`} />
          <g fill="#1c7a7d" stroke="#e0c47c" strokeWidth="1.2">
            <circle cx="240" cy="42" r="6" /><circle cx="438" cy="240" r="6" /><circle cx="240" cy="438" r="6" /><circle cx="42" cy="240" r="6" />
          </g>
        </g>
      </svg>
      <div className="medallion-content">{children}</div>
    </div>
  );
}

export function OrnamentalDivider({ className = "" }: { className?: string }) {
  return (
    <div className={`ornamental-divider ${className}`} aria-hidden="true">
      <span />
      <svg viewBox="0 0 44 20" fill="none">
        <path d="M22 2 26 10l-4 8-4-8 4-8Z" stroke="currentColor" strokeWidth="0.8" />
        <path d="M2 10h12M30 10h12" stroke="currentColor" strokeWidth="0.7" />
        <circle cx="22" cy="10" r="2" fill="currentColor" />
        <circle cx="17" cy="10" r="1.3" fill="currentColor" /><circle cx="27" cy="10" r="1.3" fill="currentColor" />
      </svg>
      <span />
    </div>
  );
}

export function GoldIcon({ name, className = "" }: { name: "copy" | "check" | "chevron" | "shield" | "arrow" | "refresh"; className?: string }) {
  const paths: Record<string, ReactNode> = {
    copy: <><rect x="8" y="8" width="11" height="11" rx="1.5" /><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" /></>,
    check: <path d="m5 12 4.2 4.2L19 6.5" />,
    chevron: <path d="m7 9 5 5 5-5" />,
    shield: <><path d="M12 3 20 6v5c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6l8-3Z" /><path d="m8.5 12 2.2 2.2 4.8-5" /></>,
    arrow: <><path d="M4 12h15M14 7l5 5-5 5" /></>,
    refresh: <><path d="M20 7v5h-5" /><path d="M19 12a7 7 0 1 0-1.5 5.5M20 12l-3-3" /></>,
  };
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export function SideAnnotation({ side, eyebrow, title, detail }: { side: "left" | "right"; eyebrow: string; title: string; detail: string }) {
  const style = { "--side": side } as CSSProperties;
  return (
    <aside className={`side-annotation side-${side}`} style={style}>
      <span className="side-eyebrow">{eyebrow}</span>
      <span className="side-rule" />
      <p>{title}</p>
      <small>{detail}</small>
    </aside>
  );
}
