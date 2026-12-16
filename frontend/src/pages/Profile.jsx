import React, { useState, useEffect } from 'react';
import { User, Phone, MapPin, KeyRound, CheckCircle2, Shield, AlertCircle } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function Profile() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();

  const [formData, setFormData] = useState({
    full_name: '',
    relation_name: '',
    address: '',
    old_password: '',
    new_password: '',
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        full_name: user.full_name || '',
      }));
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccess('');
    setError('');
    setLoading(true);

    try {
      const payload = {
        full_name: formData.full_name,
        relation_name: formData.relation_name,
        address: formData.address,
      };
      if (formData.old_password && formData.new_password) {
        payload.old_password = formData.old_password;
        payload.new_password = formData.new_password;
      }

      const res = await api.put('/api/user/profile', payload);
      setSuccess(res.data.message);
      setFormData((prev) => ({ ...prev, old_password: '', new_password: '' }));
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Title */}
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
          <User className="w-6 h-6 text-blue-600" />
          <span>{t('nav.myProfile')}</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {lang === 'ta' ? 'உங்கள் தனிப்பட்ட மற்றும் தொடர்பு விவரங்களை நிர்வகிக்கவும்.' : 'Manage your personal and contact details.'}
        </p>
      </div>

      <div className="kite-card p-6 sm:p-8">
        {/* User Card summary */}
        <div className="flex items-center gap-4 pb-6 border-b border-slate-200">
          <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-blue-700 to-teal-600 flex items-center justify-center text-white font-black text-2xl shadow-sm">
            {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">{user?.full_name || user?.username}</h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-slate-500 font-mono">@{user?.username}</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                {user?.role === 'admin' ? (lang === 'ta' ? 'நிர்வாகி' : 'Admin') : (lang === 'ta' ? 'உறுப்பினர்' : 'Member')}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1 flex items-center gap-1">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              <span>{user?.mobile_number}</span>
            </p>
          </div>
        </div>

        {success && (
          <div className="mt-4 p-3 bg-teal-50 border border-teal-200 text-teal-800 rounded-xl text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
              {t('auth.fullName')}
            </label>
            <input
              type="text"
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:border-blue-600 outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
              {t('auth.relationName')}
            </label>
            <input
              type="text"
              value={formData.relation_name}
              onChange={(e) => setFormData({ ...formData, relation_name: e.target.value })}
              placeholder={lang === 'ta' ? 'த/பெ அல்லது க/பெ பெயர்' : 'Father / Spouse Name'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:border-blue-600 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
              {t('auth.address')}
            </label>
            <input
              type="text"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder={lang === 'ta' ? 'முகவரி' : 'Address'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:border-blue-600 outline-none"
            />
          </div>

          {/* Change Password Block */}
          <div className="pt-4 border-t border-slate-200">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3 flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-blue-600" />
              <span>{lang === 'ta' ? 'கடவுச்சொல்லை மாற்ற (விருப்பப்பட்டால்)' : 'Change Password (Optional)'}</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {lang === 'ta' ? 'தற்போதைய கடவுச்சொல்' : 'Current Password'}
                </label>
                <input
                  type="password"
                  value={formData.old_password}
                  onChange={(e) => setFormData({ ...formData, old_password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {lang === 'ta' ? 'புதிய கடவுச்சொல்' : 'New Password'}
                </label>
                <input
                  type="password"
                  value={formData.new_password}
                  onChange={(e) => setFormData({ ...formData, new_password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="pt-4">
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs"
            >
              {loading ? (lang === 'ta' ? 'சேமிக்கப்படுகிறது...' : 'Saving...') : (lang === 'ta' ? 'விவரங்களை சேமிக்கவும்' : 'Save Profile')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
