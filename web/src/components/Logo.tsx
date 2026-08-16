type LogoProps = {
  size?: number;
  showWordmark?: boolean;
  className?: string;
};

function LogoSvg({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      role="img"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M16 8h13.2c5.96 0 10.8 4.84 10.8 10.8 0 3.72-1.88 7-4.75 8.95l-1.55 8.75c-.48 2.7-2.82 4.7-5.55 4.7H16V8zm4 4v24h8.95c1.1 0 2.02-.8 2.18-1.88l1.35-7.6c2.45-1.38 4.02-3.98 4.02-6.87 0-4.36-3.54-7.9-7.9-7.9H20c-1.1 0-2-.9-2-2s.9-2 2-2h9.2c5.52 0 10 4.48 10 10 0 3.4-1.7 6.4-4.28 8.18l-1.2 6.75c-.55 3.1-3.22 5.42-6.38 5.42H20V12z
          M21.8 22.2a1.8 1.8 0 110 3.6 1.8 1.8 0 010-3.6zm-3.6 5.4a1.5 1.5 0 110 3 1.5 1.5 0 010-3zm7.2 0a1.5 1.5 0 110 3 1.5 1.5 0 010-3zm-1.8 4.5a2.7 2.7 0 110 5.4 2.7 2.7 0 010-5.4z"
        fill="var(--logo-primary)"
      />
      <circle cx="28.2" cy="28.8" r="1.75" fill="var(--logo-accent)" />
      <path
        d="M29.5 5.5c4-1.8 8.8-.2 10.8 3.8 1.5 3-.8 6.8-4 7.8-3.5 1.1-7.2-1-8.5-4.5-1-2.8-.2-6 1.7-7.1z"
        fill="var(--logo-primary)"
      />
    </svg>
  );
}

export function PitomoLogo({ size = 36, showWordmark = true, className = "" }: LogoProps) {
  return (
    <span className={`logo-mark ${className}`.trim()}>
      <LogoSvg size={size} />
      {showWordmark && <span className="logo-wordmark">Pitomo</span>}
    </span>
  );
}

export const Logo = PitomoLogo;
