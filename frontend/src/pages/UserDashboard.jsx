
import React, { useState, useEffect } from 'react';
import {
  User,
  Calendar,
  CreditCard,
  TrendingDown,
  Percent,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ShieldAlert,
  FileText,
  MessageSquare,
  HelpCircle,
  Receipt,
  Wallet,
  PiggyBank,
  Award,
} from 'lucide-react';

import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import StatCard from '../components/StatCard';
import ReceiptModal from '../components/ReceiptModal';

export default function UserDashboard({ setTab }) {
  const { user } = useAuth();
  const { lang, t } = useLanguage();

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  // ------------------------------------------
  // FETCH DASHBOARD DATA
  // ------------------------------------------

  const fetchDashboard = async () => {
    try {
      const res = await api.get('/api/user/dashboard');
      setStats(res.data);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  // ------------------------------------------
  // FORMAT CURRENCY
  // ------------------------------------------

  const formatCurrency = (val) => {
    const amount = Number(val || 0);

    return `₹ ${amount.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />

          <p className="text-sm font-semibold text-slate-500">
            {lang === 'ta'
              ? 'கணக்கு விவரங்கள் பெறப்படுகின்றன...'
              : 'Loading financial summary...'}
          </p>
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="kite-card p-8 text-center">
        <p className="text-slate-600 font-semibold">
          {lang === 'ta'
            ? 'கணக்கு விவரங்களைப் பெற முடியவில்லை.'
            : 'Unable to load account details.'}
        </p>

        <button
          onClick={fetchDashboard}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-bold"
        >
          Retry
        </button>
      </div>
    );
  }

  // ------------------------------------------
  // FINANCIAL STATUS
  // ------------------------------------------

  const originalPrincipal = Number(
    stats.original_principal || 0
  );

  const outstandingPrincipal = Number(
    stats.outstanding_principal || 0
  );

  const outstandingInterest = Number(
    stats.outstanding_interest || 0
  );

  const remainingBalance = Number(
    stats.remaining_balance ??
    (outstandingPrincipal + outstandingInterest)
  );

  const totalPaidPrincipal = Number(
    stats.total_paid_principal || 0
  );

  const totalPaidInterest = Number(
    stats.total_paid_interest || 0
  );

  const totalAmountPaid = Number(
    stats.total_amount_paid ??
    (totalPaidPrincipal + totalPaidInterest)
  );

  const monthlyInstallment = Number(
    stats.monthly_installment || 0
  );

  const interestRate = Number(
    stats.interest_rate_percent || 0
  );

  // Savings amount from the dashboard API.
  // The fallbacks support older dashboard response fields.
  const totalSavings = Number(
    stats.total_savings ??
    stats.total_savings_collected ??
    stats.total_collected ??
    stats.total_amount_paid ??
    stats.total_paid_principal ??
    0
  );

  // A loan exists only when an original loan amount exists.
  const hasLoan =
    stats.has_loan === true ||
    originalPrincipal > 0;

  // Loan is fully repaid when the original loan existed
  // but no principal or interest remains outstanding.
  const loanCompleted =
    hasLoan &&
    remainingBalance <= 0.01;

  const loanActive =
    hasLoan &&
    !loanCompleted;

  const repaymentProgress =
    originalPrincipal > 0
      ? Math.min(
          100,
          Math.max(
            0,
            (totalPaidPrincipal / originalPrincipal) * 100
          )
        )
      : 0;

  // ------------------------------------------
  // PAGE
  // ------------------------------------------

  return (
    <div className="space-y-6">

      {/* --------------------------------------
          WELCOME BANNER
      -------------------------------------- */}

      <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-teal-600 rounded-3xl p-6 sm:p-8 text-white shadow-lg">

        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">

          <div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-bold mb-2">

              <CheckCircle2 className="w-4 h-4 text-teal-200" />

              {lang === 'ta'
                ? 'அங்கீகரிக்கப்பட்ட குடும்ப உறுப்பினர்'
                : 'Verified Family Member'}

            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">

              {t('dashboard.welcome')},{' '}

              {stats.member_name ||
                user?.full_name ||
                user?.username}!

            </h1>

            <p className="text-sm text-blue-100 mt-2 max-w-xl">

              {hasLoan
                ? (
                  lang === 'ta'
                    ? 'உங்கள் கடன் மற்றும் சேமிப்பு விவரங்கள்.'
                    : 'Your loan and savings account details.'
                )
                : (
                  lang === 'ta'
                    ? 'உங்கள் மொத்த சேமிப்பு விவரங்கள்.'
                    : 'Your total savings account details.'
                )}

            </p>

          </div>

          {/* CURRENT MONTH STATUS */}

          {loanActive && (

            <div className="bg-white/10 border border-white/25 rounded-2xl p-4 text-center shrink-0">

              <span className="text-xs uppercase tracking-wider text-blue-100 block">
                {lang === 'ta'
                  ? 'இந்த மாத கட்டண நிலை'
                  : 'This Month Status'}
              </span>

              <div className="mt-2">

                {stats.paid_this_month ? (

                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500 text-white text-xs font-bold">

                    <CheckCircle2 className="w-4 h-4" />

                    {t('dashboard.paidBadge')}

                  </span>

                ) : (

                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-900 text-xs font-bold">

                    <Clock className="w-4 h-4" />

                    {t('dashboard.pendingBadge')}

                  </span>

                )}

              </div>

              <span className="text-[11px] text-blue-100 mt-2 block">

                {t('dashboard.nextPaymentDate')}:{' '}

                <strong>
                  {stats.next_payment_date || 'N/A'}
                </strong>

              </span>

            </div>

          )}

          {loanCompleted && (

            <div className="bg-emerald-500/20 border border-emerald-200/40 rounded-2xl p-4 text-center shrink-0">

              <CheckCircle2 className="w-7 h-7 mx-auto mb-1" />

              <p className="text-sm font-black">
                {lang === 'ta'
                  ? 'கடன் முழுமையாக செலுத்தப்பட்டது'
                  : 'Loan Fully Repaid'}
              </p>

              <p className="text-xs text-emerald-100 mt-1">
                {lang === 'ta'
                  ? 'நிலுவைத் தொகை இல்லை'
                  : 'No outstanding balance'}
              </p>

            </div>

          )}

          {!hasLoan && (

            <div className="bg-white/10 border border-white/25 rounded-2xl p-4 text-center shrink-0">

              <PiggyBank className="w-8 h-8 mx-auto mb-1 text-emerald-200" />

              <p className="text-sm font-bold">
                {lang === 'ta'
                  ? 'சேமிப்பு கணக்கு'
                  : 'Savings Account'}
              </p>

              <p className="text-xs text-blue-100 mt-1">
                {lang === 'ta'
                  ? 'கடன் இல்லை'
                  : 'No active loan'}
              </p>

            </div>

          )}

        </div>

      </div>

      {/* ======================================
          CASE 1: NO LOAN
      ====================================== */}

      {!hasLoan && (

        <div className="space-y-5">

          <div className="flex items-center gap-2 px-1">

            <PiggyBank className="w-5 h-5 text-emerald-600" />

            <h2 className="text-base font-bold text-slate-800">
              {lang === 'ta'
                ? 'உங்கள் சேமிப்பு விவரங்கள்'
                : 'Your Savings Details'}
            </h2>

          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

            <StatCard
              title={
                lang === 'ta'
                  ? 'மொத்த சேமிப்பு'
                  : 'Total Savings Saved'
              }
              value={formatCurrency(totalSavings)}
              subtitle={
                lang === 'ta'
                  ? 'இதுவரை சேமித்த மொத்த தொகை'
                  : 'Total verified savings collected till date'
              }
              icon={PiggyBank}
              badgeText={
                lang === 'ta'
                  ? 'சேமிப்பு'
                  : 'Total Savings'
              }
              badgeType="success"
              colorClass="text-emerald-700"
            />

            <StatCard
              title={
                lang === 'ta'
                  ? 'சேமிப்பு இருப்பு'
                  : 'Available Savings Balance'
              }
              value={formatCurrency(totalSavings)}
              subtitle={
                lang === 'ta'
                  ? 'உங்கள் மொத்த சேமிப்பு இருப்பு'
                  : 'Your total accumulated savings balance'
              }
              icon={Wallet}
              badgeText={
                lang === 'ta'
                  ? 'இருப்பு'
                  : 'Balance'
              }
              badgeType="info"
              colorClass="text-blue-700"
            />

          </div>

          <div className="kite-card p-6 border border-emerald-100 bg-emerald-50/50">

            <div className="flex items-center gap-3">

              <div className="p-3 rounded-xl bg-emerald-100">
                <CheckCircle2 className="w-6 h-6 text-emerald-700" />
              </div>

              <div>

                <h3 className="font-bold text-emerald-900">
                  {lang === 'ta'
                    ? 'உங்களுக்கு தற்போது கடன் இல்லை'
                    : 'You currently have no loan'}
                </h3>

                <p className="text-xs text-emerald-700 mt-1">
                  {lang === 'ta'
                    ? 'உங்கள் சேமிப்பு விவரங்களை மட்டும் இங்கே காணலாம்.'
                    : 'Only your savings information is displayed here.'}
                </p>

              </div>

            </div>

          </div>

        </div>

      )}

      {/* ======================================
          CASE 2: ACTIVE LOAN
      ====================================== */}

      {loanActive && (

        <div className="space-y-5">

          <div className="flex items-center gap-2 px-1">

            <CreditCard className="w-5 h-5 text-teal-600" />

            <h2 className="text-base font-bold text-slate-800">
              {lang === 'ta'
                ? 'விரிவான நிதி விவரங்கள்'
                : 'Detailed Financial Breakdown'}
            </h2>

          </div>

          <p className="text-xs text-slate-500 px-1">
            {lang === 'ta'
              ? 'அசல், வட்டி, தவணைகள் மற்றும் நிலுவைத் தொகையின் துல்லியமான கணக்கீடு.'
              : 'Accurate calculation of principal, interest, installments and outstanding balance.'}
          </p>

          {/* PRINCIPAL REPAYMENT PROGRESS */}

          <div className="kite-card p-6">

            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">

              <div>

                <p className="text-xs uppercase font-bold tracking-wider text-teal-600">
                  {lang === 'ta'
                    ? 'அசல் திருப்பிச் செலுத்தும் முன்னேற்றம்'
                    : 'Principal Repayment Progress'}
                </p>

                <p className="text-sm font-bold text-slate-800 mt-2">
                  {repaymentProgress.toFixed(1)}% {lang === 'ta' ? 'செலுத்தப்பட்டது' : 'Repaid'}
                </p>

              </div>

              <div className="text-right">

                <p className="text-xs text-slate-400">
                  {lang === 'ta'
                    ? 'மொத்த நிலுவை'
                    : 'Total Outstanding Balance'}
                </p>

                <p className="text-2xl font-black text-rose-600">
                  {formatCurrency(remainingBalance)}
                </p>

              </div>

            </div>

            <div className="w-full h-4 rounded-full bg-slate-100 overflow-hidden">

              <div
                className="h-full bg-emerald-500 rounded-full transition-all"
                style={{
                  width: `${repaymentProgress}%`,
                }}
              />

            </div>

            <div className="flex justify-between mt-3 text-xs text-slate-400">

              <span>
                {lang === 'ta' ? 'செலுத்தியது' : 'Paid'}: {formatCurrency(totalPaidPrincipal)}
              </span>

              <span>
                {lang === 'ta' ? 'மொத்தம்' : 'Total'}: {formatCurrency(originalPrincipal)}
              </span>

            </div>

          </div>

          {/* LOAN FINANCIAL CARDS */}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

            <StatCard
              title={
                lang === 'ta'
                  ? 'அசல் கடன் தொகை'
                  : 'Original Principal / Loan'
              }
              value={formatCurrency(originalPrincipal)}
              subtitle={
                lang === 'ta'
                  ? 'ஆரம்பத்தில் பெற்ற கடன் தொகை'
                  : 'Initial loan amount borrowed'
              }
              icon={CreditCard}
              colorClass="text-slate-900"
            />

            <StatCard
              title={
                lang === 'ta'
                  ? 'மாத வட்டி விகிதம்'
                  : 'Monthly Interest Rate'
              }
              value={`${interestRate}%`}
              subtitle={
                lang === 'ta'
                  ? 'மாதாந்திர எளிய வட்டி கணக்கீடு'
                  : 'Monthly simple interest calculation'
              }
              icon={Percent}
              colorClass="text-teal-700"
            />

            <StatCard
              title={
                lang === 'ta'
                  ? 'மாத தவணை'
                  : 'Monthly Installment Due'
              }
              value={formatCurrency(monthlyInstallment)}
              subtitle={
                lang === 'ta'
                  ? 'ஒவ்வொரு மாதமும் செலுத்த வேண்டிய தொகை'
                  : 'Fixed installment payable each month'
              }
              icon={Calendar}
              colorClass="text-indigo-700"
            />

            <StatCard
              title={
                lang === 'ta'
                  ? 'இதுவரை செலுத்திய தொகை'
                  : 'Amount Already Paid'
              }
              value={formatCurrency(totalAmountPaid)}
              subtitle={
                `${lang === 'ta' ? 'அசல்' : 'Principal'}: ${formatCurrency(totalPaidPrincipal)} + ${lang === 'ta' ? 'வட்டி' : 'Interest'}: ${formatCurrency(totalPaidInterest)}`
              }
              icon={CheckCircle2}
              colorClass="text-emerald-700"
            />

            <StatCard
              title={
                lang === 'ta'
                  ? 'நிலுவை அசல்'
                  : 'Outstanding Principal'
              }
              value={formatCurrency(outstandingPrincipal)}
              subtitle={
                lang === 'ta'
                  ? 'செலுத்த வேண்டிய மீதமுள்ள அசல்'
                  : 'Remaining principal yet to be paid'
              }
              icon={TrendingDown}
              colorClass="text-amber-700"
            />

            <StatCard
              title={
                lang === 'ta'
                  ? 'நிலுவை வட்டி'
                  : 'Outstanding Interest'
              }
              value={formatCurrency(outstandingInterest)}
              subtitle={
                lang === 'ta'
                  ? 'கணக்கிடப்பட்ட நிலுவை வட்டி'
                  : 'Accrued interest for the current month'
              }
              icon={Percent}
              colorClass="text-orange-700"
            />

          </div>

          {/* TOTAL OUTSTANDING BALANCE */}

          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6">

            <div className="flex flex-wrap justify-between items-center gap-4">

              <div>

                <p className="text-xs font-black uppercase tracking-wider text-rose-700">
                  {lang === 'ta'
                    ? 'மொத்த நிலுவைத் தொகை'
                    : 'Total Outstanding Balance'}
                </p>

                <p className="text-3xl font-black text-rose-800 mt-2">
                  {formatCurrency(remainingBalance)}
                </p>

              </div>

              <div className="text-right">

                <p className="text-xs text-slate-500 font-semibold">
                  {lang === 'ta'
                    ? 'அடுத்த தவணை தேதி'
                    : 'Next Due Date'}
                </p>

                <p className="text-xl font-black text-slate-800 mt-1">
                  {stats.next_due_date ||
                    stats.next_payment_date ||
                    'N/A'}
                </p>

              </div>

            </div>

          </div>

        </div>

      )}

      {/* ======================================
          CASE 3: FULLY REPAID LOAN
      ====================================== */}

      {loanCompleted && (

        <div className="space-y-5">

          <div className="kite-card p-6 border border-emerald-200 bg-emerald-50">

            <div className="flex flex-col sm:flex-row items-center gap-4">

              <div className="p-4 bg-emerald-100 rounded-2xl">
                <Award className="w-10 h-10 text-emerald-700" />
              </div>

              <div className="text-center sm:text-left">

                <h2 className="text-xl font-black text-emerald-900">
                  {lang === 'ta'
                    ? 'வாழ்த்துகள்! கடன் முழுமையாக செலுத்தப்பட்டது'
                    : 'Congratulations! Loan Fully Repaid'}
                </h2>

                <p className="text-sm text-emerald-700 mt-1">
                  {lang === 'ta'
                    ? 'உங்களுடைய கடன் தொகை முழுமையாக செலுத்தப்பட்டுள்ளது. நிலுவைத் தொகை எதுவும் இல்லை.'
                    : 'Your loan has been fully repaid. You have no outstanding loan balance.'}
                </p>

              </div>

            </div>

          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

            <StatCard
              title={
                lang === 'ta'
                  ? 'ஆரம்ப கடன் தொகை'
                  : 'Original Loan Amount'
              }
              value={formatCurrency(originalPrincipal)}
              subtitle={
                lang === 'ta'
                  ? 'ஆரம்பத்தில் பெற்ற கடன்'
                  : 'Initial amount borrowed'
              }
              icon={CreditCard}
              colorClass="text-slate-900"
            />

            <StatCard
              title={
                lang === 'ta'
                  ? 'இதுவரை செலுத்திய தொகை'
                  : 'Total Amount Paid'
              }
              value={formatCurrency(totalAmountPaid)}
              subtitle={
                lang === 'ta'
                  ? 'இதுவரை செலுத்திய மொத்தம்'
                  : 'Total repayments recorded'
              }
              icon={CheckCircle2}
              colorClass="text-emerald-700"
            />

            <StatCard
              title={
                lang === 'ta'
                  ? 'நிலுவைத் தொகை'
                  : 'Outstanding Balance'
              }
              value={formatCurrency(remainingBalance)}
              subtitle={
                lang === 'ta'
                  ? 'செலுத்த வேண்டிய தொகை இல்லை'
                  : 'No remaining loan balance'
              }
              icon={ShieldAlert}
              colorClass="text-emerald-700"
            />

          </div>

          {/* SAVINGS SEPARATE FROM LOAN */}

          <div className="kite-card p-6">

            <div className="flex items-center gap-3">

              <PiggyBank className="w-7 h-7 text-emerald-600" />

              <div>

                <h3 className="font-bold text-slate-800">
                  {lang === 'ta'
                    ? 'உங்கள் சேமிப்பு'
                    : 'Your Savings'}
                </h3>

                <p className="text-xs text-slate-500">
                  {lang === 'ta'
                    ? 'கடன் திருப்பிச் செலுத்துதல் மற்றும் சேமிப்பு தனித்தனியாக கணக்கிடப்படும்.'
                    : 'Savings are displayed separately from loan repayments.'}
                </p>

              </div>

            </div>

            <p className="text-2xl font-black text-emerald-700 mt-4">
              {formatCurrency(totalSavings)}
            </p>

            <p className="text-xs text-slate-500 mt-1">
              {lang === 'ta'
                ? 'மொத்த சேமிப்பு'
                : 'Total Savings Saved'}
            </p>

          </div>

        </div>

      )}

      {/* ======================================
          RECENT PAYMENT HISTORY
      ====================================== */}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        <div className="lg:col-span-2 kite-card p-6">

          <div className="flex items-center justify-between mb-4">

            <div>

              <h3 className="text-base font-bold text-slate-800">
                {t('dashboard.recentPayments')}
              </h3>

              <p className="text-xs text-slate-500">
                {lang === 'ta'
                  ? 'சமீபத்தில் சரிபார்க்கப்பட்ட கட்டணங்கள்'
                  : 'Latest verified payments'}
              </p>

            </div>

            <button
              onClick={() => setTab('history')}
              className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
            >
              {lang === 'ta' ? 'அனைத்தும் பார்க்க' : 'View All'}

              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>

          </div>

          <div className="overflow-x-auto">

            {stats.recent_payments &&
            stats.recent_payments.length > 0 ? (

              <table className="w-full text-left text-xs border-collapse">

                <thead>

                  <tr className="border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">

                    <th className="py-2.5 px-3">
                      {t('history.receiptNo')}
                    </th>

                    <th className="py-2.5 px-3">
                      {t('history.month')}
                    </th>

                    <th className="py-2.5 px-3">
                      {t('history.date')}
                    </th>

                    <th className="py-2.5 px-3 text-right">
                      {t('history.amount')}
                    </th>

                    <th className="py-2.5 px-3 text-center">
                      {t('history.status')}
                    </th>

                    <th className="py-2.5 px-3 text-right">
                      {lang === 'ta' ? 'ரசீது' : 'Receipt'}
                    </th>

                  </tr>

                </thead>

                <tbody className="divide-y divide-slate-100">

                  {stats.recent_payments.map((p) => (

                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >

                      <td className="py-3 px-3 font-mono font-bold text-blue-700">
                        {p.receipt_no}
                      </td>

                      <td className="py-3 px-3 font-semibold text-slate-800">
                        {p.for_month_year}
                      </td>

                      <td className="py-3 px-3 text-slate-500">
                        {p.payment_date}
                      </td>

                      <td className="py-3 px-3 text-right font-bold text-slate-900">
                        {formatCurrency(p.amount)}
                      </td>

                      <td className="py-3 px-3 text-center">

                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">

                          {p.status === 'verified'
                            ? t('history.verified')
                            : p.status}

                        </span>

                      </td>

                      <td className="py-3 px-3 text-right">

                        <button
                          onClick={() =>
                            setSelectedReceipt(p.receipt_no)
                          }
                          className="px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg border border-blue-200"
                        >
                          {t('history.viewReceipt')}
                        </button>

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            ) : (

              <div className="py-12 text-center text-slate-400">

                <Receipt className="w-8 h-8 mx-auto mb-2 text-slate-300" />

                <p className="text-sm">
                  {t('dashboard.noPaymentsYet')}
                </p>

              </div>

            )}

          </div>

        </div>

        {/* QUICK ACTIONS */}

        <div className="space-y-4">

          <div className="kite-card p-6 bg-gradient-to-br from-white to-slate-50">

            <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">

              <FileText className="w-4 h-4 text-blue-600" />

              {t('dashboard.quickActions')}

            </h3>

            <div className="space-y-2">

              <button
                onClick={() => setTab('history')}
                className="w-full p-3 rounded-xl border border-slate-200 hover:border-blue-400 bg-white hover:bg-blue-50/50 flex items-center justify-between text-left transition-all"
              >

                <div>
                  <p className="text-xs font-bold text-slate-800">
                    {t('nav.paymentHistory')}
                  </p>

                  <p className="text-[11px] text-slate-500">
                    {t('dashboard.viewReceipts')}
                  </p>
                </div>

                <ArrowUpRight className="w-4 h-4 text-slate-400" />

              </button>

              <button
                onClick={() => setTab('financial')}
                className="w-full p-3 rounded-xl border border-slate-200 hover:border-teal-400 bg-white hover:bg-teal-50/50 flex items-center justify-between text-left transition-all"
              >

                <div>
                  <p className="text-xs font-bold text-slate-800">
                    {t('nav.financialDetails')}
                  </p>

                  <p className="text-[11px] text-slate-500">
                    {lang === 'ta'
                      ? 'அசல் மற்றும் வட்டி பிரிவு'
                      : 'Principal & Interest'}
                  </p>
                </div>

                <ArrowUpRight className="w-4 h-4 text-slate-400" />

              </button>

              <button
                onClick={() => setTab('messages')}
                className="w-full p-3 rounded-xl border border-slate-200 hover:border-indigo-400 bg-white hover:bg-indigo-50/50 flex items-center justify-between text-left transition-all"
              >

                <div>
                  <p className="text-xs font-bold text-slate-800">
                    {t('nav.messages')}
                  </p>

                  <p className="text-[11px] text-slate-500">
                    {t('dashboard.askAdmin')}
                  </p>
                </div>

                <MessageSquare className="w-4 h-4 text-slate-400" />

              </button>

              <button
                onClick={() => setTab('help')}
                className="w-full p-3 rounded-xl border border-slate-200 hover:border-amber-400 bg-white hover:bg-amber-50/50 flex items-center justify-between text-left transition-all"
              >

                <div>
                  <p className="text-xs font-bold text-slate-800">
                    {t('nav.help')}
                  </p>

                  <p className="text-[11px] text-slate-500">
                    {lang === 'ta'
                      ? 'பயன்பாட்டு வழிகாட்டிகள்'
                      : 'User guide & FAQs'}
                  </p>
                </div>

                <ArrowUpRight className="w-4 h-4 text-slate-400" />

              </button>

            </div>

          </div>

        </div>

      </div>

      {/* RECEIPT MODAL */}

      {selectedReceipt && (

        <ReceiptModal
          receiptNo={selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
        />

      )}

    </div>
  );
}
