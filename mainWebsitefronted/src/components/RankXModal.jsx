import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Check,
  CheckCircle2,
  Printer,
  Calendar,
  Clock,
  AlertCircle,
  CreditCard,
  Smartphone,
  Building,
  Lock,
  ShieldCheck,
  Zap,
  ArrowRight,
  LogIn,
  UserPlus,
  Eye,
  EyeOff,
  Mail,
  LogOut,
  Pencil
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { api } from '../services/api';
import { openCashfreeCheckout } from '../utils/cashfree';
import { DYNAMIC_CLASS_OPTIONS, ALL_CLASSES } from './RSATPaymentModal';
import RankexLogo, { RankexBrandText } from './RankexLogo';

const ONLINE_CBT_CENTRE = {
  id: 'cbt-online',
  name: 'Rankers All-India Online CBT Exam Hall',
  address: 'Online CBT Examination Hall (Exam Link active in Student Dashboard)',
  city: 'Online'
};

export default function RankXModal({
  isOpen,
  onClose,
  user,
  onLoginSuccess,
  onLogout,
  onRequireLogin,
  onLaunchOnlineExam,
  onOpenRankXDashboard
}) {
  const [step, setStep] = useState('FORM'); // 'FORM', 'PAYMENT', 'ADMIT_CARD'
  const [loading, setLoading] = useState(false);
  const [admitCard, setAdmitCard] = useState(null);
  const [selectedGateway] = useState('CASHFREE'); // Exclusive PG: Cashfree Payments PG v3
  const [paymentMethod, setPaymentMethod] = useState('UPI'); // 'UPI', 'CARD', 'NETBANKING'
  const [selectedUpiApp, setSelectedUpiApp] = useState('Google Pay');
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');
  const [feeConfig, setFeeConfig] = useState(null);
  const [paymentError, setPaymentError] = useState('');
  const dialogPanelRef = useRef(null);
  const pressedOutsideRef = useRef(false);

  const hasPaidRegistration = (reg) =>
    Boolean(
      reg &&
        (reg.paymentStatus === 'PAID' ||
          reg.paymentStatus === 'PAID_OR_WAIVED' ||
          Number(reg.feePaid || 0) > 0)
    );

  // Load Admin-configured fee structure
  useEffect(() => {
    if (isOpen) {
      api.getFeeConfig().then(res => {
        if (res && res.data) setFeeConfig(res.data);
      }).catch(err => console.warn('Could not fetch fee config in RankXModal:', err));
    }
  }, [isOpen]);

  const rankxFeeAmount = feeConfig?.rankxFee !== undefined ? feeConfig.rankxFee : 100;

  // Direct In-Modal Authentication state
  const [authMode, setAuthMode] = useState('SIGNIN'); // 'SIGNIN' or 'SIGNUP'
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [formData, setFormData] = useState({
    studentName: user?.fullName || '',
    fatherName: '',
    mobile: user?.mobile || '',
    email: user?.email || '',
    targetClass: 'Class 11',
    stream: user?.targetStream || 'IIT_JEE',
    schoolName: '',
    examMode: 'ONLINE',
    centreId: ONLINE_CBT_CENTRE.id,
    centreName: ONLINE_CBT_CENTRE.name,
    centreAddress: ONLINE_CBT_CENTRE.address,
    city: 'Online'
  });

  useEffect(() => {
    if (isOpen) {
      if (user) {
        setFormData(prev => ({
          ...prev,
          studentName: user.fullName || prev.studentName,
          mobile: user.mobile || prev.mobile,
          email: user.email || prev.email,
          stream: user.targetStream || prev.stream
        }));
        if (user.email) setAuthEmail(user.email);
      }

      // Check if student already has a PAID registered RANKEX admit card
      api.getMyRankX().then(res => {
        if (res.data && hasPaidRegistration(res.data)) {
          setAdmitCard(res.data);
          setStep('ADMIT_CARD');
        } else if (user) {
          setStep('PAYMENT');
        }
      }).catch(e => {
        console.warn('getMyRankX error:', e);
        if (user) setStep('PAYMENT');
      });
    } else {
      setStep('FORM');
      setAuthError('');
      setPaymentError('');
      setLoading(false);
    }
  }, [isOpen, user]);

  useEffect(() => {
    setPaymentError('');
  }, [step, paymentMethod, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !loading && !authLoading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, authLoading, onClose]);

  const handleStudentLogin = async (e) => {
    if (e) e.preventDefault();
    setAuthError('');
    if (!authEmail.trim() || !authPassword.trim()) {
      setAuthError('Please enter both registered email/mobile and password');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await api.studentRankXLogin({
        email: authEmail.trim(),
        password: authPassword.trim()
      });
      if (res.success && res.data?.user) {
        if (onLoginSuccess) onLoginSuccess(res.data.user);
        setFormData(prev => ({
          ...prev,
          studentName: res.data.user.fullName || prev.studentName,
          email: res.data.user.email || authEmail.trim(),
          mobile: res.data.user.mobile || prev.mobile,
          stream: res.data.user.targetStream || prev.stream,
          targetClass: res.data.user.targetClass || prev.targetClass
        }));
        // Only open Admit Card immediately if registration fee is actually PAID
        if (res.data.registration && hasPaidRegistration(res.data.registration)) {
          setAdmitCard(res.data.registration);
          setStep('ADMIT_CARD');
          return;
        }
        setStep('PAYMENT');
      } else {
        setAuthError(res.message || 'Invalid email or password. Please try again or create an account.');
      }
    } catch (err) {
      setAuthError(err.message || 'Login failed. Please check network connection.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleStudentSignup = async (e) => {
    if (e) e.preventDefault();
    setAuthError('');
    if (!formData.studentName.trim()) {
      setAuthError('Please enter student full name');
      return;
    }
    if (!formData.mobile || formData.mobile.length < 10) {
      setAuthError('Please enter a valid 10-digit mobile number');
      return;
    }
    if (!authEmail.trim() || !authEmail.includes('@')) {
      setAuthError('Please enter a valid email address');
      return;
    }
    if (!authPassword || authPassword.length < 6) {
      setAuthError('Password must be at least 6 characters long');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await api.studentRankXSignup({
        fullName: formData.studentName.trim(),
        email: authEmail.trim(),
        mobile: formData.mobile.trim(),
        password: authPassword.trim(),
        targetStream: formData.stream,
        targetClass: formData.targetClass
      });
      if (res.success && res.data?.user) {
        if (onLoginSuccess) onLoginSuccess(res.data.user);
        setFormData(prev => ({
          ...prev,
          studentName: res.data.user.fullName,
          email: res.data.user.email,
          mobile: res.data.user.mobile
        }));
        setStep('PAYMENT');
      } else {
        setAuthError(res.message || 'Registration failed. Please try again.');
      }
    } catch (err) {
      setAuthError(err.message || 'Registration request failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  if (!isOpen) return null;

  // Stream change handler
  const handleStreamChange = (newStream) => {
    const classList = DYNAMIC_CLASS_OPTIONS[newStream] || ALL_CLASSES;
    setFormData(prev => ({
      ...prev,
      stream: newStream,
      targetClass: classList[0] || 'Class 11'
    }));
  };

  // Step 1: Form Validation & Transition to Payment (For logged in user)
  const handleFormSubmit = (e) => {
    e.preventDefault();
    setAuthError('');
    if (!formData.studentName.trim()) {
      setAuthError('Please enter student full name.');
      return;
    }
    if (!formData.mobile || formData.mobile.length < 10) {
      setAuthError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setStep('PAYMENT');
  };

  const handleProcessCashfreePayment = async () => {
    setPaymentError('');
    setLoading(true);
    try {
      const studentName = formData.studentName || user?.fullName || 'RANKEX Aspirant';
      const studentMobile = formData.mobile || user?.mobile || '';
      const studentEmail = formData.email || user?.email || authEmail || `${studentMobile}@student.rankerspath.in`;

      // 1. Create Cashfree PG v3 Order
      const orderRes = await api.createCashfreeOrder({
        amount: rankxFeeAmount,
        currency: 'INR',
        studentId: user?.id || null,
        orderNote: `RANKEX 2027 Fee - ${studentName}`,
        customerDetails: {
          name: studentName,
          phone: studentMobile,
          email: studentEmail
        },
        purpose: 'RANKEX_EXAM_FEE',
        customerNotes: {
          stream: formData.stream,
          targetClass: formData.targetClass,
          examMode: 'ONLINE',
          centre: ONLINE_CBT_CENTRE.name
        }
      });

      const orderData = orderRes.data || orderRes;
      const paymentSessionId = orderData.paymentSessionId || orderData.payment_session_id;
      const orderId = orderData.orderId || orderData.order_id;
      const cfEnv = orderData.environment;

      if (!orderRes.success || !paymentSessionId) {
        throw new Error(orderRes.message || 'Failed to initialize Cashfree payment session');
      }

      try {
        sessionStorage.setItem('rp_pending_cf_flow', 'RANKEX');
      } catch (_) {}

      // 2. Open Cashfree Checkout Modal
      const checkoutResult = await openCashfreeCheckout({
        paymentSessionId,
        environment: cfEnv,
        returnUrl: `${window.location.origin}/?cf_order_id=${orderId}`
      });

      // Even if user closed the modal right after paying by QR/UPI, verify once server-side first
      if (!checkoutResult || checkoutResult.cancelled || checkoutResult.redirected) {
        const silentVerify = await api.verifyCashfreePayment({
          order_id: orderId,
          paymentSessionId,
          orderAmount: rankxFeeAmount
        }).catch(() => null);
        if (!silentVerify || !silentVerify.success) {
          setLoading(false);
          return;
        }
      } else if (!checkoutResult.success) {
        const fallbackVerify = await api.verifyCashfreePayment({
          order_id: orderId,
          paymentSessionId,
          orderAmount: rankxFeeAmount
        }).catch(() => null);
        if (!fallbackVerify || !fallbackVerify.success) {
          throw new Error(checkoutResult.error?.message || 'Cashfree payment was not completed');
        }
      }

      // 3. Verify Cashfree Payment
      const verifyRes = await api.verifyCashfreePayment({
        order_id: orderId,
        paymentSessionId,
        orderAmount: rankxFeeAmount
      });

      if (!verifyRes || !verifyRes.success) {
        throw new Error(verifyRes?.message || 'Payment verification failed');
      }
      try {
        sessionStorage.removeItem('rp_pending_cf_flow');
      } catch (_) {}

      // 4. Complete RANKEX registration with verified payment
      const res = await api.registerRankX({
        ...formData,
        email: studentEmail,
        examMode: 'ONLINE',
        centreId: ONLINE_CBT_CENTRE.id,
        centreName: ONLINE_CBT_CENTRE.name,
        centreAddress: ONLINE_CBT_CENTRE.address,
        paymentMode: 'CASHFREE',
        transactionId: verifyRes.data?.cf_payment_id || orderId,
        orderId: orderId,
        gateway: 'CASHFREE'
      });

      setLoading(false);

      if (res.success && res.data) {
        setAdmitCard(res.data);
        setStep('ADMIT_CARD');
        try {
          confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
        } catch (e) {
          // ignore
        }
      } else {
        setPaymentError(res.message || 'Registration recording failed.');
      }
    } catch (err) {
      console.error('Cashfree payment failed:', err);
      setPaymentError(err.message || 'Cashfree payment could not be completed. Please try again.');
      setLoading(false);
    }
  };

  // Step 2B: Instant Demo / Test Payment (For quick evaluation without actual banking)
  const handleInstantTestPayment = async (mode = 'UPI_TEST') => {
    setPaymentError('');
    setLoading(true);
    const fakeTxnId = `TXN_TEST_${Date.now()}`;

    try {
      const res = await api.registerRankX({
        ...formData,
        examMode: 'ONLINE',
        centreId: ONLINE_CBT_CENTRE.id,
        centreName: ONLINE_CBT_CENTRE.name,
        centreAddress: ONLINE_CBT_CENTRE.address,
        paymentMode: mode,
        transactionId: fakeTxnId,
        orderId: `order_test_${Date.now()}`
      });

      setLoading(false);

      if (res.success && res.data) {
        setAdmitCard(res.data);
        setStep('ADMIT_CARD');
        confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
      } else {
        setPaymentError(res.message || 'Registration failed');
      }
    } catch (e) {
      setLoading(false);
      setPaymentError(e.message || 'Registration failed.');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const rankxStepsMeta = [
    { key: 'FORM', label: user ? 'Details' : 'Account' },
    { key: 'PAYMENT', label: `Pay ₹${rankxFeeAmount}` },
    { key: 'ADMIT_CARD', label: 'Admit Card & CBT' }
  ];
  const rankxCurrentIdx = Math.max(0, rankxStepsMeta.findIndex((s) => s.key === step));

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overscroll-contain animate-in fade-in"
      onPointerDown={(e) => {
        pressedOutsideRef.current = e.target === e.currentTarget;
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && e.target === e.currentTarget && !loading && !authLoading) {
          onClose();
        }
        pressedOutsideRef.current = false;
      }}
    >
      <div
        ref={dialogPanelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rankx-modal-title"
        className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden max-h-[92vh] flex flex-col"
      >
        
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-[#09122c] via-brand-navy to-[#132557] px-5 sm:px-6 py-4 text-white flex items-center justify-between gap-4 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="bg-white px-2.5 py-1.5 rounded-xl shadow-xs inline-flex items-center flex-shrink-0">
              <RankexLogo className="h-6 w-auto" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] uppercase font-bold tracking-wider text-brand-yellow">
                  <RankexBrandText suffix="2027" isDark={true} />
                </span>
                <span className="text-[10px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-400/25 px-2 py-0.5 rounded-full tabular-nums">
                  ₹{rankxFeeAmount} Adjustable Fee
                </span>
              </div>
              <h1 id="rankx-modal-title" className="text-base sm:text-lg font-extrabold text-white mt-0.5 truncate">
                {step === 'FORM' && 'RANKEX Scholarship Registration'}
                {step === 'PAYMENT' && 'Complete Registration Payment'}
                {step === 'ADMIT_CARD' && 'Admit Card & CBT Exam Hall'}
              </h1>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Close RANKEX modal"
            className="p-2 rounded-xl hover:bg-white/10 text-slate-300 hover:text-white transition cursor-pointer flex-shrink-0 disabled:opacity-40"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Sleek Segmented Progress Rail */}
        <div className="bg-slate-50 px-4 sm:px-6 py-3 border-b border-slate-200/80 flex-shrink-0">
          <ol className="flex items-center w-full" aria-label="RANKEX steps">
            {rankxStepsMeta.map((item, idx) => {
              const isCompleted = idx < rankxCurrentIdx;
              const isActive = idx === rankxCurrentIdx;
              return (
                <li
                  key={item.key}
                  className={`flex items-center ${idx < rankxStepsMeta.length - 1 ? 'flex-1' : ''}`}
                >
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold transition tabular-nums ${
                        isCompleted
                          ? 'bg-emerald-600 text-white'
                          : isActive
                          ? 'bg-brand-navy text-brand-yellow ring-4 ring-brand-navy/10'
                          : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {isCompleted ? <Check className="w-3 h-3" aria-hidden="true" /> : idx + 1}
                    </span>
                    <span
                      className={`text-[11px] font-bold ${
                        isActive ? 'text-slate-900' : isCompleted ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>
                  {idx < rankxStepsMeta.length - 1 && (
                    <div className={`h-0.5 flex-1 mx-2 rounded-full ${isCompleted ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain flex-1">
          
          {/* ======================================================== */}
          {/* STEP 1: AUTHENTICATION & CANDIDATE REGISTRATION          */}
          {/* ======================================================== */}
          {step === 'FORM' && (
            <div className="space-y-4 animate-in fade-in">
              {/* Highlight Banner */}
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-extrabold">
                    <RankexBrandText suffix="2027: Talent &amp; Excellence ka Mahasangram (160 Marks, 40 Qs, 1 Hr)" />
                  </p>
                  <p className="text-slate-600">
                    All-India <strong>Online CBT Scholarship Entrance Exam</strong> (Appear from Home via Smartphone / Laptop). Registration fee: <strong className="text-emerald-700">₹{rankxFeeAmount}</strong>.
                  </p>
                </div>
              </div>

              {/* USER ALREADY LOGGED IN */}
              {user ? (
                <form onSubmit={handleFormSubmit} className="space-y-4">
                  {/* Verified Student Session Card */}
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
                      <span className="text-emerald-900 font-semibold">
                        Logged in as: <strong className="font-bold text-slate-900">{user.fullName || formData.studentName}</strong> ({user.email || user.mobile})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        localStorage.removeItem('rp_rankx_token');
                        localStorage.removeItem('rp_rankx_user');
                        if (onLogout) onLogout();
                        else if (onLoginSuccess) onLoginSuccess(null);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 text-[11px] font-bold transition flex items-center gap-1 shadow-xs"
                      title="Logout from RANKEX"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Logout Account</span>
                    </button>
                  </div>

                  {/* Student Name & Mobile */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Student Full Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="Candidate name"
                        value={formData.studentName}
                        onChange={(e) => setFormData({ ...formData, studentName: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:ring-2 focus:ring-brand-yellow focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Mobile Number *</label>
                      <input
                        type="tel"
                        required
                        maxLength="10"
                        placeholder="10-digit mobile"
                        value={formData.mobile}
                        onChange={(e) => setFormData({ ...formData, mobile: e.target.value.replace(/\D/g, '') })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:ring-2 focus:ring-brand-yellow focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Target Stream & Class */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Target Stream *</label>
                      <select
                        value={formData.stream}
                        onChange={(e) => handleStreamChange(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-yellow"
                      >
                        <option value="IIT_JEE">IIT-JEE (JEE Main &amp; Advanced)</option>
                        <option value="NEET">Pre-Medical (NEET-UG)</option>
                        <option value="FOUNDATION">Foundation (Class 9th &amp; 10th)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Class *</label>
                      <select
                        value={formData.targetClass}
                        onChange={(e) => setFormData({ ...formData, targetClass: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-yellow"
                      >
                        {(DYNAMIC_CLASS_OPTIONS[formData.stream] || ALL_CLASSES).map(opt => (
                          <option key={opt} value={opt}>{opt === 'Class 11' ? 'Class 11th' : opt === 'Class 12' ? 'Class 12th' : opt}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Online CBT Exam Mode Badge */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-700 block">Exam Mode:</span>
                      <p className="font-extrabold text-slate-900 mt-0.5">💻 All-India Online CBT (From Home / Mobile / Laptop)</p>
                    </div>
                    <span className="text-[10px] font-black uppercase text-brand-navy bg-brand-yellow/40 px-2.5 py-1 rounded-full">
                      Online CBT
                    </span>
                  </div>

                  {/* Submit CTA */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-500 flex items-center gap-1 font-semibold">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      <span>₹{rankxFeeAmount} Fee 100% Adjustable Against Course Admission</span>
                    </span>

                    <button
                      type="submit"
                      className="px-6 py-3.5 bg-brand-yellow hover:bg-[#e6a500] text-brand-navy rounded-2xl font-black text-sm uppercase tracking-wider shadow-lg transition flex items-center gap-2 transform hover:scale-105 active:scale-95"
                    >
                      <span>Proceed to Pay ₹{rankxFeeAmount}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              ) : (
                /* USER NOT LOGGED IN: DIRECT EMAIL & PASSWORD AUTHENTICATION */
                <div className="space-y-4">
                  {/* Mode Switcher Tabs */}
                  <div className="bg-slate-100 p-1.5 rounded-2xl flex gap-1.5 border border-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('SIGNIN');
                        setAuthError('');
                      }}
                      className={`flex-1 py-2.5 rounded-xl text-xs font-black transition flex items-center justify-center gap-2 ${
                        authMode === 'SIGNIN'
                          ? 'bg-white text-brand-navy shadow-sm border border-slate-200/60'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <LogIn className="w-4 h-4 text-brand-navy" />
                      <span>Log In (Registered Student)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('SIGNUP');
                        setAuthError('');
                      }}
                      className={`flex-1 py-2.5 rounded-xl text-xs font-black transition flex items-center justify-center gap-2 ${
                        authMode === 'SIGNUP'
                          ? 'bg-white text-brand-navy shadow-sm border border-slate-200/60'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <UserPlus className="w-4 h-4 text-brand-navy" />
                      <span>New Student? Register for RANKEX</span>
                    </button>
                  </div>

                  {/* Auth Error Banner */}
                  {authError && (
                    <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2 font-semibold">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      <span>{authError}</span>
                    </div>
                  )}

                  {/* TAB 1: SIGN IN */}
                  {authMode === 'SIGNIN' ? (
                    <form onSubmit={handleStudentLogin} className="space-y-4">
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-900 mb-1">
                            Registered Email Address *
                          </label>
                          <div className="relative">
                            <input
                              type="email"
                              required
                              placeholder="student@example.com"
                              value={authEmail}
                              onChange={(e) => setAuthEmail(e.target.value)}
                              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:ring-2 focus:ring-brand-yellow focus:outline-none"
                            />
                            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-900 mb-1">
                            Student Password *
                          </label>
                          <div className="relative">
                            <input
                              type={showPassword ? 'text' : 'password'}
                              required
                              placeholder="••••••••"
                              value={authPassword}
                              onChange={(e) => setAuthPassword(e.target.value)}
                              className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:ring-2 focus:ring-brand-yellow focus:outline-none"
                            />
                            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
                            >
                              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-600">
                        💡 <strong>Direct Access:</strong> Logging in restores your RANKEX candidate profile and instantly loads your generated Admit Card.
                      </div>

                      <div className="pt-2 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('SIGNUP');
                            setAuthError('');
                          }}
                          className="text-xs text-brand-navy font-bold hover:underline"
                        >
                          New Candidate? Register
                        </button>

                        <button
                          type="submit"
                          disabled={authLoading}
                          className="px-6 py-3 bg-brand-navy text-brand-yellow hover:bg-slate-800 rounded-xl font-black text-xs uppercase tracking-wider shadow-md transition flex items-center gap-2 disabled:opacity-50"
                        >
                          {authLoading ? (
                            <span>Logging in...</span>
                          ) : (
                            <>
                              <span>Log In &amp; Continue</span>
                              <ArrowRight className="w-4 h-4" />
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  ) : (
                    /* TAB 2: SIGN UP */
                    <form onSubmit={handleStudentSignup} className="space-y-4">
                      {/* 1. Full Name & Mobile */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold text-slate-700">
                        <div>
                          <label className="block mb-1 text-slate-900 font-bold">Student Full Name *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Rahul Sharma"
                            value={formData.studentName}
                            onChange={(e) => setFormData({ ...formData, studentName: e.target.value })}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-yellow focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block mb-1 text-slate-900 font-bold">Mobile Number *</label>
                          <div className="flex">
                            <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-slate-200 bg-slate-50 text-slate-500 font-mono text-xs font-bold">
                              +91
                            </span>
                            <input
                              type="tel"
                              required
                              maxLength="10"
                              placeholder="98XXXXXXXX"
                              value={formData.mobile}
                              onChange={(e) => setFormData({ ...formData, mobile: e.target.value.replace(/\D/g, '') })}
                              className="w-full px-3.5 py-2.5 rounded-r-xl border border-slate-200 font-mono focus:ring-2 focus:ring-brand-yellow focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      {/* 2. Target (NEET / JEE) & Class */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold text-slate-700">
                        <div>
                          <label className="block mb-1 text-slate-900 font-bold">Target (NEET / JEE) *</label>
                          <select
                            value={formData.stream}
                            onChange={(e) => handleStreamChange(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none font-bold text-slate-800"
                          >
                            <option value="IIT_JEE">IIT-JEE (JEE Main &amp; Advanced)</option>
                            <option value="NEET">Pre-Medical (NEET-UG)</option>
                            <option value="FOUNDATION">Foundation (Class 9th &amp; 10th)</option>
                          </select>
                        </div>

                        <div>
                          <label className="block mb-1 text-slate-900 font-bold">Class *</label>
                          <select
                            value={formData.targetClass}
                            onChange={(e) => setFormData({ ...formData, targetClass: e.target.value })}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none font-bold text-slate-800"
                          >
                            {(DYNAMIC_CLASS_OPTIONS[formData.stream] || ALL_CLASSES).map(opt => (
                              <option key={opt} value={opt}>Class {opt}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* 3. Email & Password */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold text-slate-700">
                        <div>
                          <label className="block mb-1 text-slate-900 font-bold">Email Address *</label>
                          <div className="relative">
                            <input
                              type="email"
                              required
                              placeholder="student@example.com"
                              value={authEmail}
                              onChange={(e) => {
                                setAuthEmail(e.target.value);
                                setFormData(prev => ({ ...prev, email: e.target.value }));
                              }}
                              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-yellow focus:outline-none"
                            />
                            <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                          </div>
                        </div>

                        <div>
                          <label className="block mb-1 text-slate-900 font-bold">Password (Min 6 chars) *</label>
                          <div className="relative">
                            <input
                              type={showPassword ? 'text' : 'password'}
                              required
                              minLength={6}
                              placeholder="Create strong password"
                              value={authPassword}
                              onChange={(e) => setAuthPassword(e.target.value)}
                              className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-yellow focus:outline-none text-xs"
                            />
                            <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
                            >
                              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl text-[11px] text-amber-900">
                        🔒 Creating an account logs your candidate profile directly into the Director &amp; Admin report sheet, and unlocks the ₹{rankxFeeAmount} Cashfree fee payment.
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('SIGNIN');
                            setAuthError('');
                          }}
                          className="text-xs text-brand-navy font-bold hover:underline"
                        >
                          Already have an account? Log In
                        </button>

                        <button
                          type="submit"
                          disabled={authLoading}
                          className="px-6 py-3 bg-brand-yellow hover:bg-[#e6a500] text-brand-navy rounded-xl font-black text-xs uppercase tracking-wider shadow-lg transition flex items-center gap-2 disabled:opacity-50"
                        >
                          {authLoading ? (
                            <span>Registering Candidate...</span>
                          ) : (
                            <>
                              <span>Register &amp; Proceed to Pay ₹{rankxFeeAmount}</span>
                              <ArrowRight className="w-4 h-4" />
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* STEP 2: CLEAN FINTECH PAYMENT GATEWAY SCREEN             */}
          {/* ======================================================== */}
          {step === 'PAYMENT' && (
            <div className="space-y-4 animate-in fade-in">

              {/* Order Summary Ticket */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 overflow-hidden">
                <div className="px-4 py-3.5 bg-white flex items-center justify-between gap-3 border-b border-dashed border-slate-200">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-brand-navy text-brand-yellow font-black text-sm flex items-center justify-center flex-shrink-0">
                      {(formData.studentName || 'R').trim().charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {formData.studentName || 'RANKEX Aspirant'}
                      </p>
                      <p className="text-[11px] text-slate-500 font-medium truncate">
                        +91 {formData.mobile} &bull; {formData.stream.replace('_', '-')} &bull; Class {formData.targetClass}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setStep('FORM')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-slate-600 hover:text-brand-navy hover:bg-slate-100 transition flex-shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                </div>

                <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      RANKEX 2027 Registration &amp; CBT Exam Pass
                    </p>
                    <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                      100% adjustable against classroom course admission fee
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Payable Now
                    </span>
                    <span className="text-2xl font-black text-slate-900 tabular-nums">
                      ₹{rankxFeeAmount}
                    </span>
                  </div>
                </div>
              </div>

              {/* Inline Error Banner */}
              {paymentError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{paymentError}</span>
                </div>
              )}

              {/* Explore Portal Before Paying */}
              {onOpenRankXDashboard && (
                <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-indigo-950">
                      Payment baad me dena hai? Portal pehle explore karein
                    </p>
                    <p className="text-[11px] text-indigo-700 mt-0.5">
                      Syllabus, exam pattern &amp; prep free dekhein. CBT exam aur Admit Card fee ke baad unlock honge.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenRankXDashboard()}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-indigo-600 text-indigo-900 hover:text-white border border-indigo-300 text-xs font-bold transition whitespace-nowrap self-end sm:self-center cursor-pointer"
                  >
                    Open RANKEX Portal &rarr;
                  </button>
                </div>
              )}

              {/* Payment Method Segmented Switcher */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Payment Method</span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Zero Convenience Fee</span>
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100 border border-slate-200/80">
                  {[
                    { id: 'UPI', label: 'UPI & QR', icon: Smartphone },
                    { id: 'CARD', label: 'Cards', icon: CreditCard },
                    { id: 'NETBANKING', label: 'NetBanking', icon: Building }
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = paymentMethod === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPaymentMethod(tab.id)}
                        className={`py-2.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Icon className={`w-4 h-4 ${active ? 'text-brand-navy' : 'text-slate-400'}`} aria-hidden="true" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Method Details Panel */}
                <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3">
                  {paymentMethod === 'UPI' && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800">Choose Preferred UPI App</span>
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          Instant Verification
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {['Google Pay', 'PhonePe', 'Paytm', 'BHIM / Any UPI'].map((app) => {
                          const selected = selectedUpiApp === app;
                          return (
                            <button
                              key={app}
                              type="button"
                              onClick={() => setSelectedUpiApp(app)}
                              className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                                selected
                                  ? 'border-brand-navy bg-slate-50 text-brand-navy ring-1 ring-brand-navy/20'
                                  : 'border-slate-200 text-slate-700 hover:border-slate-300'
                              }`}
                            >
                              <span>{app}</span>
                              {selected && <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />}
                            </button>
                          );
                        })}
                      </div>

                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        A verified live Dynamic UPI QR &amp; instant app prompt open securely inside Cashfree Checkout.
                      </p>
                    </>
                  )}

                  {paymentMethod === 'CARD' && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="text-xs font-bold text-slate-800">Credit &amp; Debit Cards</span>
                        <div className="flex items-center gap-1.5">
                          {['Visa', 'MasterCard', 'RuPay', 'Maestro'].map((net) => (
                            <span
                              key={net}
                              className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-mono text-[10px] font-bold text-slate-700"
                            >
                              {net}
                            </span>
                          ))}
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        Supports domestic &amp; international Debit/Credit Cards with 3D Secure OTP via Cashfree Payments PG v3.
                      </p>
                    </div>
                  )}

                  {paymentMethod === 'NETBANKING' && (
                    <div className="space-y-2.5">
                      <span className="text-xs font-bold text-slate-800 block">Select Popular Bank</span>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {['HDFC Bank', 'State Bank of India', 'ICICI Bank', 'Axis Bank', 'Kotak Bank', 'Punjab National Bank'].map((bank) => {
                          const selected = selectedBank === bank;
                          return (
                            <button
                              key={bank}
                              type="button"
                              onClick={() => setSelectedBank(bank)}
                              className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold text-center transition cursor-pointer ${
                                selected
                                  ? 'border-brand-navy bg-slate-50 text-brand-navy ring-1 ring-brand-navy/20'
                                  : 'border-slate-200 text-slate-700 hover:border-slate-300'
                              }`}
                            >
                              {bank}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Primary Pay CTA + Trust Strip */}
              <div className="pt-1 space-y-3">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleProcessCashfreePayment}
                  className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-2xl font-bold text-sm shadow-lg shadow-emerald-600/20 transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Opening Cashfree Checkout...</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4 text-emerald-100" aria-hidden="true" />
                      <span>Pay ₹{rankxFeeAmount} &amp; Unlock CBT Exam</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>

                <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5 text-center">
                  <Lock className="w-3 h-3 text-slate-400" aria-hidden="true" />
                  <span>Powered by <strong>Cashfree Payments PG v3</strong> &bull; RBI Authorized &bull; 256-Bit SSL</span>
                </p>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap text-[11px]">
                  {onOpenRankXDashboard ? (
                    <button
                      type="button"
                      onClick={() => onOpenRankXDashboard()}
                      className="font-bold text-slate-600 hover:text-brand-navy transition cursor-pointer"
                    >
                      Pay Later &amp; Open Portal &rarr;
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleInstantTestPayment('DEMO_TEST_BYPASS')}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-amber-100 text-slate-600 hover:text-amber-900 font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    Demo Quick Verify (Test)
                  </button>
                </div>
              </div>

            </div>
          )}

          {/* ======================================================== */}
          {/* STEP 3: OFFICIAL CANDIDATE ADMIT CARD                     */}
          {/* ======================================================== */}
          {step === 'ADMIT_CARD' && admitCard && (
            <div className="space-y-5 animate-in zoom-in-95">
              
              <div className="border-4 border-brand-navy rounded-3xl p-5 sm:p-7 bg-white shadow-xl relative overflow-hidden print:border-2">
                
                {/* Admit Card Top Header */}
                <div className="flex items-center justify-between border-b-2 border-brand-navy pb-4 mb-5">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex flex-col items-stretch">
                      <img
                        src="/assets/web/header-logo.png"
                        alt="RankersPath"
                        className="h-8 w-auto object-contain"
                      />
                      <span className="block h-[2.5px] w-full bg-[#E11D24] rounded-full mt-0.5" aria-hidden="true" />
                    </span>
                    <div className="h-8 w-px bg-slate-300 hidden sm:block" />
                    <RankexLogo className="h-8 w-auto hidden sm:block" />
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Roll Number</span>
                    <p className="text-xl sm:text-2xl font-black text-brand-navy font-mono">{admitCard.rollNumber}</p>
                  </div>
                </div>

                {/* Candidate Info Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-xs sm:text-sm">
                  <div>
                    <span className="text-slate-400 font-semibold block text-[11px]">Candidate Name</span>
                    <strong className="text-slate-900 font-bold">{admitCard.studentName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 font-semibold block text-[11px]">Father's Name</span>
                    <strong className="text-slate-900 font-bold">{admitCard.fatherName || 'Guardian'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 font-semibold block text-[11px]">Stream &amp; Program</span>
                    <strong className="text-brand-navy font-bold">{admitCard.stream} ({admitCard.targetClass})</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 font-semibold block text-[11px]">Exam Date</span>
                    <strong className="text-slate-900 font-bold flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-brand-yellowDark" /> {admitCard.examDate}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400 font-semibold block text-[11px]">Exam Timing</span>
                    <strong className="text-slate-900 font-bold flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-brand-yellowDark" /> {admitCard.examTiming}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400 font-semibold block text-[11px]">Exam Mode</span>
                    <strong className="text-emerald-700 font-bold uppercase">{admitCard.examMode || 'OFFLINE'}</strong>
                  </div>
                </div>

                {/* Centre Venue Bar */}
                <div className="mt-5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
                    Allotted Examination Venue
                  </span>
                  <h4 className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5">
                    {admitCard.centreName || ONLINE_CBT_CENTRE.name}
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {admitCard.centreAddress || ONLINE_CBT_CENTRE.address}
                  </p>
                </div>

                {/* QR Code & Instructions */}
                <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-200 pt-4">
                  <div className="space-y-1 text-xs text-slate-600">
                    <p className="font-bold text-slate-900">Important Instructions for Candidate:</p>
                    <p>&bull; This exam is conducted Online CBT: Appear from home via Mobile or Laptop.</p>
                    <p>&bull; Keep your Roll Number and login credentials handy for the test portal.</p>
                    <p>&bull; Click "Launch CBT Exam Hall" to begin your test or use your student dashboard.</p>
                  </div>

                  {admitCard.qrCodeDataUrl ? (
                    <div className="p-2 border-2 border-brand-navy rounded-2xl bg-white shadow-sm flex flex-col items-center">
                      <img
                        src={admitCard.qrCodeDataUrl}
                        alt="Admit Card QR"
                        className="w-20 h-20 object-contain"
                      />
                      <span className="text-[9px] font-extrabold text-brand-navy uppercase tracking-widest mt-1">
                        Scan at Venue
                      </span>
                    </div>
                  ) : (
                    <div className="w-20 h-20 bg-slate-100 rounded-xl flex items-center justify-center text-[10px] text-slate-400">
                      QR Generated
                    </div>
                  )}
                </div>

              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center gap-3 print:hidden">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="w-full sm:flex-1 py-3.5 bg-brand-navy hover:bg-brand-navyLight text-white rounded-xl font-bold text-xs uppercase tracking-wider shadow flex items-center justify-center gap-2"
                >
                  <Printer className="w-4 h-4 text-brand-yellow" />
                  <span>Print / Save Admit Card PDF</span>
                </button>

                {onLaunchOnlineExam && hasPaidRegistration(admitCard) && (
                  <button
                    type="button"
                    onClick={() => onLaunchOnlineExam('test-rankex-2027-class11')}
                    className="w-full sm:flex-1 py-3.5 bg-brand-yellow hover:bg-[#e6a500] text-brand-navy rounded-xl font-black text-xs uppercase tracking-wider shadow flex items-center justify-center gap-2"
                  >
                    <Zap className="w-4 h-4 text-brand-navy" />
                    <span>Launch CBT Exam Hall</span>
                  </button>
                )}

                {onOpenRankXDashboard && (
                  <button
                    type="button"
                    onClick={onOpenRankXDashboard}
                    className="w-full sm:flex-1 py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs uppercase tracking-wider shadow flex items-center justify-center gap-2"
                  >
                    <span>Open RANKEX Dashboard 📊</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto px-6 py-3.5 border border-slate-300 text-slate-700 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-slate-100"
                >
                  Close Window
                </button>
              </div>

            </div>
          )}

        </div>

      </div>
    </div>
  );
}
