type TowerMarkProps = {
  className?: string;
  burst?: boolean;
};

const RINGS = [0, 0.14, 0.28];

export function TowerMark({ className, burst = false }: TowerMarkProps) {
  return (
    <svg
      className={className}
      viewBox="-8 -64 136 292"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {burst
        ? RINGS.map((begin) => (
            <circle
              key={begin}
              cx="60"
              cy="8"
              r="8"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
            >
              <animate
                attributeName="r"
                from="8"
                to="60"
                dur="1.15s"
                begin={`${begin}s`}
                fill="freeze"
              />
              <animate
                attributeName="opacity"
                from="0.75"
                to="0"
                dur="1.15s"
                begin={`${begin}s`}
                fill="freeze"
              />
            </circle>
          ))
        : null}
      <g stroke="currentColor" strokeWidth="1.3" strokeLinejoin="miter">
        <path d="M14 214h92" />
        <path d="M32 214 54 36M88 214 66 36" />
        <path d="M36 188 84 168M36 168 82 148M38 148 80 128M42 108 76 88M46 68 72 52" />
        <path d="M82 188 38 168M78 148 42 128M74 88 48 68" />
        <path d="M50 32h20v8H50z" />
        <path d="M60 32V12" />
      </g>
      <circle className="beacon-lamp" cx="60" cy="8" r="4.2" />
    </svg>
  );
}