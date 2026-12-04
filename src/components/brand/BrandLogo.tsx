import React from 'react';

interface BrandProps {
  className?: string;
  inverted?: boolean;
}

export const BrandMonogram: React.FC<BrandProps> = ({ className = 'w-8 h-8', inverted = false }) => {
  const strokeMain = inverted ? '#F4F0E8' : '#191919';
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="22" stroke="#B7A48A" strokeOpacity="0.45" strokeWidth="1.25" />
      <ellipse
        cx="32"
        cy="32"
        rx="25"
        ry="10"
        transform="rotate(-26 32 32)"
        stroke="#B7A48A"
        strokeWidth="1.35"
      />
      <path
        d="M21 41V23L32 34L43 23V41"
        stroke={strokeMain}
        strokeWidth="1.75"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <circle cx="51" cy="21" r="2.2" fill="#B7A48A" />
    </svg>
  );
};

export const BrandLogo: React.FC<BrandProps & { showArabic?: boolean }> = ({
  className = '',
  inverted = false,
  showArabic = true,
}) => {
  const textMain = inverted ? 'text-[#F4F0E8]' : 'text-[#191919]';
  const textSub = inverted ? 'text-[#B7A48A]' : 'text-[#77736D]';
  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 whitespace-nowrap ${className}`}>
      <BrandMonogram className="w-7 h-7 shrink-0" inverted={inverted} />
      <span className="inline-flex items-baseline gap-2">
        <span className={`text-sm font-medium tracking-[0.28em] uppercase ${textMain}`}>
          AL-MADAR
        </span>
        {showArabic && (
          <span className={`text-sm font-normal ${textSub}`} lang="ar">
            المدار
          </span>
        )}
      </span>
    </span>
  );
};

/* Custom uniform 1.25px-stroke luxury SVG icon set */
export const SearchStrokeIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" className={className} aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20L16.2 16.2" strokeLinecap="square" />
  </svg>
);

export const BagStrokeIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" className={className} aria-hidden="true">
    <path d="M5 8H19L20 20H4L5 8Z" />
    <path d="M9 8V6C9 4.34315 10.3431 3 12 3C13.6569 3 15 4.34315 15 6V8" />
  </svg>
);

export const HeartStrokeIcon: React.FC<{ className?: string; filled?: boolean }> = ({
  className = 'w-4 h-4',
  filled = false,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor"
    strokeWidth="1.25"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 20.5C12 20.5 4 15.2 4 9.2C4 6.6 6 4.5 8.5 4.5C10.1 4.5 11.4 5.3 12 6.5C12.6 5.3 13.9 4.5 15.5 4.5C18 4.5 20 6.6 20 9.2C20 15.2 12 20.5 12 20.5Z" />
  </svg>
);

export const UserStrokeIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" className={className} aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M5 20C5 16.7 8.1 14 12 14C15.9 14 19 16.7 19 20" />
  </svg>
);

export const DirectionalArrowIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.25"
    className={`${className} rtl:rotate-180 transition-transform`}
    aria-hidden="true"
  >
    <path d="M5 12H19" />
    <path d="M13 6L19 12L13 18" />
  </svg>
);

export const OrbitalSparkIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" className={className} aria-hidden="true">
    <ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(-28 12 12)" />
    <circle cx="12" cy="12" r="2" fill="currentColor" />
  </svg>
);
