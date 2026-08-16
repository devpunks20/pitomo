type LogoProps = {
  size?: number;
  showWordmark?: boolean;
  className?: string;
};

export function PitomoLogo({ size = 36, showWordmark = true, className = "" }: LogoProps) {
  return (
    <span className={`logo-mark ${className}`.trim()}>
      <img
        src="/logo.png"
        alt=""
        width={size}
        height={size}
        className="logo-mark__icon logo-mark__icon--light"
        aria-hidden="true"
        draggable={false}
      />
      <img
        src="/logo-dark.png"
        alt=""
        width={size}
        height={size}
        className="logo-mark__icon logo-mark__icon--dark"
        aria-hidden="true"
        draggable={false}
      />
      {showWordmark && <span className="logo-wordmark">Pitomo</span>}
    </span>
  );
}

export const Logo = PitomoLogo;
