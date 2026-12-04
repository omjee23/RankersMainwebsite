import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Clock,
  Target,
  BookOpen,
  BarChart3,
  Award,
  Sparkles,
  FileText,
  MonitorPlay,
  Calendar,
  ChevronDown,
  Zap,
  Users,
  MapPin,
  CreditCard
} from 'lucide-react';
import { api } from '../services/api';

const TRACKS = {
  JEE_DROPPER: {
    id: 'JEE_DROPPER',
    label: 'IIT-JEE Dropper',
    shortTag: 'DROPPER 2026–27',
    badge: 'NTA CBT + OFFLINE HYBRID • JEE MAIN & ADVANCED',
    headline: 'IIT-JEE Dropper Ranker Test Series 2026–27',
    subheadline:
      'Built strictly for repeaters targeting 99.5+ Percentile in JEE Main and Top AIR in JEE Advanced. Practice in the exact NTA/TCS iON interface with full-length CBT mocks, numerical keypad drills, and Kota faculty analysis.',
    passName: 'Ranker Test Pass — Dropper JEE',
    mrpMultiplier: 2,
    totalTests: '32 Tests',
    patternSummary: '20 JEE Main (300 Marks) + 12 JEE Advanced (Paper 1 & 2)',
    validity: 'Valid till JEE Advanced 2027',
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    schedule: [
      {
        code: 'PT-01',
        title: 'Part Test 01 — Mechanics, Mole Concept & Quadratic / Trigonometry',
        type: 'PART',
        pattern: 'JEE Main (75 Qs • 300 Marks)',
        duration: '180 Mins',
        window: 'Phase 1 • Week 2',
        mode: 'Online CBT + Campus'
      },
      {
        code: 'PT-02',
        title: 'Part Test 02 — Electrostatics, Thermodynamics & Calculus',
        type: 'PART',
        pattern: 'JEE Main (75 Qs • 300 Marks)',
        duration: '180 Mins',
        window: 'Phase 1 • Week 4',
        mode: 'Online CBT + Campus'
      },
      {
        code: 'ADV-01',
        title: 'Advanced Cumulative 01 — Multi-Correct & Integer Type Drill',
        type: 'ADVANCED',
        pattern: 'JEE Advanced (Paper 1 & 2)',
        duration: '180 + 180 Mins',
        window: 'Phase 2 • Week 6',
        mode: 'Proctored CBT'
      },
      {
        code: 'PT-03',
        title: 'Part Test 03 — Magnetism, Optics, Organic GOC & Coordinate Geometry',
        type: 'PART',
        pattern: 'JEE Main (75 Qs • 300 Marks)',
        duration: '180 Mins',
        window: 'Phase 2 • Week 8',
        mode: 'Online CBT + Campus'
      },
      {
        code: 'FMT-01',
        title: 'All-India Full Syllabus Mock 01 (Session 1 NTA Simulation)',
        type: 'FULL',
        pattern: 'JEE Main (75 Qs • 300 Marks)',
        duration: '180 Mins',
        window: 'Phase 3 • Pre-Jan Attempt',
        mode: 'All-India Live CBT'
      },
      {
        code: 'FMT-02',
        title: 'All-India Full Syllabus Mock 02 + Rank Predictor Series (Tests 1–10)',
        type: 'FULL',
        pattern: 'JEE Main (75 Qs • 300 Marks)',
        duration: '180 Mins',
        window: 'Phase 3 • Jan & April Window',
        mode: 'All-India Live CBT'
      },
      {
        code: 'ADV-02',
        title: 'Grand IIT-JEE Advanced Revision Test Series (Paper 1 + 2)',
        type: 'ADVANCED',
        pattern: 'JEE Advanced Pattern (+3/-1, +4 Partial)',
        duration: '360 Mins',
        window: 'Phase 4 • Post-Main Session',
        mode: 'All-India Live CBT'
      }
    ]
  },
  JEE_REGULAR: {
    id: 'JEE_REGULAR',
    label: 'IIT-JEE (11th & 12th)',
    shortTag: 'CLASS 11 & 12',
    badge: 'BOARD + JEE SYNCHRONIZED CBT SERIES',
    headline: 'IIT-JEE Class 11 & 12 Integrated Test Series',
    subheadline:
      'Chapter-by-chapter speed building and full NTA-pattern simulation designed alongside school boards so 11th & 12th aspirants master concepts early.',
    passName: 'Ranker Test Pass — Class 11 / 12 JEE',
    mrpMultiplier: 1.8,
    totalTests: '26 Tests',
    patternSummary: '18 Part & Cumulative Tests + 8 Full Syllabus Mocks',
    validity: 'Full Academic Session 2026–27',
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    schedule: [
      {
        code: 'UT-01',
        title: 'Unit Test 01 — Kinematics, Atomic Structure & Sets/Functions',
        type: 'PART',
        pattern: 'JEE Main (300 Marks)',
        duration: '180 Mins',
        window: 'Monthly Cycle 1',
        mode: 'Online CBT'
      },
      {
        code: 'UT-02',
        title: 'Unit Test 02 — Rotational Motion, Chemical Bonding & Conic Sections',
        type: 'PART',
        pattern: 'JEE Main (300 Marks)',
        duration: '180 Mins',
        window: 'Monthly Cycle 2',
        mode: 'Online CBT'
      },
      {
        code: 'ADV-01',
        title: 'Half-Yearly IIT-JEE Advanced Cumulative Assessment',
        type: 'ADVANCED',
        pattern: 'JEE Advanced (Paper 1 & 2)',
        duration: '180 Mins Each',
        window: 'Mid-Session',
        mode: 'Online CBT + Campus'
      },
      {
        code: 'FMT-01',
        title: 'Full Syllabus Mock Series (Pre-Board + Main Simulation)',
        type: 'FULL',
        pattern: 'JEE Main (300 Marks)',
        duration: '180 Mins',
        window: 'Final Quarter',
        mode: 'All-India Live CBT'
      }
    ]
  },
  NEET_UG: {
    id: 'NEET_UG',
    label: 'NEET-UG (Dropper & Regular)',
    shortTag: 'MEDICAL 720 MARKS',
    badge: 'NCERT LINE-BY-LINE • 720 MARKS SIMULATION',
    headline: 'NEET-UG 720-Marks All-India Test Series 2026–27',
    subheadline:
      'Assertion-Reason, Statement-based, and NCERT diagram mastery across Botany, Zoology, Physics & Chemistry with All-India percentile benchmarking.',
    passName: 'Ranker Medical Test Pass — NEET-UG',
    mrpMultiplier: 1.9,
    totalTests: '30 Tests',
    patternSummary: '180 Questions • 720 Marks • Exact NTA Biology Weightage',
    validity: 'Valid till NEET-UG 2027',
    subjects: ['Physics', 'Chemistry', 'Botany', 'Zoology'],
    schedule: [
      {
        code: 'NPT-01',
        title: 'NCERT Block 01 — Cell Biology, Biomolecules, Kinematics & Mole Concept',
        type: 'PART',
        pattern: 'NEET-UG (180 Qs • 720 Marks)',
        duration: '180 Mins',
        window: 'Phase 1 • Week 2',
        mode: 'Online CBT + Campus OMR'
      },
      {
        code: 'NPT-02',
        title: 'NCERT Block 02 — Human Physiology, GOC & Electrostatics',
        type: 'PART',
        pattern: 'NEET-UG (180 Qs • 720 Marks)',
        duration: '180 Mins',
        window: 'Phase 1 • Week 4',
        mode: 'Online CBT + Campus OMR'
      },
      {
        code: 'NMT-01',
        title: 'Major Full Syllabus Mock Series (Tests 1–12 • Complete 720 Pattern)',
        type: 'FULL',
        pattern: 'NEET-UG (720 Marks)',
        duration: '180 Mins',
        window: 'Phase 2 & 3',
        mode: 'All-India Live Test'
      }
    ]
  }
};

