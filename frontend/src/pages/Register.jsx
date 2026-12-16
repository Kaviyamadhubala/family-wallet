import React, { useState } from 'react';
import { Eye, EyeOff, Lock, User, Phone, MapPin, UserCheck, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import api from '../services/api';

export default function Register({ onGoToLogin }) {
  const { lang, toggleLanguage, t } = useLanguage();

  const [formData, setFormData] = useState({
    username: '',
    mobile_number: '',
    password: '',
    full_name: '',
    relation_name: '',
    address: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    // Validations
    if (!formData.username || !formData.mobile_number || !formData.password || !formData.full_name) {
      setErrorMsg(lang === 'ta' ? 'அனைத்து தேவையான விவரங்களையும் நிரப்பவும்' : 'Please fill all required fields');
      return;
    }

    if (formData.mobile_number.length < 10) {
      setErrorMsg(lang === 'ta' ? 'சரியான 10 இலக்க கைபேசி எண்ணை உள்ளிடவும்' : 'Enter valid 10-digit mobile number');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/api/auth/register', formData);
      setSuccessMsg(res.data.message);
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-sky-50 to-teal-50 flex items-center justify-center p-4">
      {/* Top right language switch */}
      <div className="absolute top-4 right-4">
        <button
          onClick={toggleLanguage}
          className="px-4 py-2 text-xs font-bold rounded-xl border border-blue-200 bg-white/90 text-blue-700 hover:bg-white shadow-xs transition-all"
        >
          {lang === 'ta' ? 'English' : 'தமிழ்'}
        </button>
      </div>

      <div className="w-full max-w-lg my-8">
        <div className="text-center mb-6">
          <div className="inline-flex w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-700 via-blue-600 to-teal-500 items-center justify-center text-white shadow-md font-black text-xl mb-2">
            ₹
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            {t('appName')}
          </h1>
          <p className="text-xs font-medium text-teal-800">
            {t('orgSubtitle')}
          </p>
        </div>

        <div className="bg-white rounded-3xl shadow-xl border border-slate-200/80 p-6 sm:p-8 backdrop-blur-xl">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-800">{t('auth.registerTitle')}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{t('auth.registerSubtitle')}</p>
            </div>
            <button
              onClick={onGoToLogin}
              className="flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-800"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t('auth.backToLogin')}</span>
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-16 h-16 bg-teal-100 text-teal-700 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-800">
                {lang === 'ta' ? 'விண்ணப்பம் பெறப்பட்டது!' : 'Application Submitted!'}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed max-w-sm mx-auto">
                {successMsg}
              </p>
              <div className="pt-2">
                <button
                  onClick={onGoToLogin}
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md"
                >
                  {t('auth.backToLogin')}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs flex items-start gap-2">
                <UserCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{t('auth.pendingNotice')}</span>
              </div>

              {/* Full Name */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  {t('auth.fullName')} *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    name="full_name"
                    value={formData.full_name}
                    onChange={handleChange}
                    placeholder={lang === 'ta' ? 'எ.கா: கவிதா குமார்' : 'e.g. Kavitha Kumar'}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-blue-600 outline-none"
                    required
                  />
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                </div>
              </div>

              {/* Username & Mobile */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    {t('auth.username')} *
                  </label>
                  <input
                    type="text"
                    name="username"
                    value={formData.username}
                    onChange={handleChange}
                    placeholder="kavitha"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-blue-600 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    {t('auth.mobileNumber')} *
                  </label>
                  <div className="relative">
                    <input
                      type="tel"
                      name="mobile_number"
                      value={formData.mobile_number}
                      onChange={handleChange}
                      placeholder="9876543210"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-blue-600 outline-none"
                      required
                    />
                    <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3.5" />
                  </div>
                </div>
              </div>

              {/* Father/Spouse Name */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  {t('auth.relationName')}
                </label>
                <input
                  type="text"
                  name="relation_name"
                  value={formData.relation_name}
                  onChange={handleChange}
                  placeholder={lang === 'ta' ? 'த/பெ அல்லது க/பெ பெயர்' : 'Father or Husband Name'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-blue-600 outline-none"
                />
              </div>

              {/* Address */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  {t('auth.address')}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    placeholder={lang === 'ta' ? 'வீட்டு முகவரி மற்றும் ஊர்' : 'Residential Address'}
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-blue-600 outline-none"
                  />
                  <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3.5" />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  {t('auth.password')} *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-blue-600 outline-none"
                    required
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm tracking-wide shadow-md transition-all disabled:opacity-50 mt-2"
              >
                {loading ? (
                  <span>{lang === 'ta' ? 'பதிவு செய்யப்படுகிறது...' : 'Registering...'}</span>
                ) : (
                  <span>{t('auth.registerBtn')}</span>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
