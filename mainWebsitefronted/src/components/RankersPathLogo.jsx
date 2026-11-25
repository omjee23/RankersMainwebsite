import React from 'react';

export default function RankersPathLogo({ className = "" }) {
  return (
    <div className={`flex items-center gap-2.5 sm:gap-3.5 select-none ${className}`}>
      <img
        src="/assets/web/logo.png"
        alt="Rankers Path Logo"
        className="h-10 sm:h-12 w-auto object-contain transition group-hover:scale-105"
      />
      <div className="flex flex-col justify-center text-left">
        <div className="flex items-center leading-none">
          <span className="text-xl sm:text-2xl font-black italic tracking-wide text-brand-navy font-sans">
            RANKERS<span className="text-[#009FE3]">PATH</span>
          </span>
        </div>
        <span className="text-[10px] sm:text-[11px] font-extrabold text-slate-600 italic tracking-wider mt-0.5">
          Safalta Ka Sankalp
        </span>
      </div>
    </div>
  );
}
