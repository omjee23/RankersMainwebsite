import React, { useState } from 'react';
import {
  X,
  Lock,
  Mail,
  Key,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Sparkles
} from 'lucide-react';
import { api } from '../services/api';

export default function AuthModal({ isOpen, onClose, onLoginSuccess }) {
  // Mode: 'LOGIN' or 'FORGOT_PASSWORD'
  const [authMode, setAuthMode] = useState('LOGIN');

  // Login form state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Forgot password form state
  const [forgotStep, setForgotStep] = useState('REQUEST_OTP'); // 'REQUEST_OTP', 'VERIFY_OTP', 'SUCCESS'
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [devOtpCode, setDevOtpCode] = useState('');

  // UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  if (!isOpen) return null;

  // Handle Student Login
  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    if (!loginIdentifier.trim() || !loginPassword.trim()) {
      setError('Please enter your registered Email or Student ID and Password.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.studentEmailLogin({
        email: loginIdentifier.trim(),
        password: loginPassword.trim(),
        originExam: 'PORTAL'
      });
      setLoading(false);

      if (res.success && res.data?.user) {
        onLoginSuccess(res.data.user);
        onClose();
      } else {
        setError(res.message || 'Invalid email or password. Please verify your credentials or use Forgot Password.');
      }
    } catch (err) {
      setLoading(false);
      setError(err.message || 'Login failed. Please check your network connection.');
    }
  };

  // Step 1: Request 5-digit OTP
  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    const cleanEmail = forgotEmail.trim().toLowerCase();

    if (!cleanEmail) {
      setError('Please enter your registered student email address or Student ID.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.requestStudentPasswordResetOtp(cleanEmail);
      setLoading(false);

      if (res.success) {
        if (res.data?.email) setForgotEmail(res.data.email);
        if (res.data?.devOtp) setDevOtpCode(res.data.devOtp);
        else setDevOtpCode('');
        setInfoMessage(res.message || '5-digit OTP sent to your email.');
        setForgotStep('VERIFY_OTP');
      } else {
        setError(res.message || 'No student account found with this email.');
      }
    } catch (err) {
      setLoading(false);
      setError(err.message || 'Failed to request OTP. Please try again.');
    }
  };

  // Step 2: Verify OTP and Reset Password
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    const cleanOtp = forgotOtp.trim();

    if (cleanOtp.length !== 5) {
      setError('Please enter the 5-digit OTP received on your email.');
      return;
    }

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.resetStudentPassword({
        email: forgotEmail.trim().toLowerCase(),
        otp: cleanOtp,
        newPassword,
        confirmPassword
      });
      setLoading(false);

      if (res.success) {
        setForgotStep('SUCCESS');
      } else {
        setError(res.message || 'Invalid or expired OTP. Please try again.');
      }
    } catch (err) {
      setLoading(false);
      setError(err.message || 'Failed to reset password. Please try again.');
    }
  };

  const switchToForgot = () => {
    setError('');
    setInfoMessage('');
    if (loginIdentifier.includes('@')) {
      setForgotEmail(loginIdentifier.trim());
    }
    setForgotStep('REQUEST_OTP');
    setAuthMode('FORGOT_PASSWORD');
  };

  const switchToLogin = () => {
    setError('');
    setInfoMessage('');
    if (forgotEmail) {
      setLoginIdentifier(forgotEmail);
    }
    setAuthMode('LOGIN');
    setForgotStep('REQUEST_OTP');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-brand-navy to-[#0B1B3D] p-5 sm:p-6 text-white text-center relative flex-shrink-0">
          <button
            onClick={onClose}
            type="button"
            className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="w-12 h-12 rounded-2xl bg-brand-yellow/20 text-brand-yellow flex items-center justify-center mx-auto mb-2.5 shadow-inner">
            {authMode === 'LOGIN' ? (
              <Lock className="w-6 h-6" />
            ) : (
              <Key className="w-6 h-6" />
            )}
          </div>
          <h3 className="text-xl font-extrabold text-white">
            {authMode === 'LOGIN' ? 'Student Portal Login' : 'Reset Student Password'}
          </h3>
          <p className="text-xs text-brand-yellow font-semibold mt-0.5">
            {authMode === 'LOGIN'
              ? 'Safalta Ka Sankalp • Enrolled Coaching Students'
              : 'Secure 5-Digit Email Verification'}
          </p>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-7 space-y-4 overflow-y-auto flex-1">
          
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-start gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {infoMessage && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800 flex items-start gap-2 animate-in fade-in">
              <Sparkles className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
              <span>{infoMessage}</span>
            </div>
          )}

          {/* ========================================================= */}
          {/* VIEW A: LOGIN ONLY (EMAIL & PASSWORD) */}
          {/* ========================================================= */}
          {authMode === 'LOGIN' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Registered Email or Student ID *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    autoComplete="username"
                    required
                    autoFocus
                    placeholder="student@example.com or Rankers@1001"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-brand-yellow focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 uppercase">
                    Password *
                  </label>
                  <button
                    type="button"
                    onClick={switchToForgot}
                    className="text-xs font-bold text-amber-600 hover:text-amber-800 hover:underline"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    placeholder="Enter your student password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full pl-10 pr-12 py-3 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-brand-yellow focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword(!showLoginPassword)}
                    className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-700"
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 bg-brand-navy hover:bg-[#081533] text-brand-yellow rounded-xl font-extrabold text-sm shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 mt-2"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>{loading ? 'Authenticating...' : 'Enter Student Portal'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {/* Informative Coaching Notice */}
              <div className="mt-4 p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-[11px] text-slate-600 space-y-1">
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                  <span>Coaching Enrolled Students Notice</span>
                </div>
                <p className="leading-relaxed text-slate-500">
                  Student portal accounts are generated by administration upon admission approval and sent to your registered Email / WhatsApp. Log in with your Registered Email or Student ID, and use <strong>Forgot Password?</strong> anytime to set a new password via Email OTP.
                </p>
              </div>
            </form>
          ) : forgotStep === 'REQUEST_OTP' ? (
            /* ========================================================= */
            /* VIEW B1: FORGOT PASSWORD - STEP 1 (REQUEST OTP) */
            /* ========================================================= */
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div className="text-center space-y-1">
                <p className="text-xs text-slate-600">
                  Enter your registered student email address. We will send a <strong>5-digit verification code (OTP)</strong> to reset your password.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Registered Email or Student ID *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="student@example.com or Rankers@1001"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 text-sm font-medium focus:ring-2 focus:ring-brand-yellow focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 bg-brand-navy hover:bg-[#081533] text-brand-yellow rounded-xl font-extrabold text-sm shadow-md transition flex items-center justify-center gap-2"
              >
                <Mail className="w-4 h-4 text-brand-yellow" />
                <span>{loading ? 'Sending 5-Digit OTP...' : 'Send 5-Digit OTP'}</span>
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={switchToLogin}
                  className="text-xs text-slate-500 hover:text-slate-800 font-bold underline"
                >
                  Back to Student Login
                </button>
              </div>
            </form>
          ) : forgotStep === 'VERIFY_OTP' ? (
            /* ========================================================= */
            /* VIEW B2: FORGOT PASSWORD - STEP 2 (ENTER OTP & RESET) */
            /* ========================================================= */
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-center">
                <p className="text-xs text-amber-900">
                  Enter the 5-digit code sent to: <strong className="font-mono">{forgotEmail}</strong>
                </p>
                {devOtpCode && (
                  <p className="text-[11px] text-amber-700 font-mono mt-0.5">
                    Code: <strong>{devOtpCode}</strong>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1 text-center">
                  5-Digit Verification Code (OTP) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={5}
                  required
                  autoFocus
                  placeholder="&bull; &bull; &bull; &bull; &bull;"
                  value={forgotOtp}
                  onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, ''))}
                  className="w-full py-3 text-center text-2xl font-mono font-black tracking-widest rounded-xl border-2 border-brand-yellow focus:ring-4 focus:ring-brand-yellow/20 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  New Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    placeholder="Min 6 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full pl-10 pr-12 py-2.5 rounded-xl border border-slate-300 text-sm font-medium focus:ring-2 focus:ring-brand-yellow focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-700"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Confirm New Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium focus:ring-2 focus:ring-brand-yellow focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 bg-brand-navy hover:bg-[#081533] text-brand-yellow rounded-xl font-extrabold text-sm shadow-md transition flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>{loading ? 'Updating Password...' : 'Verify OTP & Update Password'}</span>
              </button>

              <div className="flex items-center justify-between text-xs pt-2">
                <button
                  type="button"
                  onClick={() => setForgotStep('REQUEST_OTP')}
                  className="text-slate-500 hover:text-slate-800 underline"
                >
                  Resend OTP / Change Email
                </button>
                <button
                  type="button"
                  onClick={switchToLogin}
                  className="text-amber-600 font-bold hover:underline"
                >
                  Back to Login
                </button>
              </div>
            </form>
          ) : (
            /* ========================================================= */
            /* VIEW B3: FORGOT PASSWORD - STEP 3 (SUCCESS) */
            /* ========================================================= */
            <div className="text-center space-y-4 py-2">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <div>
                <h4 className="text-lg font-black text-slate-900">Password Updated Successfully!</h4>
                <p className="text-xs text-slate-500 mt-1">
                  Your student portal password has been reset. You can now log in using your updated password.
                </p>
              </div>
              <button
                type="button"
                onClick={switchToLogin}
                className="w-full py-3.5 bg-brand-navy hover:bg-[#081533] text-brand-yellow rounded-xl font-extrabold text-sm shadow-md transition flex items-center justify-center gap-2"
              >
                <span>Proceed to Student Login</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
