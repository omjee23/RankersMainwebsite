import React, { useState, useEffect } from 'react';
import { Radio, Video, Calendar, Clock, Sparkles, ExternalLink } from 'lucide-react';
import { api } from '../services/api';
import JitsiLiveModal from './JitsiLiveModal';

export default function OpenLiveSessionsSection({
  user,
  portalLabel = 'Scholarship Portal',
  showEmptyNotice = true,
}) {
  const [openClasses, setOpenClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeJitsiClass, setActiveJitsiClass] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getOpenLiveClasses()
      .then((res) => {
        if (!cancelled && res?.data) {
          setOpenClasses(res.data);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return null;

  if (openClasses.length === 0) {
    if (!showEmptyNotice) return null;
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Video className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-black text-slate-900 uppercase tracking-wide">
              Open Live Orientation &amp; Demo Masterclasses ({portalLabel})
            </h4>
            <p className="text-[11px] text-slate-500">
              No Open-to-All live session is scheduled right now. When Admin enables &quot;Open to All Masterclass&quot;, it appears here automatically.
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
          Free for Aspirants
        </span>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border-2 border-emerald-200 shadow-sm space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-emerald-100 text-emerald-700">
            <Sparkles className="w-4 h-4" />
          </span>
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900">
              Live Masterclasses &amp; Strategy Sessions ({openClasses.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Open interactive classes by RankersPath Senior Faculty for {portalLabel} aspirants.
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
          Open to All
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {openClasses.map((cls) => {
          const isLive = cls.status === 'LIVE';
          return (
            <div
              key={cls.id}
              className={`rounded-2xl p-4 border-2 flex flex-col justify-between gap-3 ${
                isLive ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase inline-flex items-center gap-1 ${
                      isLive ? 'bg-rose-600 text-white animate-pulse' : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {isLive && <Radio className="w-3 h-3" />}
                    <span>{isLive ? 'LIVE NOW' : 'UPCOMING OPEN CLASS'}</span>
                  </span>
                  <span className="text-[10px] font-bold text-slate-500">
                    {cls.stream} &bull; {cls.subject}
                  </span>
                </div>

                <h4 className="font-extrabold text-sm text-slate-900 line-clamp-2">{cls.title}</h4>
                <p className="text-[11px] text-slate-600">
                  Mentor: <strong className="text-brand-navy">{cls.facultyName}</strong>
                </p>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> {cls.date}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {cls.startTime}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-200/70">
                <button
                  type="button"
                  onClick={() => setActiveJitsiClass(cls)}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    isLive
                      ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm'
                      : 'bg-brand-navy hover:bg-[#081533] text-brand-yellow'
                  }`}
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>{isLive ? 'Join Live Session' : 'Open Classroom Preview'}</span>
                </button>
                {cls.gcUrl && (
                  <a
                    href={cls.gcUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                    title="Open Google Classroom Link"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <JitsiLiveModal
        isOpen={Boolean(activeJitsiClass)}
        onClose={() => setActiveJitsiClass(null)}
        liveClass={activeJitsiClass}
        user={user}
      />
    </div>
  );
}