const FAQ_ITEMS = [
  {
    q: 'Test Series me kaun-kaun se exams cover honge aur validity kab tak rahegi?',
    a: 'IIT-JEE Dropper pass me JEE Main (January + April dono attempts) aur JEE Advanced pattern tests shamil hain, aur access poore 2026–27 admission cycle (Advanced exam) tak valid rahega.'
  },
  {
    q: 'Kya ye exact NTA CBT interface par hoga?',
    a: 'Haan. Har online test hamare NTA/TCS iON style CBT portal par chalta hai jisme question status palette, subject switchers, aur JEE Section-B ke liye virtual numerical keypad milta hai.'
  },
  {
    q: 'Test submit karne ke turant baad result aur solutions milte hain?',
    a: 'Test submission ke baad aapko score, subject-wise accuracy breakdown, negative marking loss, aur detailed step-by-step solutions / faculty paper discussions milte hain (Director publication schedule ke according).'
  },
  {
    q: 'Kya Indore students Vijay Nagar campus par offline centre test bhi de sakte hain?',
    a: 'Haan, Hybrid Pro Pass wale students online CBT ke saath-saath hamare Vijay Nagar, Indore campus par offline proctored sittings aur printed booklets le sakte hain.'
  },
  {
    q: 'Agar main baad me RankersPath ka Dropper Classroom Batch join karta hoon toh kya fee adjust hogi?',
    a: 'Haan! Test Series pass ki 100% fee RankersPath ke full 1-Year / Dropper classroom admission me adjust ki ja sakti hai.'
  }
];

