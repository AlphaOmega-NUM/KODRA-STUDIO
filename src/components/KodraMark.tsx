import { CornerSquareStyle, DotStyle } from '../lib/types';

export function KodraLogoMark({
  className = 'w-5 h-5',
  color = 'currentColor',
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="3" width="7.5" height="7.5" rx="1.5" fill={color} />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="3.75" fill={color} />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" fill={color} />
      <rect
        x="13.5"
        y="13.5"
        width="7.5"
        height="7.5"
        rx="1.5"
        stroke={color}
        strokeWidth="2"
      />
    </svg>
  );
}

export function GeometrySwatchIcon({
  styleType,
  active,
}: {
  styleType: DotStyle;
  active: boolean;
}) {
  const fill = active ? '#0D5C46' : '#111214';

  if (styleType === 'dots') {
    return (
      <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
        {[6, 18, 30].map((cx) =>
          [6, 18, 30].map((cy) =>
            cx === 18 && cy === 30 ? null : (
              <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4.2" fill={fill} />
            )
          )
        )}
      </svg>
    );
  }

  if (styleType === 'rounded') {
    return (
      <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
        <rect x="2" y="2" width="9" height="9" rx="3" fill={fill} />
        <rect x="13.5" y="2" width="9" height="9" rx="3" fill={fill} />
        <rect x="25" y="2" width="9" height="9" rx="3" fill={fill} />
        <rect x="2" y="13.5" width="9" height="9" rx="3" fill={fill} />
        <rect x="25" y="13.5" width="9" height="9" rx="3" fill={fill} />
        <rect x="2" y="25" width="9" height="9" rx="3" fill={fill} />
        <rect x="13.5" y="25" width="9" height="9" rx="3" fill={fill} />
        <rect x="25" y="25" width="9" height="9" rx="3" fill={fill} />
      </svg>
    );
  }

  if (styleType === 'classy') {
    return (
      <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
        <path d="M2 2h9v9H5a3 3 0 0 1-3-3V2z" fill={fill} />
        <path d="M13.5 2h9v9h-9z" fill={fill} />
        <path d="M25 2h6a3 3 0 0 1 3 3v6h-9V2z" fill={fill} />
        <path d="M2 13.5h9v9H2z" fill={fill} />
        <path d="M13.5 13.5h9v9h-9z" fill={fill} opacity="0.22" />
        <path d="M25 13.5h9v9h-9z" fill={fill} />
        <path d="M2 25h9v9H5a3 3 0 0 1-3-3v-6z" fill={fill} />
        <path d="M25 25h9v6a3 3 0 0 1-3 3h-6v-9z" fill={fill} />
      </svg>
    );
  }

  if (styleType === 'extra-rounded') {
    return (
      <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
        <rect x="2" y="2" width="20.5" height="9" rx="4.5" fill={fill} />
        <rect x="25" y="2" width="9" height="9" rx="4.5" fill={fill} />
        <rect x="2" y="13.5" width="9" height="20.5" rx="4.5" fill={fill} />
        <rect x="13.5" y="13.5" width="9" height="9" rx="4.5" fill={fill} />
        <rect x="25" y="13.5" width="9" height="20.5" rx="4.5" fill={fill} />
      </svg>
    );
  }

  // square
  return (
    <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
      <rect x="2" y="2" width="9" height="9" fill={fill} />
      <rect x="13.5" y="2" width="9" height="9" fill={fill} />
      <rect x="25" y="2" width="9" height="9" fill={fill} />
      <rect x="2" y="13.5" width="9" height="9" fill={fill} />
      <rect x="25" y="13.5" width="9" height="9" fill={fill} />
      <rect x="2" y="25" width="9" height="9" fill={fill} />
      <rect x="13.5" y="25" width="9" height="9" fill={fill} />
      <rect x="25" y="25" width="9" height="9" fill={fill} />
    </svg>
  );
}

export function CornerSwatchIcon({
  styleType,
  active,
}: {
  styleType: CornerSquareStyle;
  active: boolean;
}) {
  const stroke = active ? '#0D5C46' : '#111214';
  const rxOuter = styleType === 'square' ? 0 : styleType === 'dot' ? 14 : 6;
  const rxInner = styleType === 'square' ? 0 : styleType === 'dot' ? 6 : 2.5;

  return (
    <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
      <rect
        x="3"
        y="3"
        width="26"
        height="26"
        rx={rxOuter}
        fill="none"
        stroke={stroke}
        strokeWidth="3.5"
      />
      <rect x="10.5" y="10.5" width="11" height="11" rx={rxInner} fill={stroke} />
    </svg>
  );
}
