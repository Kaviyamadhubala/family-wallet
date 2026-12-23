
import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  User,
  Phone,
  Shield,
  ArrowRight,
  KeyRound,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import api from '../services/api';

export default function Login({ onGoToRegister }) {
  const { login } = useAuth();
  const { lang, toggleLanguage, t } = useLanguage();

  const [usernameOrMobile, setUsernameOrMobile] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Forgot password OTP modal state
  const [forgotModal, setForgotModal] = useState(false);
  const [forgotMobile, setForgotMobile] = useState('');
  const [otpStep, setOtpStep] = useState(1);
  const [demoOtp, setDemoOtp] = useState('');
  const [enteredOtp, setEnteredOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forgotMessage, setForgotMessage] = useState('');
  const [forgotError, setForgotError] = useState('');

  // Login
  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    if (!usernameOrMobile || !password) {
      setError(
        lang === 'ta'
          ? 'அனைத்து புலங்களையும் நிரப்பவும்'
          : 'Please fill all fields'
      );
      return;
    }

    setLoading(true);

    try {
      await login(usernameOrMobile.trim(), password);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          (lang === 'ta'
            ? 'உள்நுழைவு தோல்வியடைந்தது. பயனர் பெயர் மற்றும் கடவுச்சொல்லை சரிபார்க்கவும்.'
            : 'Login failed. Please check your credentials.')
      );
    } finally {
      setLoading(false);
    }
  };

  // Request OTP
  const handleSendOtp = async (e) => {
    e.preventDefault();
    setForgotError('');
    setForgotMessage('');

    if (!forgotMobile.trim()) {
      setForgotError(
        lang === 'ta'
          ? 'கைபேசி எண்ணை உள்ளிடவும்'
          : 'Enter mobile number'
      );
      return;
    }

    try {
      const res = await api.post(
        '/api/auth/forgot-password/request-otp',
        {
          mobile_number: forgotMobile.trim()
        }
      );

      setDemoOtp(res.data.demo_otp);
      setForgotMessage(res.data.message);
      setOtpStep(2);
    } catch (err) {
      setForgotError(
        err.response?.data?.detail || 'Failed to request OTP'
      );
    }
  };

  // Reset password
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setForgotError('');
    setForgotMessage('');

    if (!enteredOtp || !newPassword) {
      setForgotError(
        lang === 'ta'
          ? 'அனைத்து புலங்களையும் நிரப்பவும்'
          : 'Fill all fields'
      );
      return;
    }

    try {
      const res = await api.post(
        '/api/auth/forgot-password/verify-reset',
        {
          mobile_number: forgotMobile.trim(),
          otp: enteredOtp.trim(),
          new_password: newPassword
        }
      );

      alert(res.data.message);

      setForgotModal(false);
      setOtpStep(1);
      setForgotMobile('');
      setEnteredOtp('');
      setNewPassword('');
      setDemoOtp('');
    } catch (err) {
      setForgotError(
        err.response?.data?.detail || 'Failed to reset password'
      );
    }
  };

  // Fill demo credentials
  const fillDemo = (u, p) => {
    setUsernameOrMobile(u);
    setPassword(p);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-sky-50 to-teal-50 flex items-center justify-center p-4">

      {/* Language Switch */}
      <div className="absolute top-4 right-4">
        <button
          onClick={toggleLanguage}
          className="px-4 py-2 text-xs font-bold rounded-xl border border-blue-200 bg-white/90 text-blue-700 hover:bg-white shadow-xs transition-all"
        >
          {lang === 'ta' ? 'English' : 'தமிழ்'}
        </button>
      </div>

      <div className="w-full max-w-md">

        {/* Brand Card */}
        <div className="text-center mb-6">

          <div className="inline-flex w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-700 via-blue-600 to-teal-500 items-center justify-center text-white shadow-lg font-black text-2xl mb-3">
            ₹
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {lang === 'ta'
              ? 'குடும்ப நிதிக் குழு'
              : 'Family Financial Circle'}
          </h1>

          <p className="text-sm font-medium text-teal-800 mt-1">
            {lang === 'ta'
              ? 'ஒன்றிணைவோம், சேமிப்போம், உயர்வோம்'
              : "Let's Unite, Save, and Prosper"}
          </p>

        </div>

        {/* Login Form */}
        <div className="bg-white rounded-3xl shadow-xl border border-slate-200/80 p-6 sm:p-8 backdrop-blur-xl">

          <div className="mb-6">
            <h2 className="text-xl font-bold text-slate-800">
              {t('auth.loginTitle')}
            </h2>

            <p className="text-xs text-slate-500 mt-0.5">
              {t('auth.loginSubtitle')}
            </p>
          </div>

          {/* Login Error */}
          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">

            {/* Username or Mobile */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                {t('auth.usernameOrMobile')}
              </label>

              <div className="relative">
                <input
                  type="text"
                  value={usernameOrMobile}
                  onChange={(e) =>
                    setUsernameOrMobile(e.target.value)
                  }
                  placeholder={
                    lang === 'ta'
                      ? 'எ.கா: kavitha அல்லது 9876543210'
                      : 'e.g. kavitha or 9876543210'
                  }
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none text-sm transition-all"
                  required
                />

                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">

                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  {t('auth.password')}
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setForgotModal(true);
                    setOtpStep(1);
                    setForgotError('');
                    setForgotMessage('');
                  }}
                  className="text-xs text-blue-600 hover:text-blue-800 font-semibold"
                >
                  {t('auth.forgotPassword')}
                </button>

              </div>

              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-11 py-3 rounded-xl border border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none text-sm transition-all"
                  required
                />

                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Login Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm tracking-wide shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <span>
                  {lang === 'ta'
                    ? 'சரிபார்க்கிறது...'
                    : 'Logging in...'}
                </span>
              ) : (
                <>
                  <span>{t('auth.loginBtn')}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

          </form>

          {/* Demo Credentials */}
          <div className="mt-6 pt-5 border-t border-slate-100">

            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 text-center mb-2.5">
              {lang === 'ta'
                ? 'விரைவு சோதனை கணக்குகள்'
                : 'Quick Demo Logins'}
            </p>

            <div className="grid grid-cols-2 gap-2">

              <button
                type="button"
                onClick={() =>
                  fillDemo('mutheeshwari', 'Admin@123')
                }
                className="p-2 text-xs font-semibold rounded-lg bg-blue-50 text-blue-800 hover:bg-blue-100 border border-blue-200 text-center transition-colors"
              >
                {lang === 'ta'
                  ? 'முத்தீஸ்வரி (நிர்வாகி & உறுப்பினர்)'
                  : 'Mutheeshwari (Admin & Member)'}
              </button>

              <button
                type="button"
                onClick={() =>
                  fillDemo('Kaviya', 'User@123')
                }
                className="p-2 text-xs font-semibold rounded-lg bg-teal-50 text-teal-800 hover:bg-teal-100 border border-teal-200 text-center transition-colors"
              >
                {lang === 'ta'
                  ? 'உறுப்பினர் (காவியா)'
                  : 'Member (Kaviya)'}
              </button>

            </div>
          </div>

          {/* Register Prompt */}
          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={onGoToRegister}
              className="text-xs font-semibold text-slate-600 hover:text-blue-700 hover:underline"
            >
              {t('auth.dontHaveAccount')}
            </button>
          </div>

        </div>
      </div>

      {/* Forgot Password OTP Modal */}
      {forgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">

          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full shadow-2xl border border-slate-200">

            <div className="flex items-center gap-2 mb-4 text-blue-700 font-bold">
              <KeyRound className="w-5 h-5" />
              <span>{t('auth.otpTitle')}</span>
            </div>

            {/* OTP Error */}
            {forgotError && (
              <div className="mb-3 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
                {forgotError}
              </div>
            )}

            {/* OTP Success Message */}
            {forgotMessage && (
              <div className="mb-3 p-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg flex items-start gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <span>{forgotMessage}</span>
              </div>
            )}

            {/* Request OTP */}
            {otpStep === 1 ? (

              <form
                onSubmit={handleSendOtp}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {t('auth.mobileNumber')}
                  </label>

                  <input
                    type="tel"
                    value={forgotMobile}
                    onChange={(e) =>
                      setForgotMobile(e.target.value)
                    }
                    placeholder="9876543210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-blue-600 outline-none"
                    required
                  />
                </div>

                <div className="flex gap-2 pt-2">

                  <button
                    type="button"
                    onClick={() => setForgotModal(false)}
                    className="flex-1 py-2.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200"
                  >
                    {lang === 'ta' ? 'ரத்து' : 'Cancel'}
                  </button>

                  <button
                    type="submit"
                    className="flex-1 py-2.5 text-xs font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700"
                  >
                    {t('auth.sendOtp')}
                  </button>

                </div>
              </form>

            ) : (

              /* Verify OTP and Reset Password */
              <form
                onSubmit={handleResetPassword}
                className="space-y-3"
              >

                {demoOtp && (
                  <div className="p-2.5 bg-amber-50 border border-amber-300 rounded-xl text-center">
                    <p className="text-[11px] text-amber-800 font-medium">
                      {lang === 'ta'
                        ? 'சோதனை OTP எண்'
                        : 'Demo OTP Code'}:
                    </p>

                    <p className="text-xl font-mono font-black text-amber-900 tracking-widest">
                      {demoOtp}
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {t('auth.enterOtp')}
                  </label>

                  <input
                    type="text"
                    value={enteredOtp}
                    onChange={(e) =>
                      setEnteredOtp(e.target.value)
                    }
                    placeholder="123456"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tracking-widest text-center"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {t('auth.newPassword')}
                  </label>

                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) =>
                      setNewPassword(e.target.value)
                    }
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    required
                  />
                </div>

                <div className="flex gap-2 pt-2">

                  <button
                    type="button"
                    onClick={() => setOtpStep(1)}
                    className="flex-1 py-2.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-xl"
                  >
                    {lang === 'ta' ? 'பின்செல்க' : 'Back'}
                  </button>

                  <button
                    type="submit"
                    className="flex-1 py-2.5 text-xs font-bold text-white bg-teal-600 rounded-xl hover:bg-teal-700"
                  >
                    {t('auth.resetPasswordBtn')}
                  </button>

                </div>

              </form>
            )}

          </div>
        </div>
      )}

    </div>
  );
}
