import React from 'react';

/**
 * Official RSAT Logo Component
 * Displays the authentic transparent RSAT logo
 * (Red RSA, Dark T with Graduation Cap & 'RANKERS SCHOLASTIC APTITUDE TEST' ribbon)
 */
export default function RsatLogo({ className = 'h-6 w-auto', alt = 'RSAT — Rankers Scholastic Aptitude Test' }) {
  return (
    <img
      src="/assets/web/rsat-logo.png"
      alt={alt}
      className={`object-contain select-none ${className}`}
      draggable="false"
    />
  );
}

/**
 * Branded RSAT Typography Helper matching the official logo colors
 * 'RSA' in Red (#E11D23), 'T' in Dark (#111827 or white on dark)
 */
export function RsatBrandText({ className = '', isDark = false, suffix = '' }) {
  return (
    <span className={`font-black tracking-tight inline-flex items-baseline ${className}`}>
      <span className="text-[#E11D23]">RSA</span>
      <span className={isDark ? 'text-white' : 'text-slate-900'}>T</span>
      {suffix && <span className="ml-1">{suffix}</span>}
    </span>
  );
}
