import React from 'react';

/**
 * Official RANKEX Logo Component for Admin Portal
 */
export default function RankexLogo({ className = "h-6 w-auto", alt = "RANKEX — Excellence Exam" }) {
  return (
    <img
      src="/assets/web/rankex-logo.png"
      alt={alt}
      className={`object-contain select-none ${className}`}
      draggable="false"
    />
  );
}

export function RankexBrandText({ className = "", isDark = false, suffix = "" }) {
  return (
    <span className={`font-black tracking-tight inline-flex items-baseline ${className}`}>
      <span className="text-[#E11D23]">RANK</span>
      <span className={isDark ? "text-white" : "text-slate-900"}>E</span>
      <span className="text-[#E11D23]">X</span>
      {suffix && <span className="ml-1">{suffix}</span>}
    </span>
  );
}
