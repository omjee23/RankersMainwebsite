import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Check,
  Award,
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  Smartphone,
  Building,
  Zap,
  Lock,
  ArrowRight,
  AlertCircle,
  Clock,
  Sparkles,
  Calendar,
  Bell,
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
import RsatLogo, { RsatBrandText } from './RsatLogo';

const TIME_SLOTS = [
  '10:00 AM – 10:45 AM',
  '02:00 PM – 02:45 PM',
  '05:00 PM – 05:45 PM',
  '08:00 PM – 08:45 PM'
];

export const DYNAMIC_CLASS_OPTIONS = {
  IIT_JEE: ['11th', '12th', '12th Pass'],
  NEET: ['11th', '12th', '12th Pass'],
  FOUNDATION: ['9th', '10th']
};
export const ALL_CLASSES = ['9th', '10th', '11th', '12th', '12th Pass'];

export default function RSATPaymentModal({
  isOpen,
  onClose,
  user,
  onLoginSuccess,
  onLogout,
  onExamUnlocked,
  onOpenRsatDashboard
}) {
  const [step, setStep] = useState('FORM'); // 'FORM', 'PAYMENT', 'TIME_SELECT', 'SUCCESS'
  const [loading, setLoading] = useState(false);
  const [selectedGateway] = useState('CASHFREE'); // Exclusive PG: Cashfree Payments PG v3
  const [paymentMethod, setPaymentMethod] = useState('UPI'); // 'UPI', 'CARD', 'NETBANKING'
  const [selectedUpiApp, setSelectedUpiApp] = useState('Google Pay');
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');
  const [transactionData, setTransactionData] = useState(null);
  const [autoRedirectTimer, setAutoRedirectTimer] = useState(3);
  const [feeConfig, setFeeConfig] = useState(null);
  const [paymentError, setPaymentError] = useState('');
  const dialogPanelRef = useRef(null);
  const pressedOutsideRef = useRef(false);

  // Direct In-Modal Authentication state
  const [authMode, setAuthMode] = useState('SIGNIN'); // 'SIGNIN', 'SIGNUP', or 'FORGOT'
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [rsatForgotStep, setRsatForgotStep] = useState('REQUEST'); // 'REQUEST', 'VERIFY'
  const [rsatForgotOtp, setRsatForgotOtp] = useState('');
  const [rsatNewPassword, setRsatNewPassword] = useState('');
  const [rsatConfirmPassword, setRsatConfirmPassword] = useState('');
  const [rsatDevOtp, setRsatDevOtp] = useState('');
  const [rsatSuccessMsg, setRsatSuccessMsg] = useState('');

  // Load Admin-configured fee structure
  useEffect(() => {
    if (isOpen) {
      api.getFeeConfig().then(res => {
        if (res && res.data) setFeeConfig(res.data);
      }).catch(err => console.warn('Could not fetch fee config in RSAT:', err));
    }
  }, [isOpen]);

  const rsatFeeAmount = feeConfig?.rsatFee !== undefined ? feeConfig.rsatFee : 100;

  // Time Slot Selection state
  const [timingChoice, setTimingChoice] = useState('NOW'); // 'NOW' or 'LATER'
  const [scheduledDate, setScheduledDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [selectedSlot, setSelectedSlot] = useState(TIME_SLOTS[0]);

  // Form State
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    mobile: user?.mobile || '',
    email: user?.email || '',
    stream: user?.targetStream || 'NEET',
    targetClass: user?.targetClass || '11th',
    schoolName: user?.schoolName || '',
    examMode: 'ONLINE',
    preferredCentre: 'Online CBT Examination'
  });

  // Sync user details if logged in
  useEffect(() => {
    if (user) {
      setForm(prev => ({
        ...prev,
        fullName: user.fullName || prev.fullName,
        mobile: user.mobile || prev.mobile,
        email: user.email || prev.email,
        stream: user.targetStream || prev.stream,
        targetClass: user.targetClass || prev.targetClass
      }));
      if (user.email) setAuthEmail(user.email);
    }
  }, [user]);

  const handleStudentLogin = async (e) => {
    if (e) e.preventDefault();
    setAuthError('');
    if (!authEmail.trim() || !authPassword.trim()) {
      setAuthError('Please enter both student email and password');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await api.studentEmailLogin({
        email: authEmail.trim(),
        password: authPassword.trim(),
        originExam: 'RSAT'
      });
      if (res.success && res.data?.user) {
        if (onLoginSuccess) onLoginSuccess(res.data.user);
        setForm(prev => ({
          ...prev,
          fullName: res.data.user.fullName || prev.fullName,
          email: res.data.user.email || authEmail.trim(),
          mobile: res.data.user.mobile || prev.mobile,
          stream: res.data.user.targetStream || prev.stream,
          targetClass: res.data.user.targetClass || prev.targetClass
        }));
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
    if (!form.fullName.trim()) {
      setAuthError('Please enter student full name');
      return;
    }
    if (!authEmail.trim() || !authEmail.includes('@')) {
      setAuthError('Please enter a valid email address');
      return;
    }
    if (!form.mobile || form.mobile.length < 10) {
      setAuthError('Please enter a valid 10-digit mobile number');
      return;
    }
    if (!authPassword || authPassword.length < 6) {
      setAuthError('Password must be at least 6 characters long');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await api.studentEmailSignup({
        fullName: form.fullName.trim(),
        email: authEmail.trim(),
        mobile: form.mobile.trim(),
        password: authPassword.trim(),
        targetStream: form.stream,
        targetClass: form.targetClass,
        schoolName: form.schoolName,
        examMode: form.examMode,
        originExam: 'RSAT'
      });
      if (res.success && res.data?.user) {
        if (onLoginSuccess) onLoginSuccess(res.data.user);
        setForm(prev => ({
          ...prev,
          fullName: res.data.user.fullName,
          email: res.data.user.email,
          mobile: res.data.user.mobile
        }));
        setStep('PAYMENT');
      } else {
        setAuthError(res.message || 'Sign up failed. Please try again.');
      }
    } catch (err) {
      setAuthError(err.message || 'Sign up request failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRsatRequestOtp = async (e) => {
    if (e) e.preventDefault();
    setAuthError('');
    if (!authEmail.trim() || !authEmail.includes('@')) {
      setAuthError('Please enter a valid registered email address');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await api.requestStudentPasswordResetOtp(authEmail.trim());
      if (res.success) {
        if (res.data?.devOtp) setRsatDevOtp(res.data.devOtp);
        setRsatForgotStep('VERIFY');
      } else {
        setAuthError(res.message || 'No student found with this email');
      }
    } catch (err) {
      setAuthError(err.message || 'Error requesting OTP');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRsatResetPassword = async (e) => {
    if (e) e.preventDefault();
    setAuthError('');
    if (rsatForgotOtp.trim().length !== 5) {
      setAuthError('Please enter the 5-digit OTP sent to your email');
      return;
    }
    if (rsatNewPassword.length < 6) {
      setAuthError('Password must be at least 6 characters');
      return;
    }
    if (rsatNewPassword !== rsatConfirmPassword) {
      setAuthError('Passwords do not match');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await api.resetStudentPassword({
        email: authEmail.trim().toLowerCase(),
        otp: rsatForgotOtp.trim(),
        newPassword: rsatNewPassword,
        confirmPassword: rsatConfirmPassword
      });
      if (res.success) {
        setRsatSuccessMsg('Password updated successfully! Please log in.');
        setAuthPassword(rsatNewPassword);
        setAuthMode('SIGNIN');
        setRsatForgotStep('REQUEST');
      } else {
        setAuthError(res.message || 'Failed to update password');
      }
    } catch (err) {
      setAuthError(err.message || 'Error updating password');
    } finally {
      setAuthLoading(false);
    }
  };

  // Intelligent initial step routing
  useEffect(() => {
    if (isOpen) {
      const mobileToCheck = user?.mobile || form.mobile;
      if (mobileToCheck) {
        const localPaid = localStorage.getItem(`rp_rsat_paid_${mobileToCheck}`);
        if (localPaid) {
          // Already paid ₹100! Move directly to exam timing options
          setStep('TIME_SELECT');
          setTransactionData({
            rollNumber: localPaid,
            studentName: user?.fullName || form.fullName || 'Registered Student',
            feePaid: rsatFeeAmount,
            transactionId: `TXN-RSAT-PREV-${mobileToCheck.slice(-4)}`
          });
          return;
        }
      }

      // If user is already logged in but not paid ₹100, go straight to payment step
      if (user && user.mobile) {
        setStep('PAYMENT');
      } else {
        setStep('FORM');
      }
    } else {
      // Reset state on close
      setStep('FORM');
      setLoading(false);
    }
  }, [isOpen, user]);

  // Countdown timer in SUCCESS state if immediate launch
  useEffect(() => {
    let interval = null;
    if (step === 'SUCCESS' && autoRedirectTimer > 0 && timingChoice === 'NOW') {
      interval = setInterval(() => {
        setAutoRedirectTimer(t => t - 1);
      }, 1000);
    } else if (step === 'SUCCESS' && autoRedirectTimer === 0 && timingChoice === 'NOW') {
      handleLaunchExam();
    }
    return () => clearInterval(interval);
  }, [step, autoRedirectTimer, timingChoice]);

  // Esc dismissal & clean error reset when step or visibility changes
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

  if (!isOpen) return null;

  const handleFormSubmit = (e) => {
    e.preventDefault();
    setAuthError('');
    if (!form.fullName || !form.mobile || form.mobile.length < 10) {
      setAuthError('Please enter a valid student name and 10-digit mobile number.');
      return;
    }
    setStep('PAYMENT');
  };



  const handleProcessCashfreePayment = async () => {
    setLoading(true);
    try {
      const studentName = form.fullName || user?.fullName || 'RSAT Aspirant';
      const studentMobile = form.mobile || user?.mobile || '';
      const studentEmail = form.email || user?.email || `${studentMobile}@student.rankerspath.in`;

      // 1. Create Cashfree PG v3 Order
      const orderRes = await api.createCashfreeOrder({
        amount: rsatFeeAmount,
        currency: 'INR',
        studentId: user?.id || null,
        orderNote: `RSAT 2026-27 Fee - ${studentName}`,
        customerDetails: {
          name: studentName,
          phone: studentMobile,
          email: studentEmail
        },
        purpose: 'RSAT_EXAM_FEE',
        customerNotes: {
          stream: form.stream,
          targetClass: form.targetClass,
          centre: form.preferredCentre
        }
      });

      const orderData = orderRes.data || orderRes;
      const paymentSessionId = orderData.paymentSessionId || orderData.payment_session_id;
      const orderId = orderData.orderId || orderData.order_id;
      const cfEnv = orderData.environment;

      if (!orderRes.success || !paymentSessionId) {
        throw new Error(orderRes.message || 'Failed to initialize Cashfree payment session');
      }

      // 2. Open Cashfree Checkout Modal
      const checkoutResult = await openCashfreeCheckout({
        paymentSessionId,
        environment: cfEnv,
        returnUrl: `${window.location.origin}/?cf_order_id=${orderId}`
      });

      if (!checkoutResult || checkoutResult.cancelled) {
        setLoading(false);
        return;
      }
      if (!checkoutResult.success) {
        throw new Error(checkoutResult.error?.message || 'Cashfree payment was not completed');
      }

      // 3. Verify Cashfree Payment
      const verifyRes = await api.verifyCashfreePayment({
        order_id: orderId,
        paymentSessionId,
        orderAmount: rsatFeeAmount
      });

      if (!verifyRes || !verifyRes.success) {
        throw new Error(verifyRes?.message || 'Payment verification failed');
      }

      // 4. Register RSAT
      const res = await api.registerRSAT({
        fullName: studentName,
        mobile: studentMobile,
        email: studentEmail,
        stream: form.stream,
        targetClass: form.targetClass,
        schoolName: form.schoolName,
        preferredCentre: form.preferredCentre,
        paymentMode: 'CASHFREE',
        transactionId: verifyRes.data?.cf_payment_id || orderId,
        orderId: orderId,
        gateway: 'CASHFREE'
      });

      setLoading(false);

      if (res.success && res.data) {
        const rollNumber = res.data.registration?.rollNumber || `RSAT-2026-${Math.floor(1000 + Math.random() * 9000)}`;

        if (studentMobile) {
          localStorage.setItem(`rp_rsat_paid_${studentMobile}`, rollNumber);
        }

        setTransactionData({
          rollNumber: rollNumber,
          studentName: studentName,
          feePaid: rsatFeeAmount,
          transactionId: verifyRes.data?.cf_payment_id || orderId,
          orderId: orderId,
          gateway: 'CASHFREE',
          examId: res.data.examId || 'test-rsat-scholarship'
        });

        setStep('TIME_SELECT');
        try {
          confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 }
          });
        } catch (e) {
          // ignore
        }
      } else {
        setPaymentError(res.message || 'Registration recording failed. Please try again.');
      }
    } catch (err) {
      console.error('Cashfree payment failed:', err);
      setPaymentError(err.message || 'Cashfree payment could not be completed. Please try again.');
      setLoading(false);
    }
  };

  const handleDemoPayment = async (mode = 'UPI_DEMO') => {
    setPaymentError('');
    setLoading(true);
    const studentName = form.fullName || user?.fullName || 'RSAT Aspirant';
    const studentMobile = form.mobile || user?.mobile || '9826012345';
    const fakeTxnId = `DEMO_RSAT_${Date.now()}`;

    try {
      const res = await api.registerRSAT({
        fullName: studentName,
        mobile: studentMobile,
        stream: form.stream,
        targetClass: form.targetClass,
        schoolName: form.schoolName,
        preferredCentre: 'Vijay Nagar Main Campus',
        paymentMode: mode,
        transactionId: fakeTxnId,
        orderId: `order_demo_${Date.now()}`
      });

      setLoading(false);

      if (res.success && res.data) {
        const rollNumber = res.data.registration?.rollNumber || `RSAT-2027-${Math.floor(1000 + Math.random() * 9000)}`;
        if (studentMobile) {
          localStorage.setItem(`rp_rsat_paid_${studentMobile}`, rollNumber);
        }
        setTransactionData({
          rollNumber: rollNumber,
          studentName: studentName,
          feePaid: rsatFeeAmount,
          transactionId: fakeTxnId,
          orderId: `order_demo_${Date.now()}`,
          examId: res.data.examId || 'test-rsat-scholarship'
        });
        setStep('TIME_SELECT');
        confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      } else {
        setPaymentError(res.message || 'Registration failed. Please try again.');
      }
    } catch (e) {
      setLoading(false);
      setPaymentError(e.message || 'Demo payment failed.');
    }
  };

  const handleSaveTimingAndProceed = async () => {
    const studentMobile = user?.mobile || form.mobile;

    if (timingChoice === 'NOW') {
      // Immediately start the test
      if (studentMobile) {
        api.scheduleRsatSlot({
          mobile: studentMobile,
          scheduledDate: 'Today',
          scheduledTimeSlot: 'Immediate (Now)',
          mode: 'NOW'
        });
      }
      setStep('SUCCESS');
      setAutoRedirectTimer(3);
    } else {
      // Schedule for later
      setLoading(true);
      const slotPayload = {
        mobile: studentMobile,
        scheduledDate,
        scheduledTimeSlot: selectedSlot,
        mode: 'LATER'
      };

      try {
        await api.scheduleRsatSlot(slotPayload);
        localStorage.setItem(`rp_rsat_slot_${studentMobile}`, JSON.stringify({
          mode: 'LATER',
          date: scheduledDate,
          timeSlot: selectedSlot,
          scheduledAt: new Date().toISOString()
        }));
      } catch (e) {
        console.warn('Error saving slot:', e);
      }

      setLoading(false);
      onClose();

      // Redirect student to their dedicated RSAT Dashboard
      if (onOpenRsatDashboard) {
        onOpenRsatDashboard({
          date: scheduledDate,
          timeSlot: selectedSlot,
          rollNumber: transactionData?.rollNumber
        });
      }
    }
  };

  const handleLaunchExam = () => {
    onClose();
    if (onExamUnlocked) {
      onExamUnlocked(transactionData?.examId || 'test-rsat-scholarship');
    }
  };

  const stepsMeta = [
    { key: 'FORM', label: user ? 'Details' : 'Account' },
    { key: 'PAYMENT', label: `Pay ₹${rsatFeeAmount}` },
    { key: 'TIME_SELECT', label: 'Exam Slot' },
    { key: 'SUCCESS', label: 'Test Hall' }
  ];
  const currentStepIdx = Math.max(0, stepsMeta.findIndex((s) => s.key === step));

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
        aria-labelledby="rsat-modal-title"
        className="bg-white rounded-3xl max-w-xl w-full overflow-hidden shadow-2xl border border-slate-200/80 flex flex-col max-h-[92vh]"
      >
        
        {/* Top Modal Header */}
        <div className="bg-gradient-to-r from-[#09122c] via-brand-navy to-[#132557] text-white px-5 sm:px-6 py-4 flex items-center justify-between gap-4 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="bg-white px-2.5 py-1.5 rounded-xl shadow-xs flex-shrink-0">
              <RsatLogo className="h-6 w-auto" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider text-brand-yellow">
                  <RsatBrandText isDark={true} suffix="2026-27" />
                </span>
                <span className="text-[10px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-400/25 px-2 py-0.5 rounded-full tabular-nums">
                  ₹{rsatFeeAmount} Refundable Fee
                </span>
              </div>
              <h1 id="rsat-modal-title" className="text-base sm:text-lg font-extrabold text-white mt-0.5 truncate">
                {step === 'FORM' && 'RSAT Scholarship Registration'}
                {step === 'PAYMENT' && 'Complete Registration Payment'}
                {step === 'TIME_SELECT' && 'Select Exam Timing'}
                {step === 'SUCCESS' && 'Exam Hall Activated'}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Close RSAT modal"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition flex-shrink-0 disabled:opacity-40 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Sleek Segmented Progress Rail */}
        <div className="bg-slate-50 px-4 sm:px-6 py-3 border-b border-slate-200/80 flex-shrink-0">
          <ol className="flex items-center w-full" aria-label="Registration steps">
            {stepsMeta.map((item, idx) => {
              const isCompleted = idx < currentStepIdx;
              const isActive = idx === currentStepIdx;
              return (
                <li
                  key={item.key}
                  className={`flex items-center ${idx < stepsMeta.length - 1 ? 'flex-1' : ''}`}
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
                        isActive
                          ? 'text-slate-900'
                          : isCompleted
                          ? 'text-emerald-700'
                          : 'text-slate-400'
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>
                  {idx < stepsMeta.length - 1 && (
                    <div
                      className={`h-0.5 flex-1 mx-2 rounded-full ${
                        isCompleted ? 'bg-emerald-500' : 'bg-slate-200'
                      }`}
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain flex-1 space-y-5">

          {/* ========================================================= */}
          {/* STEP 1: AUTHENTICATION & CANDIDATE DETAILS               */}
          {/* ========================================================= */}
          {step === 'FORM' && (
            <div className="space-y-5 animate-in fade-in">
              {/* Compact Scholarship Summary Strip */}
              <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
                <div className="space-y-0.5 min-w-0">
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-brand-navy bg-brand-yellow/35 px-2 py-0.5 rounded">
                    All-India Diagnostic Scholarship
                  </span>
                  <h2 className="font-bold text-sm text-slate-900">
                    Win Up to 100% Tuition Fee Waiver
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    JEE / NEET Pattern CBT &bull; Instant Scorecard &bull; Attend Now or Schedule
                  </p>
                </div>

                <div className="text-right flex-shrink-0 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-xs">
                  <span className="text-[10px] text-slate-400 block font-bold uppercase">Fee</span>
                  <span className="text-xl font-black text-emerald-600 tabular-nums">₹{rsatFeeAmount}</span>
                </div>
              </div>

              {/* USER ALREADY LOGGED IN */}
              {user ? (
                <form onSubmit={handleFormSubmit} className="space-y-5">
                  {/* Verified Student Session Card */}
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
                      <span className="text-emerald-900 font-semibold">
                        Logged in as: <strong className="font-bold text-slate-900">{user.fullName || form.fullName}</strong> ({user.email || user.mobile})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        localStorage.removeItem('rp_rsat_token');
                        localStorage.removeItem('rp_rsat_user');
                        if (onLogout) onLogout();
                        else if (onLoginSuccess) onLoginSuccess(null);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 text-[11px] font-bold transition flex items-center gap-1 shadow-xs"
                      title="Logout from RSAT"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Logout Account</span>
                    </button>
                  </div>

                  {/* Form Inputs for Logged In User */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-semibold text-slate-700">
                    <div>
                      <label className="block mb-1 text-slate-900 font-bold">Student Full Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Rahul Sharma"
                        value={form.fullName}
                        onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-yellow focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block mb-1 text-slate-900 font-bold">Mobile Number (For Roll No / Result) *</label>
                      <div className="flex">
                        <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-slate-200 bg-slate-50 text-slate-500 font-mono text-xs font-bold">
                          +91
                        </span>
                        <input
                          type="tel"
                          required
                          maxLength="10"
                          placeholder="98XXXXXXXX"
                          value={form.mobile}
                          onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, '') })}
                          className="w-full px-3.5 py-2.5 rounded-r-xl border border-slate-200 font-mono focus:ring-2 focus:ring-brand-yellow focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-semibold text-slate-700">
                    <div>
                      <label className="block mb-1 text-slate-900 font-bold">Target Stream *</label>
                      <select
                        value={form.stream}
                        onChange={(e) => {
                          const newStream = e.target.value;
                          const defaultClass = DYNAMIC_CLASS_OPTIONS[newStream]?.[0] || '11th';
                          setForm({ ...form, stream: newStream, targetClass: defaultClass });
                        }}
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
                        value={form.targetClass}
                        onChange={(e) => setForm({ ...form, targetClass: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none font-bold text-slate-800"
                      >
                        {(DYNAMIC_CLASS_OPTIONS[form.stream] || ALL_CLASSES).map((cls) => (
                          <option key={cls} value={cls}>
                            Class {cls}
                          </option>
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
                      Online Exam
                    </span>
                  </div>

                  {/* Submit CTA */}
                  <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" aria-hidden="true" />
                      <span>100% Refundable against Admission</span>
                    </span>

                    <button
                      type="submit"
                      className="w-full sm:w-auto px-6 py-3 bg-brand-navy hover:bg-slate-800 text-brand-yellow rounded-2xl font-bold text-sm shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Continue to Pay ₹{rsatFeeAmount}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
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
                      <span>New Student? Sign Up</span>
                    </button>
                  </div>

                  {/* Auth Success Banner */}
                  {rsatSuccessMsg && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2 font-semibold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      <span>{rsatSuccessMsg}</span>
                    </div>
                  )}

                  {/* Auth Error Banner */}
                  {authError && (
                    <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2 font-semibold">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      <span>{authError}</span>
                    </div>
                  )}

                  {/* TAB 1: SIGN IN WITH EMAIL & PASSWORD */}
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
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-bold text-slate-900">
                              Student Password *
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                setAuthMode('FORGOT');
                                setRsatForgotStep('REQUEST');
                                setAuthError('');
                                setRsatSuccessMsg('');
                              }}
                              className="text-[11px] font-bold text-amber-600 hover:text-amber-800 hover:underline"
                            >
                              Forgot Password?
                            </button>
                          </div>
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
                        💡 <strong>Direct Access:</strong> Logging in will restore your previous RSAT candidate profile, fee records, and scheduled test slots.
                      </div>

                      <div className="pt-2 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('SIGNUP');
                            setAuthError('');
                            setRsatSuccessMsg('');
                          }}
                          className="text-xs text-brand-navy font-bold hover:underline"
                        >
                          Need an account? Sign Up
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
                  ) : authMode === 'FORGOT' ? (
                    <div className="space-y-4">
                      {rsatForgotStep === 'REQUEST' ? (
                        <form onSubmit={handleRsatRequestOtp} className="space-y-4">
                          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 text-center">
                            Enter your registered student email to receive a <strong>5-digit OTP</strong>.
                          </div>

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

                          <div className="flex items-center justify-between pt-2">
                            <button
                              type="button"
                              onClick={() => {
                                setAuthMode('SIGNIN');
                                setAuthError('');
                              }}
                              className="text-xs text-slate-500 hover:text-slate-800 underline"
                            >
                              Back to Login
                            </button>
                            <button
                              type="submit"
                              disabled={authLoading}
                              className="px-5 py-2.5 bg-brand-navy text-brand-yellow rounded-xl font-bold text-xs"
                            >
                              {authLoading ? 'Sending OTP...' : 'Send 5-Digit OTP'}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <form onSubmit={handleRsatResetPassword} className="space-y-3">
                          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 text-center">
                            Enter the 5-digit OTP sent to: <strong>{authEmail}</strong>
                            {rsatDevOtp && <div className="font-mono mt-1 font-bold">Dev Code: {rsatDevOtp}</div>}
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-slate-900 mb-1 text-center">
                              5-Digit OTP *
                            </label>
                            <input
                              type="text"
                              maxLength={5}
                              required
                              value={rsatForgotOtp}
                              onChange={(e) => setRsatForgotOtp(e.target.value.replace(/\D/g, ''))}
                              placeholder="12345"
                              className="w-full py-2.5 text-center text-xl font-mono font-bold tracking-widest rounded-xl border border-slate-300"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-slate-900 mb-1">New Password *</label>
                            <input
                              type="password"
                              required
                              placeholder="Min 6 characters"
                              value={rsatNewPassword}
                              onChange={(e) => setRsatNewPassword(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-slate-900 mb-1">Confirm New Password *</label>
                            <input
                              type="password"
                              required
                              placeholder="Confirm new password"
                              value={rsatConfirmPassword}
                              onChange={(e) => setRsatConfirmPassword(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                            />
                          </div>

                          <div className="flex items-center justify-between pt-2">
                            <button
                              type="button"
                              onClick={() => setRsatForgotStep('REQUEST')}
                              className="text-xs text-slate-500 hover:text-slate-800 underline"
                            >
                              Resend OTP
                            </button>
                            <button
                              type="submit"
                              disabled={authLoading}
                              className="px-5 py-2.5 bg-brand-navy text-brand-yellow rounded-xl font-bold text-xs"
                            >
                              {authLoading ? 'Updating...' : 'Update Password & Login'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  ) : (
                    <form onSubmit={handleStudentSignup} className="space-y-4">
                      {/* 1. Full Name & Mobile */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold text-slate-700">
                        <div>
                          <label className="block mb-1 text-slate-900 font-bold">Student Full Name *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Rahul Sharma"
                            value={form.fullName}
                            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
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
                              value={form.mobile}
                              onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, '') })}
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
                            value={form.stream}
                            onChange={(e) => {
                              const newStream = e.target.value;
                              const defaultClass = DYNAMIC_CLASS_OPTIONS[newStream]?.[0] || '11th';
                              setForm({ ...form, stream: newStream, targetClass: defaultClass });
                            }}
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
                            value={form.targetClass}
                            onChange={(e) => setForm({ ...form, targetClass: e.target.value })}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none font-bold text-slate-800"
                          >
                            {(DYNAMIC_CLASS_OPTIONS[form.stream] || ALL_CLASSES).map((cls) => (
                              <option key={cls} value={cls}>
                                Class {cls}
                              </option>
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
                                setForm(prev => ({ ...prev, email: e.target.value }));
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
                              className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-yellow focus:outline-none"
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
                        🔒 Creating an account saves your candidate record directly for the Director &amp; Admin report funnel, and unlocks the ₹{rsatFeeAmount} Cashfree fee payment.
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
                              <span>Sign Up &amp; Proceed to Pay ₹{rsatFeeAmount}</span>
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

          {/* ========================================================= */}
          {/* STEP 2: PAYMENT CHECKOUT (CLEAN FINTECH DESIGN)           */}
          {/* ========================================================= */}
          {step === 'PAYMENT' && (
            <div className="space-y-4 animate-in fade-in">

              {/* Order Summary Ticket */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 overflow-hidden">
                <div className="px-4 py-3.5 bg-white flex items-center justify-between gap-3 border-b border-dashed border-slate-200">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-brand-navy text-brand-yellow font-black text-sm flex items-center justify-center flex-shrink-0">
                      {(form.fullName || 'R').trim().charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {form.fullName || 'RSAT Aspirant'}
                      </p>
                      <p className="text-[11px] text-slate-500 font-medium truncate">
                        +91 {form.mobile} &bull; {form.stream.replace('_', '-')} &bull; Class {form.targetClass}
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
                      RSAT 2026-27 Scholarship CBT Fee
                    </p>
                    <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                      100% adjustable in Classroom Admission Fee
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Payable Now
                    </span>
                    <span className="text-2xl font-black text-slate-900 tabular-nums">
                      ₹{rsatFeeAmount}
                    </span>
                  </div>
                </div>
              </div>

              {/* Inline Payment Error */}
              {paymentError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{paymentError}</span>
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
                        A verified live Dynamic UPI QR &amp; instant 1-tap app prompt will launch securely in Cashfree Checkout.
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
                        Supports all domestic &amp; international cards with 3D Secure OTP authentication via Cashfree Payments PG v3.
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
                      <span>Pay ₹{rsatFeeAmount} Securely</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>

                <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5 text-center">
                  <Lock className="w-3 h-3 text-slate-400" aria-hidden="true" />
                  <span>Powered by <strong>Cashfree Payments PG v3</strong> &bull; RBI Authorized &bull; 256-Bit SSL</span>
                </p>

                {/* Subtle Secondary Links */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap text-[11px]">
                  {onOpenRsatDashboard ? (
                    <button
                      type="button"
                      onClick={() => onOpenRsatDashboard()}
                      className="font-bold text-slate-600 hover:text-brand-navy transition cursor-pointer"
                    >
                      Explore Prep &amp; Syllabus First &rarr;
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoPayment('TEST_BYPASS')}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-amber-100 text-slate-600 hover:text-amber-900 font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    Demo Quick Verify (Test)
                  </button>
                </div>
              </div>

            </div>
          )}

          {/* ========================================================= */}
          {/* STEP 3: EXAM TIMING SELECTION (Start Now vs Schedule Slot) */}
          {/* ========================================================= */}
          {step === 'TIME_SELECT' && (
            <div className="space-y-6 animate-in fade-in">
              
              {/* Payment Success Banner */}
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase text-emerald-800 tracking-wider">
                    Registration Verified &bull; Fee ₹{rsatFeeAmount} Paid
                  </span>
                  <h4 className="text-sm font-black text-emerald-950">
                    Roll No: {transactionData?.rollNumber || 'RSAT-CONFIRMED'}
                  </h4>
                  <p className="text-xs text-emerald-700">
                    Please choose when you want to appear for the 45-minute online test:
                  </p>
                </div>
              </div>

              {/* Timing Options Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                
                {/* OPTION A: START RIGHT NOW */}
                <div
                  onClick={() => setTimingChoice('NOW')}
                  className={`p-5 rounded-2xl border-2 cursor-pointer transition-all duration-200 relative flex flex-col justify-between ${
                    timingChoice === 'NOW'
                      ? 'border-brand-navy bg-brand-yellow/10 ring-2 ring-brand-yellow shadow-md'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-1 rounded-full bg-brand-navy text-brand-yellow font-black text-[10px] uppercase tracking-wider flex items-center gap-1">
                        <Zap className="w-3 h-3 fill-brand-yellow" />
                        <span>Instant CBT</span>
                      </span>
                      <input
                        type="radio"
                        checked={timingChoice === 'NOW'}
                        onChange={() => setTimingChoice('NOW')}
                        className="w-4 h-4 text-brand-navy"
                      />
                    </div>

                    <div>
                      <h4 className="font-black text-base text-brand-navy">
                        Start Exam Right Now
                      </h4>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        Appear immediately for the 45-minute CBT exam hall on this device. Instant evaluation and scholarship certificate.
                      </p>
                    </div>

                    <div className="text-[11px] text-slate-500 space-y-1 pt-1 font-semibold">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>30 Questions (PCM/PCB)</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Instant Scorecard &amp; Waiver Award</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 mt-2 border-t border-slate-100">
                    <span className="text-xs font-black text-brand-navy">
                      ⚡ Ready to start now
                    </span>
                  </div>
                </div>

                {/* OPTION B: SCHEDULE FOR LATER */}
                <div
                  onClick={() => setTimingChoice('LATER')}
                  className={`p-5 rounded-2xl border-2 cursor-pointer transition-all duration-200 relative flex flex-col justify-between ${
                    timingChoice === 'LATER'
                      ? 'border-brand-navy bg-brand-yellow/10 ring-2 ring-brand-yellow shadow-md'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-1 rounded-full bg-blue-600 text-white font-black text-[10px] uppercase tracking-wider flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        <span>Book Slot</span>
                      </span>
                      <input
                        type="radio"
                        checked={timingChoice === 'LATER'}
                        onChange={() => setTimingChoice('LATER')}
                        className="w-4 h-4 text-brand-navy"
                      />
                    </div>

                    <div>
                      <h4 className="font-black text-base text-brand-navy">
                        Schedule Exam for Later
                      </h4>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        Select a date &amp; slot. You will see a live countdown timer and notification alert on your RSAT Student Dashboard.
                      </p>
                    </div>

                    <div className="text-[11px] text-slate-500 space-y-1 pt-1 font-semibold">
                      <div className="flex items-center gap-1.5">
                        <Bell className="w-3.5 h-3.5 text-blue-600" />
                        <span>Notification Bell reminder on portal</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Practice with Sample Papers first</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 mt-2 border-t border-slate-100">
                    <span className="text-xs font-black text-blue-700">
                      📅 Pick convenient date &amp; time below
                    </span>
                  </div>
                </div>

              </div>

              {/* Slot Picker Details if 'LATER' is selected */}
              {timingChoice === 'LATER' && (
                <div className="p-5 rounded-2xl border-2 border-blue-200 bg-blue-50/50 space-y-4 animate-in slide-in-from-top-2">
                  <h5 className="font-black text-xs uppercase tracking-wider text-blue-900 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-blue-600" />
                    <span>Select Exam Date &amp; Time Slot:</span>
                  </h5>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Exam Date *</label>
                      <input
                        type="date"
                        value={scheduledDate}
                        min={new Date().toISOString().split('T')[0]}
                        onChange={(e) => setScheduledDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-bold text-xs focus:outline-none focus:ring-2 focus:ring-brand-yellow"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Time Slot *</label>
                      <select
                        value={selectedSlot}
                        onChange={(e) => setSelectedSlot(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-bold text-xs focus:outline-none focus:ring-2 focus:ring-brand-yellow"
                      >
                        {TIME_SLOTS.map(slot => (
                          <option key={slot} value={slot}>{slot}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-white border border-blue-200 text-xs text-blue-900 font-medium flex items-center gap-2">
                    <Bell className="w-4 h-4 text-blue-600 flex-shrink-0 animate-bounce" />
                    <span>
                      Confirmed slot will show in the <strong>Notification Bell</strong> of your dedicated RSAT Student Portal with a live countdown timer.
                    </span>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-800 transition"
                >
                  Close &amp; Decide Later
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleSaveTimingAndProceed}
                  className="px-8 py-4 bg-brand-navy hover:bg-brand-navyLight text-brand-yellow rounded-2xl font-black text-sm uppercase tracking-wider shadow-xl transition flex items-center gap-2 transform hover:scale-105 active:scale-95 disabled:opacity-50"
                >
                  {timingChoice === 'NOW' ? (
                    <>
                      <Zap className="w-4 h-4 fill-brand-yellow" />
                      <span>Start RSAT Exam Right Now</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  ) : (
                    <>
                      <Calendar className="w-4 h-4" />
                      <span>Confirm Slot &amp; Open RSAT Dashboard</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>

            </div>
          )}

          {/* ========================================================= */}
          {/* STEP 4: PAYMENT SUCCESS & AUTO-LAUNCH CBT */}
          {/* ========================================================= */}
          {step === 'SUCCESS' && (
            <div className="text-center py-6 space-y-6 animate-in zoom-in-95">
              
              <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center shadow-lg border-4 border-emerald-200">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div>
                <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-black text-xs uppercase tracking-wider">
                  Payment Verified (₹{transactionData?.feePaid || rsatFeeAmount} Paid)
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
                  RSAT Scholarship Hall Activated!
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto mt-1">
                  Your registration fee of <strong>₹{transactionData?.feePaid || rsatFeeAmount}</strong> has been confirmed. Your test hall is ready for immediate assessment.
                </p>
              </div>

              {/* Receipt Summary Card */}
              {transactionData && (
                <div className="max-w-md mx-auto p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left text-xs space-y-2">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <span className="font-bold text-slate-500">Student Name:</span>
                    <span className="font-black text-slate-900">{transactionData.studentName}</span>
                  </div>
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <span className="font-bold text-slate-500">Roll Number:</span>
                    <span className="font-mono font-black text-brand-navy">{transactionData.rollNumber}</span>
                  </div>
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <span className="font-bold text-slate-500">Transaction ID:</span>
                    <span className="font-mono text-slate-700">{transactionData.transactionId}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-bold text-slate-500">Amount Paid:</span>
                    <span className="font-black text-emerald-600 text-sm">₹{transactionData.feePaid || rsatFeeAmount} (Success)</span>
                  </div>
                </div>
              )}

              {/* Auto Redirect Banner */}
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-bold max-w-md mx-auto">
                Opening RSAT Computer Based Test hall in {autoRedirectTimer} seconds...
              </div>

              {/* Enter Exam Now Button */}
              <button
                type="button"
                onClick={handleLaunchExam}
                className="w-full max-w-md mx-auto px-8 py-4 bg-brand-navy hover:bg-brand-navyLight text-brand-yellow rounded-2xl font-black text-sm uppercase tracking-wider shadow-2xl transition flex items-center justify-center gap-2 transform hover:scale-105 active:scale-95"
              >
                <Zap className="w-5 h-5 text-brand-yellow" />
                <span>Enter RSAT Exam Hall Now</span>
                <ArrowRight className="w-4 h-4 text-brand-yellow" />
              </button>

            </div>
          )}

        </div>

      </div>
    </div>
  );
}
