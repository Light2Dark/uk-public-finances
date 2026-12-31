type LogoMarkProps = {
  className?: string;
};

export function LogoMark({ className }: LogoMarkProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <g transform="translate(-0.625 1.648)">
        <path d="M44 18C40 11 25 12 25 25V38C25 44 21 47 13 47" stroke="#13928e" strokeWidth={8} />
        <path d="M13 35H34" stroke="#cc8325" strokeWidth={8} />
        <path d="M34 35C41 35 41 25 47 25H53" stroke="#cc8325" strokeWidth={6.5} />
        <path d="M34 35C41 35 41 45 47 45H53" stroke="#cc8325" strokeWidth={6.5} />
      </g>
    </svg>
  );
}
