
import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import api from '../services/api';

function InfoCard({ label, value, icon, color = 'blue', large = false }) {
  const colors = {
    blue: 'bg-blue-50 border-blue-200 text-blue-700',
    green: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    orange: 'bg-orange-50 border-orange-200 text-orange-700',
    purple: 'bg-purple-50 border-purple-200 text-purple-700',
    red: 'bg-red-50 border-red-200 text-red-700',
  };

  return (
    <div className={`rounded-xl border-2 p-5 ${colors[color]}`}>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-2xl">{icon}</span>
        <span className="text-sm font-medium opacity-80">{label}</span>
      </div>

      <p className={`font-bold ${large ? 'text-3xl' : 'text-2xl'}`}>
        {value}
      </p>
    </div>
  );
}

export default function SavingsDashboard({ setTab }) {
  const { token, user } = useAuth();
  const { t, lang } = useLanguage();

  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const isAdmin = user?.role === 'admin';

  const headers = {
    Authorization: `Bearer ${token}`,
  };

  // --------------------------------
  // LOAD SAVINGS DATA
  // --------------------------------

  const loadSavingsData = async () => {
    try {
      setLoading(true);
      setError('');

      const [summaryResponse, historyResponse] = await Promise.all([
        api.get('/api/savings/my-summary', { headers }),
        api.get('/api/savings/my-history', { headers }),
      ]);

      setSummary(summaryResponse.data);
      setHistory(historyResponse.data.payments || []);

    } catch (err) {
      console.error('Savings loading error:', err);
      setError(
        lang === 'ta'
          ? 'சேமிப்பு விவரங்களை ஏற்ற முடியவில்லை'
          : 'Failed to load savings data'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      loadSavingsData();
    }
  }, [token]);

  // --------------------------------
  // DELETE PAYMENT - ADMIN ONLY
  // --------------------------------

  const handleDelete = async (paymentId) => {
    if (!isAdmin) return;

    const confirmed = window.confirm(
      'இந்த பதிவை நீக்கவா? / Delete this payment?'
    );

    if (!confirmed) return;

    setDeleting(paymentId);

    try {
      await api.delete(`/api/payments/${paymentId}`, { headers });

      alert(
        lang === 'ta'
          ? 'கட்டண பதிவு நீக்கப்பட்டது'
          : 'Payment deleted successfully'
      );

      // Reload both history and summary
      await loadSavingsData();

    } catch (err) {
      console.error('Delete payment error:', err);

      alert(
        lang === 'ta'
          ? 'நீக்குவதில் பிழை ஏற்பட்டது'
          : 'Failed to delete payment'
      );
    } finally {
      setDeleting(null);
    }
  };

  // --------------------------------
  // FORMAT FUNCTIONS
  // --------------------------------

  const fmt = (amount) =>
    `₹${Number(amount || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const fmtDate = (date) => {
    if (!date) return '—';

    const parsedDate = new Date(date);

    if (isNaN(parsedDate.getTime())) return date;

    return parsedDate.toLocaleDateString(
      lang === 'ta' ? 'ta-IN' : 'en-IN'
    );
  };

  // --------------------------------
  // LOADING
  // --------------------------------

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // --------------------------------
  // ERROR
  // --------------------------------

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-red-600 text-center">
        {error}

        <button
          onClick={loadSavingsData}
          className="block mx-auto mt-3 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm"
        >
          {lang === 'ta' ? 'மீண்டும் முயற்சிக்கவும்' : 'Try Again'}
        </button>
      </div>
    );
  }

  // =================================
  // MAIN DASHBOARD
  // =================================

  return (
    <div className="space-y-6">

      {/* HEADER */}

      <div className="flex items-center justify-between flex-wrap gap-3">

        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            🏦 {t('savings.title')}
          </h1>

          <p className="text-slate-500 text-sm">
            {t('savings.memberId')}: #{summary?.member_id}
          </p>
        </div>

        <button
          onClick={() => setTab('home')}
          className="text-sm bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-lg font-medium transition-colors"
        >
          ← {t('nav.home')}
        </button>

      </div>

      {/* SAVINGS SUMMARY CARDS */}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

        <InfoCard
          label={t('savings.monthlyContribution')}
          value={fmt(summary?.monthly_contribution)}
          icon="📅"
          color="blue"
          large
        />

        <InfoCard
          label={t('savings.totalSaved')}
          value={fmt(summary?.total_saved)}
          icon="💰"
          color="green"
          large
        />

        <InfoCard
          label={t('savings.lastPaymentDate')}
          value={fmtDate(summary?.last_payment_date)}
          icon="📆"
          color="purple"
        />

        <InfoCard
          label={t('savings.lastReceiptNo')}
          value={summary?.last_receipt_no || '—'}
          icon="🧾"
          color="blue"
        />

        <InfoCard
          label={t('savings.nextDueDate')}
          value={fmtDate(summary?.next_due_date)}
          icon="🔔"
          color="red"
        />

      </div>

      {/* PAYMENT HISTORY */}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200">

        <div
          className="flex items-center justify-between p-5 cursor-pointer"
          onClick={() => setShowHistory(!showHistory)}
        >

          <h2 className="text-lg font-bold text-slate-800">
            📋 {t('savings.paymentHistory')}
          </h2>

          <span className="text-slate-400 text-xl">
            {showHistory ? '▲' : '▼'}
          </span>

        </div>

        {showHistory && (

          <div className="overflow-x-auto border-t border-slate-100">

            {history.length === 0 ? (

              <p className="text-center text-slate-400 py-8">
                {t('savings.noPayments')}
              </p>

            ) : (

              <table className="w-full text-sm">

                <thead className="bg-slate-50 text-slate-600">

                  <tr>

                    <th className="px-4 py-3 text-left">
                      {t('history.date')}
                    </th>

                    <th className="px-4 py-3 text-left">
                      {t('history.month')}
                    </th>

                    <th className="px-4 py-3 text-right">
                      {t('savings.monthlyContribution')}
                    </th>

                    <th className="px-4 py-3 text-left">
                      {t('history.receiptNo')}
                    </th>

                    <th className="px-4 py-3 text-center">
                      {t('history.status')}
                    </th>

                    {isAdmin && (
                      <th className="px-4 py-3 text-center">
                        {t('savings.delete')}
                      </th>
                    )}

                  </tr>

                </thead>

                <tbody className="divide-y divide-slate-100">

                  {history.map((p) => (

                    <tr
                      key={p.id}
                      className="hover:bg-slate-50"
                    >

                      <td className="px-4 py-3">
                        {fmtDate(p.payment_date)}
                      </td>

                      <td className="px-4 py-3">
                        {p.for_month_year}
                      </td>

                      <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                        {fmt(p.amount)}
                      </td>

                      <td className="px-4 py-3 font-mono text-xs">
                        {p.receipt_no}
                      </td>

                      <td className="px-4 py-3 text-center">

                        <span
                          className={`px-2 py-1 rounded-full text-xs font-semibold ${
                            p.status === 'verified'
                              ? 'bg-green-100 text-green-700'
                              : p.status === 'pending'
                              ? 'bg-yellow-100 text-yellow-700'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >

                          {p.status === 'verified'
                            ? t('history.verified')
                            : p.status === 'pending'
                            ? t('history.pending')
                            : t('history.rejected')}

                        </span>

                      </td>

                      {/* ADMIN DELETE OPTION */}

                      {isAdmin && (

                        <td className="px-4 py-3 text-center">

                          <button
                            onClick={() => handleDelete(p.id)}
                            disabled={deleting === p.id}
                            className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded-lg text-xs font-semibold disabled:opacity-50 transition-colors"
                          >

                            {deleting === p.id
                              ? '...'
                              : '🗑 ' + t('savings.delete')}

                          </button>

                        </td>

                      )}

                    </tr>

                  ))}

                </tbody>

              </table>

            )}

          </div>

        )}

      </div>

    </div>
  );
}
