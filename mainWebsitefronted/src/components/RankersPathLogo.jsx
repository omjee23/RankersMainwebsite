import React from 'react';

/**
 * Official RankersPath Header & Brand Logo Component
 * (Renders the authentic RANKERSPATH swoosh logo)
 */
export default function RankersPathLogo({ className = "h-9 sm:h-11 w-auto", alt = "RankersPath" }) {
  return (
    <span className="inline-flex flex-col items-stretch">
      <img
        src="/assets/web/header-logo.png"
        alt={alt}
        className={`object-contain select-none transition group-hover:scale-[1.02] ${className}`}
        draggable="false"
      />
      <span className="block h-[3px] w-full bg-[#E11D24] rounded-full mt-1" aria-hidden="true" />
    </span>
  );
}

/**
 * Official Standalone "RANKERSPATH" Brand Logo
 */
export function RankersPathBrandLogo({ className = "h-6 w-auto", alt = "RankersPath" }) {
  return (
    <img
      src="/assets/web/header-logo.png"
      alt={alt}
      className={`object-contain select-none inline-block ${className}`}
      draggable="false"
    />
  );
}

/**
 * Branded RankersPath Styled Typography Component
 */
export function RankersPathBrandText({ className = "", suffix = "" }) {
  return (
    <span
      className={`font-black italic uppercase tracking-wider inline-flex items-baseline select-none ${className}`}
      style={{
        color: '#C0121A'
      }}
    >
      RANKERSPATH{suffix && <span className="ml-1.5 not-italic font-bold text-slate-800">{suffix}</span>}
    </span>
  );
}
