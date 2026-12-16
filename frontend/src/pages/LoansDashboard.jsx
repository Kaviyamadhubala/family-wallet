
import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import api from '../services/api';

function InfoCard({ label, value, icon, color = 'blue' }) {
  const colors = {
    blue: 'bg-blue-50 border-blue-200 text-blue-700',
    green: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    orange: 'bg-orange-50 border-orange-200 text-orange-700',
    purple: 'bg-purple-50 border-purple-200 text-purple-700',
    red: 'bg-red-50 border-red-200 text-red-700',
    slate: 'bg-slate-50 border-slate-200 text-slate-700',
  };

  return (
    <div className={`rounded-xl border-2 p-5 ${colors[color]}`}>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-2xl">{icon}</span>
        <span className="text-sm font-medium opacity-80">{label}</span>
      </div>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}

function LoanCard({ loan, t, memberId, isAdmin, onDeletePayment }) {
  const [showPayments, setShowPayments] = useState(false);

  const fmt = (n) =>
    `₹${Number(n || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;

  // Avoid timezone changes when formatting YYYY-MM-DD dates.
  const fmtDate = (date) => {
    if (!date) return '—';

    const value = String(date).split('T')[0];
    const parts = value.split('-');

    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }

    return value;
  };

  const principal = Number(loan.outstanding_principal || 0);
  const interest = Number(loan.outstanding_interest || 0);

  const totalPayable = Number(
    loan.total_payable ??
    loan.total_outstanding ??
    (principal + interest)
  );

  const statusColors = {
    active: 'bg-green-100 text-green-700',
    closed: 'bg-slate-100 text-slate-500',
    pending: 'bg-yellow-100 text-yellow-700',
  };

  const payments = Array.isArray(loan.payments)
    ? loan.payments
    : [];

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 mb-4">

      {/* LOAN HEADER */}

      <div className="p-5 border-b border-slate-100">
        <div className="flex items-start justify-between flex-wrap gap-2">

          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="font-bold text-slate-800 text-lg">
                📋 {t('loans.memberId')}: #{memberId}
              </span>

              <span
                className={`px-2 py-1 rounded-full text-xs font-semibold ${
                  statusColors[loan.status] ||
                  'bg-slate-100 text-slate-500'
                }`}
              >
                {loan.status === 'active'
                  ? t('loans.active')
                  : loan.status === 'closed'
                  ? t('loans.closed')
                  : t('loans.pending')}
              </span>
            </div>

            <p className="text-slate-500 text-sm">
              {t('loans.reason')}:{' '}
              <span className="font-medium text-slate-700">
                {loan.reason || '—'}
              </span>
            </p>
          </div>

          <div className="text-right">
            <p className="text-xs text-slate-400">
              {t('loans.disbursementDate')}
            </p>
            <p className="font-semibold text-slate-700">
              {fmtDate(loan.disbursement_date)}
            </p>
          </div>

        </div>
      </div>

      {/* LOAN DETAILS */}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 p-5">

        <InfoCard
          label="Original Principal / Loan"
          value={fmt(loan.loan_amount)}
          icon="💰"
          color="blue"
        />

        <InfoCard
          label="Monthly Interest Rate"
          value={`${loan.interest_rate_percent || 0}%`}
          icon="📊"
          color="purple"
        />

        <InfoCard
          label="Outstanding Principal"
          value={fmt(principal)}
          icon="🏦"
          color="orange"
        />

        <InfoCard
          label="Outstanding Interest"
          value={fmt(interest)}
          icon="📈"
          color="red"
        />

        <InfoCard
          label="Total Amount Already Paid"
          value={fmt(loan.total_paid)}
          icon="✅"
          color="green"
        />

        <InfoCard
          label="Last Payment Date"
          value={fmtDate(loan.last_payment_date)}
          icon="📅"
          color="slate"
        />

        <InfoCard
          label="Last Receipt Number"
          value={loan.last_receipt_no || '—'}
          icon="🧾"
          color="slate"
        />

      </div>

      {/* TOTAL PAYABLE AND NEXT DUE DATE */}

      <div className="mx-5 mb-5 rounded-xl border-2 border-rose-200 bg-rose-50 p-5">

        <div className="flex items-center justify-between flex-wrap gap-4">

          <div>
            <p className="text-sm font-bold tracking-wide text-rose-700">
              TOTAL OUTSTANDING BALANCE
            </p>

            <p className="text-3xl font-extrabold text-rose-800 mt-2">
              {fmt(totalPayable)}
            </p>

            <p className="text-xs text-rose-700 mt-1">
              Outstanding Principal + Outstanding Interest
            </p>
          </div>

          <div className="text-right">
            <p className="text-sm font-semibold text-slate-500">
              📅 Next Due Date
            </p>

            <p className="text-xl font-extrabold text-slate-800 mt-1">
              {loan.next_due_date
                ? fmtDate(loan.next_due_date)
                : 'No Due Date'}
            </p>

            {loan.status === 'active' && totalPayable > 0 && (
              <p className="text-xs text-slate-500 mt-1">
                Please pay on or before this date.
              </p>
            )}
          </div>

        </div>
      </div>

      {/* PAYMENT INFORMATION */}

      <div className="mx-5 mb-5 rounded-lg bg-slate-50 border border-slate-200 p-4">
        <p className="text-sm text-slate-600">
          <strong>Transparent Accounting:</strong>{' '}
          Your principal and interest are tracked separately.
          Principal repayments reduce the principal balance.
          Interest payments reduce outstanding interest only.
          Every verified payment is reflected in your account.
        </p>
      </div>

      {/* PAYMENT HISTORY */}

      {payments.length > 0 && (
        <div className="border-t border-slate-100">

          <button
            onClick={() => setShowPayments(!showPayments)}
            className="w-full text-left px-5 py-3 text-sm font-semibold text-blue-600 hover:bg-blue-50 transition-colors"
          >
            {showPayments ? '▲' : '▼'}{' '}
            {t('loans.paymentHistory')} ({payments.length})
          </button>

          {showPayments && (
            <div className="overflow-x-auto border-t border-slate-100">

              <table className="w-full text-sm min-w-[850px]">

                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2 text-left">
                      {t('history.date')}
                    </th>

                    <th className="px-4 py-2 text-right">
                      Paid Amount
                    </th>

                    <th className="px-4 py-2 text-right">
                      Principal Paid
                    </th>

                    <th className="px-4 py-2 text-right">
                      Interest Calculated
                    </th>

                    <th className="px-4 py-2 text-right">
                      Interest Paid
                    </th>

                    <th className="px-4 py-2 text-left">
                      {t('history.receiptNo')}
                    </th>

                    {isAdmin && (
                      <th className="px-4 py-2 text-center">
                        {t('loans.delete')}
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">

                  {payments.map((payment) => {
                    const isInterestOnly =
                      Number(payment.amount || 0) === 0 &&
                      Number(payment.interest_paid || 0) > 0;

                    return (
                      <tr
                        key={payment.id}
                        className="hover:bg-slate-50"
                      >

                        <td className="px-4 py-2">
                          {fmtDate(payment.payment_date)}
                        </td>

                        <td className="px-4 py-2 text-right font-semibold">
                          {fmt(
                            Number(payment.amount || 0) +
                            Number(payment.interest_paid || 0)
                          )}

                          {isInterestOnly && (
                            <span className="block text-xs text-orange-600">
                              Interest-only payment
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-2 text-right text-blue-600">
                          {fmt(
                            payment.principal_portion ??
                            payment.amount
                          )}
                        </td>

                        <td className="px-4 py-2 text-right text-orange-500">
                          {fmt(payment.interest_portion)}
                        </td>

                        <td className="px-4 py-2 text-right text-green-700">
                          {fmt(payment.interest_paid)}
                        </td>

                        <td className="px-4 py-2 font-mono text-xs">
                          {payment.receipt_no || '—'}
                        </td>

                        {isAdmin && (
                          <td className="px-4 py-2 text-center">
                            <button
                              onClick={() =>
                                onDeletePayment(payment.id)
                              }
                              className="bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded text-xs"
                            >
                              🗑
                            </button>
                          </td>
                        )}

                      </tr>
                    );
                  })}

                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

    </div>
  );
}

export default function LoansDashboard({ setTab }) {
  const { token, user } = useAuth();
  const { t } = useLanguage();

  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'admin';

  const fetchLoans = useCallback(async () => {
    try {
      setError('');

      const headers = {
        Authorization: `Bearer ${token}`
      };

      const res = await api.get(
        '/api/loans/my-loans',
        { headers }
      );

      setLoans(Array.isArray(res.data) ? res.data : []);

    } catch (error) {
      console.error('Failed to load loans:', error);

      setError(
        error.response?.data?.detail ||
        'Failed to load loan data'
      );

    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchLoans();
  }, [fetchLoans]);

  const handleDeletePayment = async (paymentId) => {
    if (!window.confirm(
      'இந்த தவணை பதிவை நீக்கவா? / Delete this loan payment?'
    )) {
      return;
    }

    try {
      await api.delete(
        `/api/loans/admin/payments/${paymentId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      await fetchLoans();

    } catch (error) {
      console.error('Delete payment error:', error);

      alert(
        error.response?.data?.detail ||
        'Delete failed / நீக்குவதில் பிழை ஏற்பட்டது'
      );
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-red-600 text-center">
        {error}
        <button
          onClick={fetchLoans}
          className="block mx-auto mt-3 text-sm font-semibold underline"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* HEADER */}

      <div className="flex items-center justify-between flex-wrap gap-3">

        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            📋 {t('loans.title')}
          </h1>

          <p className="text-slate-500 text-sm">
            {t('loans.memberId')}: #{user?.member_id}
          </p>
        </div>

        <div className="flex gap-2">

          <button
            onClick={fetchLoans}
            className="text-sm bg-blue-50 hover:bg-blue-100 text-blue-700 px-4 py-2 rounded-lg font-medium"
          >
            ↻ Refresh
          </button>

          <button
            onClick={() => setTab('home')}
            className="text-sm bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-lg font-medium transition-colors"
          >
            ← {t('nav.home')}
          </button>

        </div>
      </div>

      {/* LOANS LIST */}

      {loans.length === 0 ? (

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-12 text-center">
          <span className="text-5xl mb-4 block">📄</span>

          <p className="text-slate-400 text-lg">
            {t('loans.noLoans')}
          </p>
        </div>

      ) : (

        loans.map((loan) => (
          <LoanCard
            key={loan.id}
            loan={loan}
            t={t}
            memberId={user?.member_id}
            isAdmin={isAdmin}
            onDeletePayment={handleDeletePayment}
          />
        ))

      )}

    </div>
  );
}
