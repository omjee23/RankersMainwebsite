import React, { useState, useEffect } from 'react';
import {
  Clock,
  Bell,
  CheckCircle2,
  Download,
  FileText,
  Zap,
  Target,
  BookOpen,
  ShieldCheck,
  AlertCircle,
  X,
  CreditCard,
  Printer,
  Lock,
  RefreshCw,
  LogOut
} from 'lucide-react';
import { api } from '../services/api';
import RankexLogo, { RankexBrandText } from './RankexLogo';
import OpenLiveSessionsSection from './OpenLiveSessionsSection';

const RANKEX_SUBJECTS = [
  { name: 'Physics', questions: 10, marks: 40, icon: '⚡', color: 'from-amber-500 to-yellow-500' },
  { name: 'Chemistry', questions: 10, marks: 40, icon: '🧪', color: 'from-emerald-500 to-teal-500' },
  { name: 'Mathematics / Biology', questions: 10, marks: 40, icon: '📐', color: 'from-blue-500 to-cyan-500' },
  { name: 'Mental Ability & Aptitude', questions: 10, marks: 40, icon: '🧠', color: 'from-purple-500 to-indigo-500' }
];

const TIME_SLOT_OPTIONS = [
  'Flexible 60-Mins Online CBT Window',
  '10:00 AM – 11:30 AM (Morning Batch)',
  '02:00 PM – 03:30 PM (Afternoon Batch)',
  '06:00 PM – 07:30 PM (Evening Batch)'
];

