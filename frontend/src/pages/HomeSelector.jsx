import React from 'react';
import {
  useAuth
} from '../context/AuthContext';
import {
  useLanguage
} from '../context/LanguageContext';

export default function HomeSelector({ setTab }) {
  const { user } = useAuth();
  const { t, lang } = useLanguage();

  const today = new Date().toLocaleDateString('ta-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center px-4">

      {/* Welcome Header */}
      <div className="text-center mb-10">

        <div className="w-20 h-20 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
          <span className="text-3xl text-white">💰</span>
        </div>

        <h1 className="text-3xl font-bold text-slate-800 mb-1">
          {t('dashboard.welcome')},{' '}
          <span className="text-blue-600">
            {user?.full_name || user?.username}
          </span>!
        </h1>

        <p className="text-slate-500 text-sm">
          {t('dashboard.today')}: {today}
        </p>

        {user?.member_id && (
          <p className="mt-1 text-xs text-slate-400">
            {t('savings.memberId')}:{' '}
            <span className="font-semibold text-slate-600">
              #{user.member_id}
            </span>
          </p>
        )}

      </div>

      {/* Section Selector */}
      <p className="text-lg font-semibold text-slate-600 mb-6 text-center">
        {t('selector.chooseSection')}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-2xl">

        {/* Savings Card */}
        <button
          onClick={() => setTab('savings')}
          className="group bg-white rounded-2xl shadow-md hover:shadow-xl border-2 border-transparent hover:border-emerald-400 transition-all duration-200 p-8 flex flex-col items-center text-center cursor-pointer"
        >
          <div className="w-20 h-20 bg-emerald-100 group-hover:bg-emerald-200 rounded-full flex items-center justify-center mb-4 transition-colors">
            <span className="text-4xl">🏦</span>
          </div>

          <h2 className="text-2xl font-bold text-emerald-700 mb-2">
            {t('selector.savings')}
          </h2>

          <p className="text-slate-500 text-sm">
            {t('selector.savingsDesc')}
          </p>

          <div className="mt-4 bg-emerald-600 text-white px-6 py-2 rounded-full text-sm font-semibold group-hover:bg-emerald-700 transition-colors">
            {t('nav.savings')} →
          </div>
        </button>

        {/* Loans Card */}
        <button
          onClick={() => setTab('loans')}
          className="group bg-white rounded-2xl shadow-md hover:shadow-xl border-2 border-transparent hover:border-blue-400 transition-all duration-200 p-8 flex flex-col items-center text-center cursor-pointer"
        >
          <div className="w-20 h-20 bg-blue-100 group-hover:bg-blue-200 rounded-full flex items-center justify-center mb-4 transition-colors">
            <span className="text-4xl">📋</span>
          </div>

          <h2 className="text-2xl font-bold text-blue-700 mb-2">
            {t('selector.loans')}
          </h2>

          <p className="text-slate-500 text-sm">
            {t('selector.loansDesc')}
          </p>

          <div className="mt-4 bg-blue-600 text-white px-6 py-2 rounded-full text-sm font-semibold group-hover:bg-blue-700 transition-colors">
            {t('nav.loans')} →
          </div>
        </button>

        {/* My Storage Space Card */}
        <button
          onClick={() => setTab('storage')}
          className="group bg-white rounded-2xl shadow-md hover:shadow-xl border-2 border-transparent hover:border-purple-400 transition-all duration-200 p-8 flex flex-col items-center text-center cursor-pointer sm:col-span-2"
        >
          <div className="w-20 h-20 bg-purple-100 group-hover:bg-purple-200 rounded-full flex items-center justify-center mb-4 transition-colors">
            <span className="text-4xl">🔐</span>
          </div>

          <h2 className="text-2xl font-bold text-purple-700 mb-2">
            {lang === 'ta'
              ? 'எனது சேமிப்பு இடம்'
              : 'My Storage Space'}
          </h2>

          <p className="text-slate-500 text-sm">
            {lang === 'ta'
              ? 'ஆதார் அட்டை, பான் அட்டை, வங்கி புத்தகம் மற்றும் தனிப்பட்ட ஆவணங்களைச் சேமிக்கவும்.'
              : 'Securely store your Aadhaar, PAN card, bank passbook and personal documents.'}
          </p>

          <div className="mt-4 bg-purple-600 text-white px-6 py-2 rounded-full text-sm font-semibold group-hover:bg-purple-700 transition-colors">
            {lang === 'ta' ? 'திறக்கவும்' : 'Open Storage'} →
          </div>
        </button>

      </div>
    </div>
  );
}
