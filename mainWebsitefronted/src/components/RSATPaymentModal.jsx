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
  Pencil,
  QrCode,
  RefreshCw
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { api } from '../services/api';
import { openCashfreeCheckout, tryMountCashfreeUpiQr } from '../utils/cashfree';
import RsatLogo, { RsatBrandText } from './RsatLogo';

const TIME_SLOTS = [
  '10:00 AM – 10:45 AM',
  '02:00 PM – 02:45 PM',
  '05:00 PM – 05:45 PM',
  '08:00 PM – 08:45 PM'
];

export const DYNAMIC_CLASS_OPTIONS = {
  IIT_JEE: ['Class 11', 'Class 12'],
  NEET: ['Class 11', 'Class 12'],
  FOUNDATION: ['Class 9th & 10th']
};
export const ALL_CLASSES = ['Class 11', 'Class 12', 'Class 9th & 10th'];

const formatClassOptionLabel = (cls) => (cls === 'Class 11' ? 'Class 11th' : cls === 'Class 12' ? 'Class 12th' : cls);
const normalizeClassSelection = (stream, rawClass) => {
  const allowed = DYNAMIC_CLASS_OPTIONS[stream] || ALL_CLASSES;
  const s = String(rawClass || '').trim().toLowerCase();
  if (stream === 'FOUNDATION' || s.includes('9') || s.includes('10')) return allowed.includes('Class 9th & 10th') ? 'Class 9th & 10th' : allowed[0];
  if (s.includes('12')) return 'Class 12';
  if (s.includes('11')) return 'Class 11';
  return allowed[0];
};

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
  const [pendingCashfreeOrder, setPendingCashfreeOrder] = useState(null); // { orderId, paymentSessionId, environment }
  const [qrState, setQrState] = useState('IDLE'); // 'IDLE' | 'LOADING' | 'INLINE_ACTIVE' | 'MODAL_ACTIVE'
  const qrCleanupRef = useRef(null);
  const pollIntervalRef = useRef(null);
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
    targetClass: normalizeClassSelection(user?.targetStream || 'NEET', user?.targetClass || 'Class 11'),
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
    setRsatSuccessMsg('');
    const cleanEmail = authEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError('Please enter a valid registered email address');
      return;
    }
    if (!authPassword.trim()) {
      setAuthError('Please enter your account password');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await api.studentEmailLogin({
        email: cleanEmail,
        password: authPassword.trim(),
        originExam: 'RSAT'
      });
      if (res.success && res.data?.user) {
        const loggedUser = res.data.user;
        if (onLoginSuccess) onLoginSuccess(loggedUser);
        setForm(prev => ({
          ...prev,
          fullName: loggedUser.fullName || prev.fullName,
          email: loggedUser.email || cleanEmail,
          mobile: loggedUser.mobile || prev.mobile,
          stream: loggedUser.targetStream || prev.stream,
          targetClass: loggedUser.targetClass || prev.targetClass
        }));
        setRsatSuccessMsg(`Welcome back, ${loggedUser.fullName}! Your RSAT profile is ready.`);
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
    setRsatSuccessMsg('');

    const cleanName = form.fullName.trim();
    const cleanEmail = (authEmail || form.email || '').trim().toLowerCase();
    const cleanMobile = String(form.mobile || '').replace(/\D/g, '').slice(-10);
    const cleanPassword = authPassword.trim();

    if (!cleanName) {
      setAuthError('Please enter student full name');
      return;
    }
    if (!cleanMobile || cleanMobile.length !== 10) {
      setAuthError('Please enter a valid 10-digit mobile number');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError('Please enter a valid email address');
      return;
    }
    if (!cleanPassword || cleanPassword.length < 6) {
      setAuthError('Password must be at least 6 characters long');
      return;
    }

    setAuthLoading(true);
    try {
      const res = await api.studentEmailSignup({
        fullName: cleanName,
        email: cleanEmail,
        mobile: cleanMobile,
        password: cleanPassword,
        targetStream: form.stream,
        targetClass: form.targetClass,
        schoolName: form.schoolName,
        examMode: form.examMode,
        originExam: 'RSAT'
      });
      if (res.success && res.data?.user) {
        const createdUser = res.data.user;
        if (onLoginSuccess) onLoginSuccess(createdUser);
        setForm(prev => ({
          ...prev,
          fullName: createdUser.fullName || cleanName,
          email: createdUser.email || cleanEmail,
          mobile: createdUser.mobile || cleanMobile
        }));
        setRsatSuccessMsg(
          createdUser.rollNumber
            ? `Registered! Candidate Roll No: ${createdUser.rollNumber}. Complete ₹${rsatFeeAmount} fee below to unlock Exam.`
            : `Registered successfully! Complete ₹${rsatFeeAmount} fee below to unlock your RSAT CBT exam.`
        );
        setStep('PAYMENT');
      } else {
        setAuthError(res.message || 'Sign up failed. Please check details and try again.');
      }
    } catch (err) {
      setAuthError(err.message || 'Sign up request failed. Please try again.');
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

  // Cleanup inline Cashfree QR & poll intervals cleanly
  const stopQrAndPolling = () => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    if (qrCleanupRef.current) {
      try {
        qrCleanupRef.current();
      } catch (_) {
        // ignore
      }
      qrCleanupRef.current = null;
    }
    setQrState('IDLE');
  };

  useEffect(() => {
    return () => {
      stopQrAndPolling();
    };
  }, []);

  // Intelligent initial step routing + Cashfree redirect return recovery
  useEffect(() => {
    if (isOpen) {
      // 1. Check if returning from Cashfree HTTPS redirect (?cf_order_id=...)
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const cfRedirectOrderId = urlParams.get('cf_order_id') || urlParams.get('order_id');
        const pendingRaw = sessionStorage.getItem('rp_pending_rsat_order');
        if (cfRedirectOrderId && pendingRaw) {
          const parsed = JSON.parse(pendingRaw);
          if (parsed?.orderId === cfRedirectOrderId) {
            if (parsed.form) {
              setForm((prev) => ({ ...prev, ...parsed.form }));
            }
            setPendingCashfreeOrder({ orderId: cfRedirectOrderId });
            setStep('PAYMENT');
            const cleanUrl = `${window.location.pathname}${window.location.hash || ''}`;
            window.history.replaceState({}, document.title, cleanUrl);
            verifyPendingRsatOrder(cfRedirectOrderId, parsed.form || form, false);
            return;
          }
        }
      } catch (_) {
        // ignore URL recovery parse error
      }

      const mobileToCheck = user?.mobile || form.mobile;
      if (mobileToCheck) {
        const localPaid = localStorage.getItem(`rp_rsat_paid_${mobileToCheck}`);
        if (localPaid) {
          // Already paid! Move directly to exam timing options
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

      // If user is already logged in but not paid, go straight to payment step
      if (user && user.mobile) {
        setStep('PAYMENT');
      } else {
        setStep('FORM');
      }
    } else {
      // Reset state on close
      stopQrAndPolling();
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



  const completeVerifiedRsatRegistration = async ({ orderId, verifyData, formSnapshot }) => {
    const activeForm = formSnapshot || form;
    const studentName = activeForm.fullName || user?.fullName || 'RSAT Aspirant';
    const studentMobile = activeForm.mobile || user?.mobile || '';
    const studentEmail = activeForm.email || user?.email || `${studentMobile}@student.rankerspath.in`;

    const res = await api.registerRSAT({
      fullName: studentName,
      mobile: studentMobile,
      email: studentEmail,
      stream: activeForm.stream,
      targetClass: activeForm.targetClass,
      schoolName: activeForm.schoolName,
      preferredCentre: activeForm.preferredCentre,
      paymentMode: verifyData?.payment_method || 'CASHFREE',
      transactionId: verifyData?.cf_payment_id || orderId,
      orderId: orderId,
      gateway: 'CASHFREE'
    });

    stopQrAndPolling();
    setLoading(false);

    if (res.success && res.data) {
      try {
        sessionStorage.removeItem('rp_pending_rsat_order');
        sessionStorage.removeItem('rp_pending_cf_flow');
      } catch (_) {}

      const rollNumber = res.data.registration?.rollNumber || `RSAT-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      const paidAmt = res.data.registration?.feePaid || verifyData?.order_amount || rsatFeeAmount;

      if (studentMobile) {
        localStorage.setItem(`rp_rsat_paid_${studentMobile}`, rollNumber);
      }

      setPendingCashfreeOrder(null);
      setTransactionData({
        rollNumber,
        studentName,
        feePaid: paidAmt,
        transactionId: verifyData?.cf_payment_id || orderId,
        orderId,
        gateway: 'CASHFREE',
        qrCodeDataUrl: res.data.registration?.qrCodeDataUrl || null,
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
      return true;
    }

    setPaymentError(res.message || 'Registration recording failed. Please contact support with your Order ID.');
    return false;
  };

  const verifyPendingRsatOrder = async (orderIdToCheck, formSnapshot = form, silentIfUnpaid = false) => {
    if (!orderIdToCheck) return false;
    if (!silentIfUnpaid) {
      setLoading(true);
      setPaymentError('');
    }
    try {
      const verifyRes = await api.verifyCashfreePayment({
        order_id: orderIdToCheck,
        orderAmount: rsatFeeAmount
      });

      if (verifyRes && verifyRes.success) {
        return await completeVerifiedRsatRegistration({
          orderId: orderIdToCheck,
          verifyData: verifyRes.data,
          formSnapshot
        });
      }

      if (!silentIfUnpaid) {
        setLoading(false);
        setPaymentError(
          verifyRes?.message ||
            'Payment abhi Cashfree par confirm nahi hui hai. QR scan karke payment complete karein, phir Verify dabayein.'
        );
      }
      return false;
    } catch (err) {
      if (!silentIfUnpaid) {
        setLoading(false);
        setPaymentError(err.message || 'Verification failed. Please retry in a few seconds.');
      }
      return false;
    }
  };

  const ensureCashfreeOrder = async () => {
    const studentName = (form.fullName || user?.fullName || 'RSAT Aspirant').trim();
    const rawMobile = (form.mobile || user?.mobile || '').replace(/\D/g, '');
    const studentMobile = rawMobile.slice(-10);

    if (!studentMobile || studentMobile.length < 10) {
      throw new Error('Please enter a valid 10-digit mobile number before making payment.');
    }

    const studentEmail = (form.email || user?.email || `${studentMobile}@student.rankerspath.in`).trim();

    if (pendingCashfreeOrder?.paymentSessionId && pendingCashfreeOrder?.orderId) {
      return {
        ...pendingCashfreeOrder,
        formSnapshot: { ...form, fullName: studentName, mobile: studentMobile, email: studentEmail }
      };
    }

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
    const cfEnv = orderData.environment || 'PROD';

    if (!orderRes.success || !paymentSessionId || !orderId) {
      throw new Error(orderRes.message || 'Failed to initialize Cashfree payment session.');
    }

    const created = { orderId, paymentSessionId, environment: cfEnv };
    setPendingCashfreeOrder(created);

    const formSnapshot = { ...form, fullName: studentName, mobile: studentMobile, email: studentEmail };
    try {
      sessionStorage.setItem('rp_pending_cf_flow', 'RSAT');
      sessionStorage.setItem(
        'rp_pending_rsat_order',
        JSON.stringify({ orderId, form: formSnapshot, timestamp: Date.now() })
      );
    } catch (_) {}

    return { ...created, formSnapshot };
  };

  const launchHostedCashfreeModal = async ({ orderId, paymentSessionId, environment, formSnapshot }) => {
    setQrState('MODAL_ACTIVE');
    setLoading(true);

    const checkoutResult = await openCashfreeCheckout({
      paymentSessionId,
      environment,
      returnUrl: `${window.location.origin}/?cf_order_id=${orderId}`
    });

    // Even if user closed the modal right after scanning QR, always verify server-side once
    if (!checkoutResult || checkoutResult.cancelled || checkoutResult.redirected) {
      const paidAfterClose = await verifyPendingRsatOrder(orderId, formSnapshot, true);
      if (!paidAfterClose) {
        setQrState('IDLE');
        setLoading(false);
      }
      return;
    }

    if (!checkoutResult.success) {
      const paidAnyway = await verifyPendingRsatOrder(orderId, formSnapshot, true);
      if (!paidAnyway) {
        setQrState('IDLE');
        throw new Error(checkoutResult.error?.message || 'Cashfree payment was not completed.');
      }
      return;
    }

    // Payment reported succeeded inside Cashfree modal -> confirm with Cashfree PG API
    const ok = await verifyPendingRsatOrder(orderId, formSnapshot, false);
    if (!ok) {
      setQrState('IDLE');
    }
  };

  const handleGenerateInlineUpiQr = async () => {
    setPaymentError('');
    setPaymentMethod('UPI');
    setQrState('LOADING');
    try {
      const orderInfo = await ensureCashfreeOrder();
      const { orderId, paymentSessionId, environment, formSnapshot } = orderInfo;

      // Attempt Cashfree official inline UPI QR component first; seamlessly open Cashfree Modal QR if S2S isn't enabled
      if (qrCleanupRef.current) {
        qrCleanupRef.current();
        qrCleanupRef.current = null;
      }

      // Wait a tick for #rsat-cashfree-upi-qr container to mount cleanly
      await new Promise((resolve) => setTimeout(resolve, 60));

      setQrState('INLINE_ACTIVE');
      const { cleanup } = await tryMountCashfreeUpiQr({
        paymentSessionId,
        environment,
        containerSelector: '#rsat-cashfree-upi-qr',
        size: '190px',
        returnUrl: `${window.location.origin}/?cf_order_id=${orderId}`,
        onPaid: async () => {
          await verifyPendingRsatOrder(orderId, formSnapshot, false);
        },
        onFallbackRequired: async () => {
          // Merchant account uses Cashfree Hosted Modal Checkout for Dynamic UPI QR -> open automatically with zero error
          try {
            await launchHostedCashfreeModal({ orderId, paymentSessionId, environment, formSnapshot });
          } catch (modalErr) {
            setPaymentError(modalErr.message || 'Could not open Cashfree QR checkout. Please try again.');
            setQrState('IDLE');
            setLoading(false);
          }
        },
        onError: (msg) => {
          setPaymentError(msg || 'Could not load Cashfree QR. Please use Pay Securely below.');
          setQrState('IDLE');
        }
      });

      qrCleanupRef.current = cleanup;

      // Start live polling every 3s while inline QR is active
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      let pollCount = 0;
      pollIntervalRef.current = setInterval(async () => {
        pollCount += 1;
        if (pollCount > 60) {
          clearInterval(pollIntervalRef.current);
          pollIntervalRef.current = null;
          return;
        }
        await verifyPendingRsatOrder(orderId, formSnapshot, true);
      }, 3000);
    } catch (err) {
      console.error('QR generation error:', err);
      setPaymentError(err.message || 'Failed to generate UPI QR. Please try again.');
      setQrState('IDLE');
      setLoading(false);
    }
  };

  const handleProcessCashfreePayment = async () => {
    setPaymentError('');
    setLoading(true);
    try {
      const orderInfo = await ensureCashfreeOrder();
      await launchHostedCashfreeModal(orderInfo);
    } catch (err) {
      console.error('Cashfree payment failed:', err);
      setPaymentError(err.message || 'Cashfree payment could not be completed. Please try again.');
      setLoading(false);
      setQrState('IDLE');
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
                          inputMode="numeric"
                          placeholder="98XXXXXXXX"
                          value={form.mobile}
                          onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, '').slice(-10) })}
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
                          const defaultClass = DYNAMIC_CLASS_OPTIONS[newStream]?.[0] || 'Class 11';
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
                            {formatClassOptionLabel(cls)}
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
                    <form onSubmit={handleStudentLogin} noValidate className="space-y-4">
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

                      {authError && (
                        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2 font-semibold">
                          <AlertCircle className="w-4 h-4 flex-shrink-0" />
                          <span>{authError}</span>
                        </div>
                      )}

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
                    <form onSubmit={handleStudentSignup} noValidate className="space-y-4">
                      {/* 1. Full Name & Mobile */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold text-slate-700">
                        <div>
                          <label className="block mb-1 text-slate-900 font-bold">Student Full Name *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Rahul Sharma"
                            value={form.fullName}
                            onChange={(e) => {
                              setAuthError('');
                              setForm({ ...form, fullName: e.target.value });
                            }}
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
                              inputMode="numeric"
                              placeholder="98XXXXXXXX"
                              value={form.mobile}
                              onChange={(e) => {
                                setAuthError('');
                                setForm({ ...form, mobile: e.target.value.replace(/\D/g, '').slice(-10) });
                              }}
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
                              const defaultClass = DYNAMIC_CLASS_OPTIONS[newStream]?.[0] || 'Class 11';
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

                      {authError && (
                        <div
                          role="alert"
                          className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl space-y-2 font-semibold"
                        >
                          <div className="flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-600" />
                            <span>{authError}</span>
                          </div>
                          {authError.toLowerCase().includes('already exists') && (
                            <button
                              type="button"
                              onClick={() => {
                                setAuthMode('SIGNIN');
                                setAuthError('');
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-brand-navy text-brand-yellow text-[11px] font-bold hover:opacity-90 transition cursor-pointer"
                            >
                              <LogIn className="w-3 h-3" />
                              <span>Log In with {authEmail} Instead</span>
                            </button>
                          )}
                        </div>
                      )}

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
              {rsatSuccessMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" aria-hidden="true" />
                  <span>{rsatSuccessMsg}</span>
                </div>
              )}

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
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-800">
                          Instant UPI QR &amp; App Pay
                        </span>
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          Direct to Cashfree Merchant Account
                        </span>
                      </div>

                      {/* Official Cashfree Live Dynamic UPI QR Section */}
                      <div className="rounded-2xl border-2 border-dashed border-emerald-300 bg-gradient-to-br from-emerald-50/60 via-white to-slate-50 p-4 flex flex-col sm:flex-row items-center gap-4">
                        <div className="w-[156px] min-h-[156px] rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col items-center justify-center p-2.5 flex-shrink-0 overflow-hidden">
                          <div
                            id="rsat-cashfree-upi-qr"
                            className={qrState === 'INLINE_ACTIVE' ? 'flex items-center justify-center' : 'hidden'}
                          />
                          {qrState !== 'INLINE_ACTIVE' && (
                            <div className="flex flex-col items-center text-center gap-2">
                              <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                                <QrCode className="w-9 h-9" aria-hidden="true" />
                              </div>
                              <div>
                                <p className="text-[11px] font-black text-slate-900">
                                  ₹{rsatFeeAmount} Dynamic QR
                                </p>
                                <p className="text-[10px] font-semibold text-slate-500">
                                  Cashfree Verified UPI
                                </p>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex-1 text-center sm:text-left space-y-2.5 min-w-0">
                          <div>
                            <h5 className="text-xs sm:text-sm font-black text-slate-900">
                              Scan &amp; Pay via GPay, PhonePe, Paytm or BHIM
                            </h5>
                            <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">
                              {qrState === 'INLINE_ACTIVE'
                                ? 'QR Code active! Scan from any UPI app to complete ₹' + rsatFeeAmount + ' payment — portal unlocks automatically.'
                                : 'Click below to generate your verified ₹' + rsatFeeAmount + ' Dynamic Cashfree UPI QR Code (auto-verifies in real time).'}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                            <button
                              type="button"
                              disabled={loading || qrState === 'LOADING'}
                              onClick={handleGenerateInlineUpiQr}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-navy hover:bg-brand-navyLight text-brand-yellow text-xs font-extrabold shadow-sm transition cursor-pointer disabled:opacity-50"
                            >
                              {qrState === 'LOADING' ? (
                                <>
                                  <span className="w-3.5 h-3.5 border-2 border-brand-yellow border-t-transparent rounded-full animate-spin" />
                                  <span>Generating Live QR...</span>
                                </>
                              ) : (
                                <>
                                  <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{qrState === 'INLINE_ACTIVE' ? 'Refresh / Open QR Popup' : 'Show Live UPI QR Code'}</span>
                                </>
                              )}
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                            {['Google Pay', 'PhonePe', 'Paytm', 'BHIM UPI'].map((app) => (
                              <button
                                key={app}
                                type="button"
                                onClick={() => setSelectedUpiApp(app)}
                                className={`px-2 py-1 rounded-lg border text-[10px] font-bold transition cursor-pointer ${
                                  selectedUpiApp === app
                                    ? 'border-brand-navy bg-brand-navy/5 text-brand-navy'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                                }`}
                              >
                                {app}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {pendingCashfreeOrder?.orderId && (
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3 flex-wrap">
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold text-amber-900">
                              Order Active: <span className="font-mono">{pendingCashfreeOrder.orderId}</span>
                            </p>
                            <p className="text-[10px] text-amber-800">
                              Already scanned &amp; paid? Click Verify to unlock your RSAT CBT immediately.
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => verifyPendingRsatOrder(pendingCashfreeOrder.orderId, form, false)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw className="w-3 h-3" aria-hidden="true" />
                            <span>Verify Payment</span>
                          </button>
                        </div>
                      )}
                    </div>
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
                  {transactionData.qrCodeDataUrl && (
                    <div className="pt-3 mt-2 border-t border-slate-200 flex items-center gap-3">
                      <img
                        src={transactionData.qrCodeDataUrl}
                        alt="RSAT Digital Pass QR"
                        className="w-16 h-16 rounded-lg border border-slate-300 bg-white p-1 flex-shrink-0"
                      />
                      <div>
                        <p className="font-black text-slate-800 text-[11px]">Digital RSAT Pass QR Verified</p>
                        <p className="text-[10px] text-slate-500">Linked to Roll No. {transactionData.rollNumber}</p>
                      </div>
                    </div>
                  )}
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