export default function TestSeriesView({
  onBack,
  onBuyTestSeries,
  onTryDemoCbt,
  onOpenEnquiry,
  onOpenAdmission,
  onOpenRSAT
}) {
  const [selectedTrackKey, setSelectedTrackKey] = useState('JEE_DROPPER');
  const [scheduleFilter, setScheduleFilter] = useState('ALL'); // 'ALL', 'PART', 'FULL', 'ADVANCED'
  const [feeConfig, setFeeConfig] = useState(null);
  const [liveExams, setLiveExams] = useState([]);

  useEffect(() => {
    api.getFeeConfig().then((res) => {
      if (res && res.data) setFeeConfig(res.data);
    }).catch(() => {});

    api.getAvailableExams({ category: 'STUDENT_TEST_SERIES', stream: 'ALL' }).then((res) => {
      if (Array.isArray(res?.data)) {
        setLiveExams(res.data);
      }
    }).catch(() => {});
  }, []);

  const track = TRACKS[selectedTrackKey] || TRACKS.JEE_DROPPER;
  const onlinePassFee = feeConfig?.testSeriesFee !== undefined ? Number(feeConfig.testSeriesFee) : 1500;
  const onlineMrp = Math.round((onlinePassFee * track.mrpMultiplier) / 100) * 100 - 1;
  const proPassFee = onlinePassFee + 1500;
  const proMrp = proPassFee * 2 - 1;

  const filteredSchedule = track.schedule.filter(
    (item) => scheduleFilter === 'ALL' || item.type === scheduleFilter
  );

  const trackExamsFromServer = liveExams.filter((exam) => {
    const stream = String(exam.stream || '').toUpperCase();
    if (selectedTrackKey === 'NEET_UG') return stream === 'NEET' || stream === 'ALL';
    return stream.includes('JEE') || stream === 'ALL';
  });

  const formatINR = (val) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(val);

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Top Breadcrumb + Track Switcher */}
      <div className="bg-white border-b border-slate-200 sticky top-16 sm:top-20 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-brand-navy text-xs font-bold text-slate-700 hover:text-brand-navy transition cursor-pointer flex-shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Home</span>
            </button>
            <nav aria-label="Breadcrumb" className="text-xs font-semibold text-slate-500 truncate">
              <span>Test Series</span>
              <span className="mx-1.5 text-slate-300">/</span>
              <span className="text-brand-navy font-bold">{track.label}</span>
            </nav>
          </div>

          {/* Single-row scrollable track tabs */}
          <div
            role="tablist"
            aria-label="Select exam track"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
          >
            {Object.values(TRACKS).map((t) => {
              const active = selectedTrackKey === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedTrackKey(t.id);
                    setScheduleFilter('ALL');
                  }}
                  className={`relative px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition flex-shrink-0 cursor-pointer ${
                    active
                      ? 'bg-brand-navy text-brand-yellow shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                  }`}
                >
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 1. HERO SECTION + STICKY PASS CHECKOUT CARD               */}
      {/* ========================================================= */}
      <section className="bg-gradient-to-br from-[#07112b] via-brand-navy to-[#132963] text-white border-b border-brand-yellow/20 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-brand-yellow/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Hero Info */}
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-yellow/15 border border-brand-yellow/35 text-brand-yellow text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{track.badge}</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-black text-white leading-[1.15] tracking-tight">
              {track.headline}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              {track.subheadline}
            </p>

            {/* Key Quick Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
              <div className="p-3.5 rounded-2xl bg-white/8 border border-white/12 backdrop-blur-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Series Volume</span>
                <strong className="text-sm sm:text-base font-extrabold text-white">{track.totalTests}</strong>
              </div>
              <div className="p-3.5 rounded-2xl bg-white/8 border border-white/12 backdrop-blur-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Interface</span>
                <strong className="text-sm sm:text-base font-extrabold text-brand-yellow">Exact NTA CBT</strong>
              </div>
              <div className="p-3.5 rounded-2xl bg-white/8 border border-white/12 backdrop-blur-xs col-span-2 sm:col-span-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Validity</span>
                <strong className="text-sm sm:text-base font-extrabold text-emerald-300">{track.validity}</strong>
              </div>
            </div>

            {/* Secondary Hero Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => document.getElementById('test-series-schedule')?.scrollIntoView({ behavior: 'smooth' })}
                className="px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs sm:text-sm font-bold transition flex items-center gap-2 cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-brand-yellow" aria-hidden="true" />
                <span>View Full Test Planner</span>
              </button>

              {onTryDemoCbt && (
                <button
                  type="button"
                  onClick={onTryDemoCbt}
                  className="px-5 py-3 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs sm:text-sm font-bold transition flex items-center gap-2 cursor-pointer"
                >
                  <Zap className="w-4 h-4 text-emerald-300" aria-hidden="true" />
                  <span>Preview NTA CBT Interface</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Quick Enroll Card */}
          <div className="lg:col-span-5">
            <div className="bg-white text-slate-900 rounded-3xl p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-5">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase tracking-wider">
                    Batch 2026–27 Open
                  </span>
                  <h2 className="text-lg font-black text-slate-900 mt-1.5">{track.passName}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">{track.patternSummary}</p>
                </div>
              </div>

              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                    Special Series Fee
                  </span>
                  <div className="flex items-baseline gap-2.5 mt-0.5">
                    <span className="text-3xl font-black text-slate-900 tabular-nums">
                      {formatINR(onlinePassFee)}
                    </span>
                    <span className="text-sm text-slate-400 line-through font-semibold tabular-nums">
                      {formatINR(onlineMrp)}
                    </span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-900 text-xs font-black">
                  50%+ OFF
                </span>
              </div>

              <ul className="space-y-2.5 text-xs text-slate-700 font-medium">
                {[
                  `${track.totalTests} (Part, Cumulative & Full-Syllabus NTA Mocks)`,
                  'All-India Percentile Rank & Error Diagnostic Analytics',
                  'Detailed Step-by-Step Solutions & Formula Handbooks',
                  '100% fee adjustable in RankersPath Classroom Admission'
                ].map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={onBuyTestSeries}
                  className="w-full py-3.5 px-6 rounded-2xl bg-brand-navy hover:bg-slate-800 text-brand-yellow font-black text-sm uppercase tracking-wider shadow-lg transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" aria-hidden="true" />
                  <span>Enroll Now • {formatINR(onlinePassFee)}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={onOpenEnquiry}
                  className="w-full py-2.5 rounded-xl border border-slate-200 hover:border-slate-300 text-slate-700 font-bold text-xs transition cursor-pointer"
                >
                  Have a Doubt? Request Academic Callback
                </button>
              </div>

              <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>Instant portal activation via Cashfree PG v3</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Wrapper */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-14 pt-10 sm:pt-12">

        {/* ========================================================= */}
        {/* 2. TWO-TIER PASS COMPARISON (STANDARD VS HYBRID PRO)      */}
        {/* ========================================================= */}
        <section aria-labelledby="plans-heading" className="space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-[11px] font-black uppercase tracking-widest text-brand-navy bg-brand-yellow/35 px-3 py-1 rounded-full">
              Choose Your Test Pass
            </span>
            <h2 id="plans-heading" className="text-2xl sm:text-3xl font-black text-slate-900">
              Online CBT Pass vs Hybrid Pro Pass
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Practice anywhere online across India, or combine with offline Vijay Nagar campus test sittings &amp; printed booklets.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
            {/* Tier 1: Online CBT Pass */}
            <div className="bg-white rounded-3xl p-6 sm:p-7 border-2 border-brand-navy shadow-md flex flex-col justify-between space-y-6 relative">
              <span className="absolute -top-3 right-6 px-3 py-1 rounded-full bg-brand-navy text-brand-yellow text-[10px] font-black uppercase tracking-wider">
                Most Popular
              </span>

              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-black text-slate-900">Real Test Pass (Online CBT)</h3>
                  <p className="text-xs text-slate-500 mt-1">All-India Online Computer-Based Test Series &amp; Analytics</p>
                </div>

                <div className="flex items-baseline gap-2.5">
                  <span className="text-3xl font-black text-slate-900 tabular-nums">{formatINR(onlinePassFee)}</span>
                  <span className="text-sm text-slate-400 line-through tabular-nums">{formatINR(onlineMrp)}</span>
                </div>

                <ul className="space-y-2.5 text-xs text-slate-700 pt-2 border-t border-slate-100">
                  {[
                    `${track.totalTests} on exact NTA Online CBT Interface`,
                    'Subject-wise Error, Accuracy & Negative Marking Insights',
                    'Downloadable PDF Question Papers & Formula Revision Sheets',
                    'Past-Year Question (PYQ) Practice Drills',
                    'All-India Percentile Rank after every test'
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={onBuyTestSeries}
                className="w-full py-3.5 rounded-2xl bg-brand-navy hover:bg-slate-800 text-brand-yellow font-black text-xs uppercase tracking-wider shadow transition cursor-pointer"
              >
                Buy Online CBT Pass ({formatINR(onlinePassFee)}) &rarr;
              </button>
            </div>

            {/* Tier 2: Hybrid Pro Pass */}
            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-xs flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xl font-black text-slate-900">Real Test Pass Pro (Hybrid)</h3>
                    <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                      Indore Campus + Kit
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Online CBT + Offline Vijay Nagar Exam Centre + Printed Booklets
                  </p>
                </div>

                <div className="flex items-baseline gap-2.5">
                  <span className="text-3xl font-black text-slate-900 tabular-nums">{formatINR(proPassFee)}</span>
                  <span className="text-sm text-slate-400 line-through tabular-nums">{formatINR(proMrp)}</span>
                </div>

                <ul className="space-y-2.5 text-xs text-slate-700 pt-2 border-t border-slate-100">
                  {[
                    'Everything included in Real Test Pass (Online CBT)',
                    'Proctored Offline Centre Sittings at Vijay Nagar, Indore',
                    'Rankers Kit: Printed Full-Length Test Booklets & Formula Guide',
                    'Post-Test Faculty Strategy & Paper Discussion Sessions',
                    'Priority Scholarship Counselling via RSAT / Dropper Batch'
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-brand-navy flex-shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={onOpenAdmission}
                className="w-full py-3.5 rounded-2xl bg-slate-100 hover:bg-brand-yellow text-slate-900 font-black text-xs uppercase tracking-wider border border-slate-200 transition cursor-pointer"
              >
                Book Hybrid Pro Kit / Campus Seat &rarr;
              </button>
            </div>
          </div>
        </section>

        {/* ========================================================= */}
        {/* 3. TEST SCHEDULE & SYLLABUS PLANNER                       */}
        {/* ========================================================= */}
        <section id="test-series-schedule" aria-labelledby="schedule-heading" className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                Structured Academic Planner
              </span>
              <h2 id="schedule-heading" className="text-2xl font-black text-slate-900">
                {track.label} Test Schedule &amp; Syllabus Breakdown
              </h2>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl overflow-x-auto no-scrollbar">
              {[
                { id: 'ALL', label: 'All Phases' },
                { id: 'PART', label: 'Part Syllabus' },
                { id: 'FULL', label: 'Full Mocks' },
                { id: 'ADVANCED', label: 'Advanced' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScheduleFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                    scheduleFilter === tab.id
                      ? 'bg-white text-brand-navy shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                  <th scope="col" className="py-3.5 px-4">Code</th>
                  <th scope="col" className="py-3.5 px-4">Test Name &amp; Core Syllabus</th>
                  <th scope="col" className="py-3.5 px-4">Pattern &amp; Marks</th>
                  <th scope="col" className="py-3.5 px-4">Duration</th>
                  <th scope="col" className="py-3.5 px-4">Cycle</th>
                  <th scope="col" className="py-3.5 px-4">Mode</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredSchedule.map((row) => (
                  <tr key={row.code} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4 font-mono font-black text-brand-navy whitespace-nowrap">{row.code}</td>
                    <td className="py-3.5 px-4 font-bold text-slate-900 min-w-[260px]">{row.title}</td>
                    <td className="py-3.5 px-4 text-slate-600 font-semibold whitespace-nowrap">{row.pattern}</td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">{row.duration}</td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px]">
                        {row.window}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-bold text-[11px]">
                        {row.mode}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Live Admin-Published CBT Tests currently active on Server */}
          {trackExamsFromServer.length > 0 && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-brand-navy flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500" aria-hidden="true" />
                  <span>Active Papers Live in CBT Portal ({trackExamsFromServer.length})</span>
                </span>
                {onTryDemoCbt && (
                  <button
                    type="button"
                    onClick={onTryDemoCbt}
                    className="text-xs font-bold text-brand-navy hover:underline cursor-pointer"
                  >
                    Open CBT Interface &rarr;
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {trackExamsFromServer.slice(0, 6).map((exam) => (
                  <div key={exam.id} className="p-3.5 rounded-xl bg-white border border-slate-200 text-xs space-y-1">
                    <span className="text-[10px] font-bold uppercase text-emerald-700">{exam.examType} &bull; {exam.stream}</span>
                    <p className="font-bold text-slate-900 line-clamp-1">{exam.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {exam.totalMarks || 300} Marks &bull; {exam.durationMinutes || 180} Mins
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* ========================================================= */}
        {/* 4. ANALYTICS & WHY RANKERSPATH FEATURES                   */}
        {/* ========================================================= */}
        <section aria-labelledby="features-heading" className="space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 id="features-heading" className="text-2xl sm:text-3xl font-black text-slate-900">
              Score Improvement Analytics Built Into Every Test
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Sirf marks nahi — har paper ke baad exact error patterns aur topic gaps track honge.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: Target,
                title: 'Exact NTA CBT Engine',
                desc: 'Section A/B handling, Mark for Review palette, and Numerical Virtual Keypad just like real JEE Main & NEET.',
                color: 'bg-blue-50 text-blue-700 border-blue-200'
              },
              {
                icon: BarChart3,
                title: 'Error & Negative Tracker',
                desc: 'Pinpoints marks lost to guesswork vs calculation slips across Physics, Chemistry & Maths/Biology.',
                color: 'bg-emerald-50 text-emerald-700 border-emerald-200'
              },
              {
                icon: MonitorPlay,
                title: 'Faculty Video & Key Review',
                desc: 'Question-wise official solutions and shortcut methods curated by ex-Kota Senior HODs.',
                color: 'bg-amber-50 text-amber-800 border-amber-200'
              },
              {
                icon: Award,
                title: 'Scholarship Fee Waiver',
                desc: 'Top scorers in Test Series & RSAT unlock up to 100% Tuition Fee Waiver on Vijay Nagar Classroom Batches.',
                color: 'bg-purple-50 text-purple-700 border-purple-200'
              }
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
                  <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${feat.color}`}>
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900">{feat.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ========================================================= */}
        {/* 5. SCHOLARSHIP CTA BANNER (RSAT / DROPPER BRIDGE)         */}
        {/* ========================================================= */}
        {onOpenRSAT && (
          <section className="rounded-3xl bg-gradient-to-r from-brand-navy to-slate-900 text-white p-6 sm:p-8 border border-brand-yellow/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <span className="inline-block px-3 py-1 rounded-full bg-brand-yellow text-brand-navy text-[10px] font-black uppercase tracking-wider">
                Want Up to 100% Scholarship First?
              </span>
              <h3 className="text-xl sm:text-2xl font-black text-white">
                Appear in RSAT Scholarship Test Before Joining Classroom Dropper Batch
              </h3>
              <p className="text-xs sm:text-sm text-slate-300">
                Dropper students scoring 90%+ in RSAT receive direct tuition waivers at RankersPath Vijay Nagar Campus.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenRSAT}
              className="px-6 py-3.5 rounded-2xl bg-brand-yellow hover:bg-[#e6a500] text-brand-navy font-black text-xs uppercase tracking-wider shadow-lg transition whitespace-nowrap cursor-pointer"
            >
              Take RSAT Scholarship Test &rarr;
            </button>
          </section>
        )}

        {/* ========================================================= */}
        {/* 6. ACCESSIBLE FAQ ACCORDION (NATIVE DETAILS)              */}
        {/* ========================================================= */}
        <section aria-labelledby="test-series-faq-heading" className="max-w-4xl mx-auto space-y-5">
          <div className="text-center space-y-1.5">
            <h2 id="test-series-faq-heading" className="text-2xl font-black text-slate-900">
              Frequently Asked Questions
            </h2>
            <p className="text-xs text-slate-500">Test Series registration, pattern &amp; Indore campus hybrid doubts</p>
          </div>

          <div className="space-y-3">
            {FAQ_ITEMS.map((item) => (
              <details
                key={item.q}
                className="group bg-white rounded-2xl border border-slate-200 open:border-brand-navy/40 shadow-xs overflow-hidden"
              >
                <summary className="list-none flex items-center justify-between gap-4 px-5 py-4 text-sm font-bold text-slate-900 cursor-pointer hover:bg-slate-50 transition">
                  <span>{item.q}</span>
                  <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0 transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="px-5 pb-4 pt-1 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100">
                  {item.a}
                </div>
              </details>
            ))}
          </div>
        </section>

      </div>

      {/* Sticky Mobile Checkout Bar */}
      <div className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 px-4 py-3 flex items-center justify-between gap-3 sm:hidden shadow-2xl">
        <div>
          <span className="text-[10px] font-bold uppercase text-slate-400 block">{track.shortTag}</span>
          <div className="flex items-baseline gap-1.5">
            <strong className="text-lg font-black text-slate-900 tabular-nums">{formatINR(onlinePassFee)}</strong>
            <span className="text-xs text-slate-400 line-through tabular-nums">{formatINR(onlineMrp)}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onBuyTestSeries}
          className="px-5 py-2.5 rounded-xl bg-brand-navy text-brand-yellow font-black text-xs uppercase tracking-wider shadow-md"
        >
          Buy Pass &rarr;
        </button>
      </div>
    </div>
  );
}