export default function RankXDashboardView({
  user,
  onLaunchExam,
  onOpenPayment,
  onLogout
}) {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview', 'materials', 'syllabus', 'admit-card'
  const [regData, setRegData] = useState(null);
  const [isPaid, setIsPaid] = useState(Boolean(user?.isPaid));
  const [activeExamId, setActiveExamId] = useState('test-rankex-2027-class11');
  const [activeExamMeta, setActiveExamMeta] = useState(null);
  const [feeConfig, setFeeConfig] = useState(null);
  const [slotData, setSlotData] = useState(null);
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlot, setRescheduleSlot] = useState(TIME_SLOT_OPTIONS[0]);
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleNotice, setRescheduleNotice] = useState('');
  const [paymentWarningModalOpen, setPaymentWarningModalOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [materials, setMaterials] = useState([]);
  const [materialsLoading, setMaterialsLoading] = useState(true);
  const [materialFilter, setMaterialFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const studentMobile = user?.mobile ? String(user.mobile).replace(/\D/g, '').slice(-10) : '';
  const studentName = user?.fullName || 'RANKEX Aspirant';
  const studentStream = user?.targetStream || regData?.stream || 'IIT_JEE';
  const rankxFeeAmount = feeConfig?.rankxFee !== undefined ? feeConfig.rankxFee : 100;

  // Load registration, payment status, fee config, active paper & real study materials
  useEffect(() => {
    api.getFeeConfig().then(res => {
      if (res && res.data) setFeeConfig(res.data);
    }).catch(() => {});

    api.getAvailableExams({ category: 'RANKEX' }).then(res => {
      if (Array.isArray(res?.data) && res.data.length > 0) {
        const active = res.data.find((e) => e.active) || res.data[0];
        setActiveExamMeta(active);
        setActiveExamId(active?.id || null);
      } else {
        setActiveExamMeta(null);
        setActiveExamId(null);
      }
    }).catch(() => {});

    setMaterialsLoading(true);
    api.getStudyMaterials().then(res => {
      if (Array.isArray(res?.data)) {
        const filtered = res.data.filter(
          (m) =>
            m.id?.toLowerCase().includes('rankx') ||
            m.title?.toUpperCase().includes('RANKEX') ||
            m.stream === 'ALL' ||
            (studentStream && m.stream === studentStream)
        );
        setMaterials(filtered);
      } else {
        setMaterials([]);
      }
      setMaterialsLoading(false);
    }).catch(() => {
      setMaterials([]);
      setMaterialsLoading(false);
    });

    if (studentMobile) {
      const localSlot = localStorage.getItem(`rp_rankx_slot_${studentMobile}`);
      if (localSlot) {
        try {
          const parsed = JSON.parse(localSlot);
          setSlotData(parsed);
          setRescheduleDate(parsed.date || '');
          setRescheduleSlot(parsed.timeSlot || TIME_SLOT_OPTIONS[0]);
        } catch (e) {}
      }

      api.checkRankXStatus(studentMobile).then(res => {
        if (res?.data) {
          setIsPaid(Boolean(res.data.isPaid));
          if (res.data.examId) setActiveExamId(res.data.examId);
          if (res.data.registration) {
            setRegData(res.data.registration);
            if (res.data.registration.examDate || res.data.registration.examTiming) {
              setSlotData(prev => ({
                ...prev,
                date: res.data.registration.examDate || prev?.date || '',
                timeSlot: res.data.registration.examTiming || prev?.timeSlot || TIME_SLOT_OPTIONS[0]
              }));
              if (res.data.registration.examDate) {
                setRescheduleDate(res.data.registration.examDate);
              }
            }
          }
        }
      }).catch(() => {});

      api.getRankXNotifications(studentMobile).then(res => {
        if (Array.isArray(res?.data?.notifications)) {
          setNotifications(res.data.notifications);
          const unread = res.data.notifications.filter(n => n.unread).length;
          setUnreadNotifCount(unread);
        }
      }).catch(() => {});
    }

    api.getMyRankX().then(res => {
      if (res?.data) {
        setRegData(res.data);
        const minFee = feeConfig?.rankxFee !== undefined ? feeConfig.rankxFee : 100;
        const paidStatus =
          res.data.paymentStatus === 'PAID' ||
          res.data.paymentStatus === 'PAID_OR_WAIVED' ||
          (minFee > 0 ? Number(res.data.feePaid || 0) >= minFee : true);
        setIsPaid(Boolean(paidStatus));
        if (res.data.examDate || res.data.examTiming) {
          setSlotData(prev => ({
            ...prev,
            date: res.data.examDate || prev?.date || '',
            timeSlot: res.data.examTiming || prev?.timeSlot || TIME_SLOT_OPTIONS[0]
          }));
          if (res.data.examDate) setRescheduleDate(res.data.examDate);
        }
      }
    }).catch(() => {});
  }, [studentMobile, studentStream]);

  // Handle Reschedule Slot
  const handleSaveReschedule = async () => {
    setRescheduling(true);
    setRescheduleNotice('');
    try {
      await api.scheduleRankXSlot({
        mobile: studentMobile,
        studentId: user?.id,
        scheduledDate: rescheduleDate || null,
        scheduledTimeSlot: rescheduleSlot,
        examMode: regData?.examMode || 'ONLINE',
        centreId: regData?.centreId || 'cbt-online'
      });

      const updatedSlot = {
        date: rescheduleDate,
        timeSlot: rescheduleSlot,
        mode: regData?.examMode || 'ONLINE',
        scheduledAt: new Date().toISOString()
      };
      setSlotData(updatedSlot);
      if (studentMobile) {
        localStorage.setItem(`rp_rankx_slot_${studentMobile}`, JSON.stringify(updatedSlot));
      }
      setRescheduleModalOpen(false);
      setRescheduleNotice(`Slot updated: ${rescheduleDate || 'Flexible Window'} (${rescheduleSlot})`);
    } catch (err) {
      setRescheduleNotice('Unable to save slot right now. Please try again.');
      setRescheduleModalOpen(false);
    } finally {
      setRescheduling(false);
    }
  };

  // Launch Exam with Payment Gatekeeper & Live Paper Check
  const handleAttemptExamClick = () => {
    if (!isPaid) {
      setPaymentWarningModalOpen(true);
      return;
    }
    if (!activeExamId) {
      alert('Abhi koi RANKEX paper Live nahi hai. Jab Admin Live karega tab exam start hoga.');
      return;
    }
    if (onLaunchExam) {
      onLaunchExam(activeExamId);
    }
  };

  const handleDownloadMaterial = (mat) => {
    api.trackMaterialDownload(mat.id);
    const targetUrl = mat.fileUrl || mat.downloadUrl;
    if (targetUrl) {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const filteredMaterials = materials.filter(m => {
    const matchesFilter = materialFilter === 'ALL' || m.category === materialFilter;
    const matchesSearch = searchQuery === '' ||
      m.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.subject?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-slate-50 pb-16 font-sans">
      {/* Top Banner */}
      <div className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            
            {/* Left: Branding & Candidate Profile */}
            <div className="space-y-2">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="bg-white/95 px-3 py-1.5 rounded-xl shadow-xs border border-slate-700/60 inline-flex items-center">
                  <RankexLogo className="h-8 sm:h-9 w-auto" />
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 font-bold text-xs border border-slate-700">
                  Roll No: <strong className="text-white font-mono">{isPaid ? (regData?.rollNumber || 'Issued') : 'Unlocks after Payment'}</strong>
                </span>
                {isPaid ? (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 font-bold text-xs border border-emerald-500/30 flex items-center gap-1 tabular-nums">
                    <CheckCircle2 className="w-3.5 h-3.5" /> ₹{rankxFeeAmount} Fee Paid
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 font-bold text-xs border border-amber-500/30 flex items-center gap-1 tabular-nums">
                    <Lock className="w-3.5 h-3.5" /> CBT Locked (₹{rankxFeeAmount} Fee Pending)
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                Welcome, {studentName}
              </h1>
              <p className="text-xs text-slate-400">
                Target: <strong className="text-white">{studentStream.replace('_', '-')}</strong> &bull; Class: <strong className="text-white">{regData?.targetClass || user?.targetClass || '11th'}</strong> &bull; Mode: <strong className="text-white">{regData?.examMode || 'ONLINE CBT'}</strong>
              </p>
            </div>

            {/* Right: Notifications & Logout (Browser URL handles Back) */}
            <div className="flex items-center gap-2.5 flex-wrap">
              {/* Notifications */}
              <div className="relative">
                <button
                  onClick={() => {
                    setIsNotifOpen(!isNotifOpen);
                    setUnreadNotifCount(0);
                  }}
                  className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition relative cursor-pointer"
                  title="RANKEX Notifications"
                  aria-label="RANKEX Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotifCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-black flex items-center justify-center">
                      {unreadNotifCount}
                    </span>
                  )}
                </button>

                {isNotifOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 text-slate-900 p-4 z-50 animate-in fade-in">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <span className="text-xs font-extrabold uppercase text-slate-700">RANKEX Alerts ({notifications.length})</span>
                      <button onClick={() => setIsNotifOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer" aria-label="Close notifications">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto mt-2 space-y-2">
                      {notifications.length > 0 ? (
                        notifications.map(n => (
                          <div key={n.id} className="pt-2 text-left">
                            <p className="text-xs font-extrabold text-slate-900">{n.title}</p>
                            <p className="text-[11px] text-slate-600 mt-0.5">{n.message}</p>
                            <span className="text-[9px] text-slate-400 block mt-1">
                              {new Date(n.timestamp).toLocaleDateString()}
                            </span>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-slate-400 py-4 text-center">No new notifications yet.</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Logout RANKEX */}
              {onLogout && (
                <button
                  onClick={onLogout}
                  className="px-3.5 py-2 rounded-xl bg-red-950/60 hover:bg-red-600 text-red-300 hover:text-white text-xs font-bold border border-red-800/60 hover:border-red-600 transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                  title="Logout from RANKEX Portal"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
              )}
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 mt-6 overflow-x-auto border-t border-slate-800 pt-4">
            <button
              onClick={() => setActiveTab('overview')}
              className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'overview'
                  ? 'bg-brand-yellow text-brand-navy shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Target className="w-4 h-4" />
              <span>Exam Overview &amp; Slot</span>
            </button>

            <button
              onClick={() => setActiveTab('syllabus')}
              className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'syllabus'
                  ? 'bg-brand-yellow text-brand-navy shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Zap className="w-4 h-4" />
              <span>Exam Pattern (160 Marks)</span>
            </button>

            <button
              onClick={() => setActiveTab('materials')}
              className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'materials'
                  ? 'bg-brand-yellow text-brand-navy shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Study Materials &amp; Mock Tests</span>
            </button>

            <button
              onClick={() => setActiveTab('admit-card')}
              className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'admit-card'
                  ? 'bg-brand-yellow text-brand-navy shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Printer className="w-4 h-4" />
              <span>Official Admit Card</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-6">

        {/* Unpaid Gatekeeper Banner (Portal Accessible, CBT Strictly Locked) */}
        {!isPaid && (
          <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 border-2 border-amber-300 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm animate-in fade-in">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-black flex-shrink-0 shadow-xs">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-black text-sm text-slate-900">
                  RANKEX CBT Exam Hall &amp; Admit Card Locked &bull; ₹{rankxFeeAmount} Fee Pending
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Aap RANKEX portal, exam pattern &amp; syllabus free dekh sakte hain. CBT test dene ke liye ₹{rankxFeeAmount} registration fee complete karna zaroori hai.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenPayment}
              className="px-5 py-3 bg-brand-navy hover:bg-slate-800 text-brand-yellow rounded-2xl font-black text-xs uppercase tracking-wider shadow-md transition flex items-center gap-2 whitespace-nowrap self-end sm:self-center cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              <span>Pay ₹{rankxFeeAmount} &amp; Unlock CBT</span>
            </button>
          </div>
        )}

        {rescheduleNotice && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center justify-between gap-3">
            <span>{rescheduleNotice}</span>
            <button type="button" onClick={() => setRescheduleNotice('')} className="text-emerald-700 hover:text-emerald-950 cursor-pointer" aria-label="Dismiss notice">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        
        {/* ======================================================== */}
        {/* TAB 1: OVERVIEW & SLOT MANAGEMENT                        */}
        {/* ======================================================== */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            
            {/* Slot Card & Exam Launch Banner */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
                
                {/* Left 2 Cols: Slot Details */}
                <div className="lg:col-span-2 space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      <RankexBrandText suffix="2027 Online Examination Window" />
                    </span>
                  </div>

                  <h2 className="text-2xl font-black text-slate-900">
                    Scheduled Test Date:{' '}
                    <span className="text-brand-navy underline decoration-brand-yellow decoration-4">
                      {slotData?.date || 'Flexible CBT Window (Pick a Date)'}
                    </span>
                  </h2>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-xl font-bold">
                      <Clock className="w-4 h-4 text-slate-500" />
                      <span>{slotData?.timeSlot || TIME_SLOT_OPTIONS[0]}</span>
                    </div>
                    <div className="flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-xl font-bold">
                      <Target className="w-4 h-4 text-slate-500" />
                      <span>
                        {activeExamMeta?.totalMarks || 160} Marks &bull; {activeExamMeta?.totalQuestions || 40} Questions &bull; {activeExamMeta?.durationMinutes || 60} Mins
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-xl font-bold">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      <span>All-India Online CBT (Proctored)</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-500 leading-relaxed">
                    You can browse syllabus and prep materials anytime, and <strong>schedule or reschedule your slot</strong> before starting the CBT exam.
                  </p>

                  {/* Reschedule Button */}
                  <div className="pt-2">
                    <button
                      onClick={() => setRescheduleModalOpen(true)}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold transition flex items-center gap-2 border border-slate-300 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-slate-600" />
                      <span>{slotData?.date ? 'Reschedule Date / Timing Slot' : 'Pick Exam Date / Timing Slot'}</span>
                    </button>
                  </div>
                </div>

                {/* Right Col: Primary Call To Action */}
                <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white text-center space-y-4 shadow-lg">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto ${isPaid ? 'bg-brand-yellow/20 text-brand-yellow' : 'bg-amber-500/20 text-amber-300'}`}>
                    {isPaid ? <Zap className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
                  </div>

                  <div>
                    <h3 className="text-base font-extrabold text-white">
                      Online CBT Exam Hall
                    </h3>
                    <p className="text-xs text-slate-300 mt-1">
                      {isPaid
                        ? 'Your test portal is unlocked! You can start right now.'
                        : `₹${rankxFeeAmount} registration fee required before launching CBT exam.`}
                    </p>
                  </div>

                  <button
                    onClick={handleAttemptExamClick}
                    className={`w-full py-3.5 rounded-xl font-black text-xs uppercase tracking-wider transition flex items-center justify-center gap-2 shadow-md cursor-pointer ${
                      isPaid
                        ? 'bg-brand-yellow hover:bg-[#e6a500] text-brand-navy'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {isPaid ? (
                      <>
                        <Zap className="w-4 h-4" />
                        <span>Start CBT Exam Hall</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" />
                        <span>Pay ₹{rankxFeeAmount} to Start CBT</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => setActiveTab('syllabus')}
                    className="text-[11px] font-bold text-slate-400 hover:text-white underline block mx-auto transition cursor-pointer"
                  >
                    Want to prepare first? View Exam Pattern &rarr;
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-1">
                <span className="text-[10px] font-extrabold uppercase text-slate-400">Total Marks</span>
                <p className="text-2xl font-black text-slate-900 tabular-nums">{activeExamMeta?.totalMarks || 160} Marks</p>
                <span className="text-xs text-slate-500 font-medium">{activeExamMeta?.totalQuestions || 40} Objective Questions</span>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-1">
                <span className="text-[10px] font-extrabold uppercase text-slate-400">Duration</span>
                <p className="text-2xl font-black text-slate-900 tabular-nums">{activeExamMeta?.durationMinutes || 60} Minutes</p>
                <span className="text-xs text-slate-500 font-medium">Continuous Online CBT</span>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-1">
                <span className="text-[10px] font-extrabold uppercase text-slate-400">Marking Scheme</span>
                <p className="text-2xl font-black text-emerald-600">+4 / -1</p>
                <span className="text-xs text-slate-500 font-medium">+4 Correct, -1 Negative</span>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-1">
                <span className="text-[10px] font-extrabold uppercase text-slate-400">Max Scholarship</span>
                <p className="text-2xl font-black text-amber-500">100% Waiver</p>
                <span className="text-xs text-slate-500 font-medium">Direct Super-30 Admission</span>
              </div>
            </div>

            {/* Four Subject Pills */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <h3 className="text-base font-extrabold text-slate-900">
                <RankexBrandText suffix="2027 Section Breakdown" />
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {RANKEX_SUBJECTS.map((sub, i) => (
                  <div key={i} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-2xl">{sub.icon}</span>
                      <span className="text-[10px] font-black uppercase bg-white px-2 py-0.5 rounded-full border border-slate-200 text-slate-700">
                        {sub.questions} Qs &bull; {sub.marks} Marks
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900">{sub.name}</h4>
                    <p className="text-[11px] text-slate-500">Concept application, formula mastery &amp; logical reasoning.</p>
                  </div>
                ))}
              </div>
            </div>

            <OpenLiveSessionsSection user={user} portalLabel="RANKEX 2027" />
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: SYLLABUS & PATTERN DETAILS                        */}
        {/* ======================================================== */}
        {activeTab === 'syllabus' && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Official Examination Pattern
              </span>
              <h2 className="text-2xl font-black text-slate-900">
                <RankexBrandText suffix="2027 Comprehensive Syllabus &amp; Subject Weightage" />
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Specially curated by Kota Senior Faculty to assess aptitude, analytical reasoning and foundational concepts.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <span>⚡ Physics (10 Questions &bull; 40 Marks)</span>
                </h3>
                <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
                  <li>Kinematics, Laws of Motion &amp; Work-Energy-Power</li>
                  <li>Gravitation, Fluid Mechanics &amp; Properties of Matter</li>
                  <li>Thermodynamics, Heat Transfer &amp; Kinetic Theory</li>
                  <li>Electrostatics, Current Electricity &amp; Magnetism basics</li>
                </ul>
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <span>🧪 Chemistry (10 Questions &bull; 40 Marks)</span>
                </h3>
                <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
                  <li>Atomic Structure &amp; Periodic Classification</li>
                  <li>Chemical Bonding &amp; Molecular Structure</li>
                  <li>Basic Concepts of Chemistry (Mole Concept &amp; Stoichiometry)</li>
                  <li>General Organic Chemistry (GOC) &amp; Nomenclature</li>
                </ul>
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <span>📐 Mathematics / Biology (10 Questions &bull; 40 Marks)</span>
                </h3>
                <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
                  <li><strong>For JEE:</strong> Quadratic Equations, Sequences &amp; Series, Trigonometry &amp; Coordinate Geometry.</li>
                  <li><strong>For NEET:</strong> Cell Biology, Genetics &amp; Evolution, Human Physiology &amp; Plant Morphology.</li>
                </ul>
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <span>🧠 Mental Ability &amp; Aptitude (10 Questions &bull; 40 Marks)</span>
                </h3>
                <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
                  <li>Number Series, Letter Coding &amp; Decoding</li>
                  <li>Blood Relations, Direction Sense &amp; Venn Diagrams</li>
                  <li>Data Interpretation &amp; Mathematical Puzzles</li>
                  <li>Pattern recognition &amp; Non-verbal spatial reasoning</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 3: STUDY MATERIALS & MOCK PAPERS                      */}
        {/* ======================================================== */}
        {activeTab === 'materials' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    High-Yield Preparation Desk
                  </span>
                  <h2 className="text-2xl font-black text-slate-900">
                    <RankexBrandText suffix="2027 Sample Mock Papers &amp; Handbooks" />
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  {['ALL', 'PDF', 'PYQ', 'NOTES'].map(cat => (
                    <button
                      key={cat}
                      onClick={() => setMaterialFilter(cat)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                        materialFilter === cat
                          ? 'bg-brand-navy text-brand-yellow font-black'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Grid of Real Materials */}
              {materialsLoading ? (
                <div className="py-10 text-center text-xs text-slate-400 font-semibold">
                  Loading official study materials...
                </div>
              ) : filteredMaterials.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-center space-y-2">
                  <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-bold text-slate-700">No RANKEX Study Materials Uploaded Yet</p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Jaise hi Admin Study Material Hub me PDF / notes upload karenge, wo yahan real-time show honge.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  {filteredMaterials.map(mat => (
                    <div key={mat.id} className="p-5 rounded-2xl border border-slate-200 hover:border-brand-yellow/60 transition bg-slate-50/50 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-10 h-10 rounded-xl bg-brand-yellow/20 text-brand-navy flex items-center justify-center font-bold text-xs flex-shrink-0">
                          <FileText className="w-5 h-5 text-brand-navy" />
                        </div>
                        <div className="flex-1">
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                            {mat.subject} &bull; {mat.category}
                          </span>
                          <h4 className="text-xs sm:text-sm font-bold text-slate-900 mt-1 leading-snug">
                            {mat.title}
                          </h4>
                        </div>
                      </div>

                      {mat.description && (
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          {mat.description}
                        </p>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 text-xs text-slate-500">
                        <span>{mat.fileSize ? `Size: ${mat.fileSize}` : 'Official Material'}</span>
                        {mat.fileUrl || mat.downloadUrl ? (
                          <button
                            onClick={() => handleDownloadMaterial(mat)}
                            className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-brand-yellow text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Open / Download</span>
                          </button>
                        ) : (
                          <span className="text-[11px] font-semibold text-slate-400">File pending upload</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 4: OFFICIAL ADMIT CARD (LOCKED UNTIL FEE PAID)       */}
        {/* ======================================================== */}
        {activeTab === 'admit-card' && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6 max-w-3xl mx-auto">
            {!isPaid ? (
              <div className="py-10 text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
                  <Lock className="w-8 h-8" />
                </div>
                <div className="space-y-1.5">
                  <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 font-black text-[10px] uppercase tracking-wider">
                    Fee Payment Required
                  </span>
                  <h3 className="text-xl font-black text-slate-900">
                    Official Admit Card is Locked
                  </h3>
                  <p className="text-xs text-slate-600 max-w-md mx-auto">
                    Your official RANKEX Roll Number, QR Hall Ticket, and CBT Exam Hall access unlock automatically once the ₹{rankxFeeAmount} registration fee is paid.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenPayment}
                  className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider shadow-md transition inline-flex items-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Pay ₹{rankxFeeAmount} &amp; Unlock Admit Card</span>
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase text-slate-400">Hall Ticket</span>
                    <h3 className="text-xl font-black text-slate-900">
                      <RankexBrandText suffix="2027 Official Admit Card" />
                    </h3>
                  </div>
                  <button
                    onClick={() => window.print()}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-brand-yellow text-xs font-extrabold flex items-center gap-2 transition cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print Admit Card</span>
                  </button>
                </div>

                <div className="p-6 rounded-2xl border-2 border-slate-900 space-y-6 bg-slate-50/30">
                  <div className="flex items-center justify-between border-b border-slate-300 pb-4">
                    <div className="flex items-center gap-3">
                      <RankexLogo className="h-8 w-auto" />
                      <div>
                        <h4 className="text-base font-black text-slate-900">RANKERSPATH INDORE</h4>
                        <p className="text-[11px] text-slate-600">All-India Talent Search &amp; Scholarship Entrance Examination</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-mono font-bold text-slate-700">Roll No: {regData?.rollNumber || 'Issued'}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="text-slate-400 font-bold uppercase text-[10px]">Candidate Name</span>
                      <p className="font-extrabold text-slate-900 text-sm">{studentName}</p>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold uppercase text-[10px]">Mobile Number</span>
                      <p className="font-extrabold text-slate-900 text-sm">{studentMobile || 'Registered'}</p>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold uppercase text-[10px]">Target Stream &amp; Class</span>
                      <p className="font-extrabold text-slate-900 text-sm">{studentStream.replace('_', '-')} &bull; Class {regData?.targetClass || user?.targetClass || '11th'}</p>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold uppercase text-[10px]">Examination Date</span>
                      <p className="font-extrabold text-slate-900 text-sm">{slotData?.date || 'Flexible CBT Window'}</p>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold uppercase text-[10px]">Exam Timing Window</span>
                      <p className="font-extrabold text-slate-900 text-sm">{slotData?.timeSlot || TIME_SLOT_OPTIONS[0]}</p>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold uppercase text-[10px]">Exam Hall Location</span>
                      <p className="font-extrabold text-slate-900 text-sm">{regData?.centreName || 'Rankers Online CBT Examination Hall'}</p>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    <strong>Instructions for Candidate:</strong> Please login 15 minutes before the test window. Keep your paper &amp; pen ready for rough calculations. Ensure continuous internet connectivity during the {activeExamMeta?.durationMinutes || 60}-minute duration.
                  </div>
                </div>
              </>
            )}
          </div>
        )}

      </div>

      {/* ======================================================== */}
      {/* MODAL 1: RESCHEDULE SLOT MODAL                           */}
      {/* ======================================================== */}
      {rescheduleModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-slate-200 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <RefreshCw className="w-5 h-5 text-brand-navy" />
                <h3 className="text-base font-extrabold text-slate-900">Reschedule Test Slot</h3>
              </div>
              <button onClick={() => setRescheduleModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Select New Test Date</label>
                <input
                  type="date"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold focus:ring-2 focus:ring-brand-yellow focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Select Time Window</label>
                <select
                  value={rescheduleSlot}
                  onChange={(e) => setRescheduleSlot(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold focus:ring-2 focus:ring-brand-yellow focus:outline-none"
                >
                  {TIME_SLOT_OPTIONS.map((slot, i) => (
                    <option key={i} value={slot}>{slot}</option>
                  ))}
                </select>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-600 text-[11px]">
                ℹ️ You can reschedule as many times as needed to ensure you are well-prepared before sitting for the exam.
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={rescheduling}
                onClick={handleSaveReschedule}
                className="flex-1 py-2.5 rounded-xl bg-brand-yellow hover:bg-[#e6a500] text-brand-navy font-black text-xs uppercase tracking-wider transition shadow-sm"
              >
                {rescheduling ? 'Saving...' : 'Confirm Reschedule'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: PAYMENT REQUIRED GATEKEEPER MODAL               */}
      {/* ======================================================== */}
      {paymentWarningModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-amber-200 animate-in zoom-in-95 text-center">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-black text-slate-900">
                ₹{rankxFeeAmount} Registration Fee Required
              </h3>
              <p className="text-xs text-slate-600">
                To unlock and enter the <strong>RANKEX 2027 Online CBT Exam Hall</strong>, please complete the ₹{rankxFeeAmount} registration fee.
              </p>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-left text-xs space-y-1">
              <p className="font-bold text-slate-800">Why ₹{rankxFeeAmount} Fee?</p>
              <ul className="text-slate-600 text-[11px] list-disc list-inside space-y-0.5">
                <li>100% adjustable against your classroom course fee on admission.</li>
                <li>Generates official verified Admit Card &amp; All-India Rank.</li>
                <li>Qualifies you for up to 100% Tuition Fee Scholarship.</li>
              </ul>
            </div>

            <div className="space-y-2 pt-2">
              <button
                onClick={() => {
                  setPaymentWarningModalOpen(false);
                  if (onOpenPayment) onOpenPayment();
                }}
                className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider transition shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                <span>Pay ₹{rankxFeeAmount} via Cashfree PG &rarr;</span>
              </button>

              <button
                onClick={() => {
                  setPaymentWarningModalOpen(false);
                }}
                className="w-full py-2.5 rounded-xl text-slate-600 hover:text-slate-900 font-bold text-xs cursor-pointer"
              >
                Continue Exploring Portal First
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
