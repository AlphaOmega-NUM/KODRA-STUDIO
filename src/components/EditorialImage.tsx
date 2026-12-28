import { useState } from 'react';
import { KodraLogoMark } from './KodraMark';

interface EditorialImageProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  tone?: 'light' | 'dark';
  priority?: boolean;
  decorative?: boolean;
  fallbackLabel?: string;
}

/**
 * Resilient architectural image wrapper enforcing no-referrer policy
 * and graceful CSS/SVG fallback if an asset ever fails to load.
 */
export function EditorialImage({
  src,
  alt,
  className = '',
  imgClassName = '',
  tone = 'light',
  priority = false,
  decorative = false,
  fallbackLabel,
}: EditorialImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    if (decorative) {
      return (
        <div
          aria-hidden="true"
          className={`${className} ${
            tone === 'dark'
              ? 'bg-[radial-gradient(circle_at_82%_14%,rgba(156,117,59,0.22),transparent_52%),linear-gradient(180deg,#181A1E_0%,#111214_100%)]'
              : 'bg-[linear-gradient(135deg,#F6F6F3_0%,#EAEAE3_100%)]'
          }`}
        />
      );
    }

    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-3 p-6 ${className} ${
          tone === 'dark'
            ? 'bg-[linear-gradient(145deg,#1E2025_0%,#111214_100%)] text-[#E5C996]'
            : 'bg-[linear-gradient(145deg,#F2F1EC_0%,#E6E4DC_100%)] text-[#575B63]'
        }`}
      >
        <KodraLogoMark
          className="w-6 h-6 opacity-60"
          color={tone === 'dark' ? '#E5C996' : '#575B63'}
        />
        {fallbackLabel && (
          <span className="kodra-mono text-[11px] tracking-[0.05em] uppercase text-center opacity-75">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`overflow-hidden ${className}`}>
      <img
        src={src}
        alt={decorative ? '' : alt}
        aria-hidden={decorative ? true : undefined}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover ${imgClassName}`}
      />
    </div>
  );
}
