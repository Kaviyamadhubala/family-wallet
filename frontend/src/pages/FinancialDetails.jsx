
import React, { useState, useEffect } from 'react';
import {
  PieChart,
  CheckCircle2,
  Info,
  PiggyBank,
  Award,
} from 'lucide-react';

import api from '../services/api';
import { useLanguage } from '../context/LanguageContext';

export default function FinancialDetails() {
  const { lang, t } = useLanguage();

  const [data, setData] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchFinancialData = async () => {
      try {
        const [financialRes, dashboardRes] = await Promise.all([
          api.get('/api/user/financial-details'),
          api.get('/api/user/dashboard'),
        ]);

        setData(financialRes.data);
        setDashboard(dashboardRes.data);
      } catch (err) {
        console.error('Failed to load financial details:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    fetchFinancialData();
  }, []);

  const formatCurrency = (value) => {
    return `₹ ${Number(value || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-500 font-semibold text-xs">
        {lang === 'ta'
          ? 'நிதி விவரங்கள் பெறப்படுகின்றன...'
          : 'Loading financial details...'}
      </div>
    );
  }

  if (error || !data || !dashboard) {
    return (
      <div className="kite-card p-8 text-center">
        <p className="text-sm font-semibold text-rose-600">
          {lang === 'ta'
            ? 'நிதி விவரங்களைப் பெற முடியவில்லை.'
            : 'Unable to load financial details. Please refresh the page.'}
        </p>
      </div>
    );
  }

  // ------------------------------------------
  // SAVINGS
  // ------------------------------------------

  const totalSavings = Number(
    dashboard.total_savings ??
    dashboard.total_savings_saved ??
    0
  );

  // ------------------------------------------
  // LOAN DETAILS
  // ------------------------------------------

  const originalPrincipal = Number(data.original_principal || 0);
  const totalPaidPrincipal = Number(data.total_paid_principal || 0);
  const totalPaidInterest = Number(data.total_paid_interest || 0);
  const totalAmountPaid = Number(data.total_amount_paid || 0);

  const outstandingPrincipal = Number(data.outstanding_principal || 0);
  const outstandingInterest = Number(data.outstanding_interest || 0);

  const outstandingBalance = Number(
    data.total_outstanding_balance ??
    (outstandingPrincipal + outstandingInterest)
  );

  const loanStatus = data.loan_status || dashboard.loan_status;

  const hasLoan =
    data.has_loan === true ||
    dashboard.has_loan === true ||
    loanStatus === 'active' ||
    loanStatus === 'completed' ||
    originalPrincipal > 0;

  const loanCompleted =
    hasLoan &&
    (
      loanStatus === 'completed' ||
      outstandingBalance <= 0.01
    );

  const principalRepaidPercent = originalPrincipal > 0
    ? Math.min(
        100,
        Math.round(
          (totalPaidPrincipal / originalPrincipal) * 100
        )
      )
    : 0;

  // ------------------------------------------
  // COMMON SAVINGS SECTION
  // ------------------------------------------

  const SavingsSection = () => (
    <div className="space-y-4">

      <div className="flex items-center gap-2">
        <PiggyBank className="w-5 h-5 text-emerald-600" />

        <h2 className="text-base font-bold text-slate-800">
          {lang === 'ta'
            ? 'உங்கள் சேமிப்பு விவரங்கள்'
            : 'Your Savings Details'}
        </h2>
      </div>

      <div className="kite-card p-6 border-l-4 border-l-emerald-600">

        <div className="flex items-center gap-3">
          <PiggyBank className="w-7 h-7 text-emerald-600" />

          <p className="text-xs font-semibold text-slate-500 uppercase">
            {lang === 'ta'
              ? 'மொத்த சேமிப்பு'
              : 'Total Savings'}
          </p>
        </div>

        <p className="text-3xl font-black text-emerald-700 mt-4">
          {formatCurrency(totalSavings)}
        </p>

        <p className="text-xs text-slate-500 mt-2">
          {lang === 'ta'
            ? 'இதுவரை சரிபார்க்கப்பட்ட மொத்த சேமிப்பு'
            : 'Total verified savings collected till date'}
        </p>

      </div>
    </div>
  );

  // ==========================================
  // CASE 1: NO LOAN
  // ==========================================

  if (!hasLoan) {
    return (
      <div className="space-y-6">

        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <PiggyBank className="w-6 h-6 text-emerald-600" />
            {lang === 'ta' ? 'சேமிப்பு விவரங்கள்' : 'Savings Details'}
          </h1>

          <p className="text-xs text-slate-500 mt-1">
            {lang === 'ta'
              ? 'உங்கள் மொத்த சேமிப்பு விவரங்கள்'
              : 'Your total savings and account balance'}
          </p>
        </div>

        <div className="kite-card p-6 border border-emerald-200 bg-emerald-50">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-600" />

            <div>
              <h2 className="font-bold text-emerald-900">
                {lang === 'ta'
                  ? 'உங்களுக்கு தற்போது கடன் இல்லை'
                  : 'You Currently Have No Loan'}
              </h2>

              <p className="text-xs text-emerald-700 mt-1">
                {lang === 'ta'
                  ? 'உங்கள் சேமிப்பு விவரங்கள் மட்டும் காட்டப்படுகின்றன.'
                  : 'Only your savings details are displayed here.'}
              </p>
            </div>
          </div>
        </div>

        <SavingsSection />

      </div>
    );
  }

  // ==========================================
  // CASE 2: FULLY REPAID LOAN
  // ==========================================

  if (loanCompleted) {
    return (
      <div className="space-y-6">

        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <PieChart className="w-6 h-6 text-teal-600" />
            {lang === 'ta' ? 'நிதி விவரங்கள்' : 'Financial Details'}
          </h1>

          <p className="text-xs text-slate-500 mt-1">
            {lang === 'ta'
              ? 'உங்கள் கடன் மற்றும் சேமிப்பு விவரங்கள்'
              : 'Your loan repayment and savings details'}
          </p>
        </div>

        <div className="kite-card p-6 border border-emerald-200 bg-emerald-50">
          <div className="flex items-center gap-4">

            <div className="p-4 rounded-2xl bg-emerald-100">
              <Award className="w-10 h-10 text-emerald-700" />
            </div>

            <div>
              <h2 className="text-xl font-black text-emerald-900">
                {lang === 'ta'
                  ? 'கடன் முழுமையாக செலுத்தப்பட்டது!'
                  : 'Loan Fully Repaid!'}
              </h2>

              <p className="text-sm text-emerald-700 mt-1">
                {lang === 'ta'
                  ? 'நிலுவைத் தொகை எதுவும் இல்லை.'
                  : 'Congratulations! You have no outstanding loan balance.'}
              </p>
            </div>

          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

          <div className="kite-card p-5 border-l-4 border-l-blue-600">
            <p className="text-xs font-semibold text-slate-500 uppercase">
              {lang === 'ta' ? 'ஆரம்ப கடன் தொகை' : 'Original Loan Amount'}
            </p>

            <p className="text-2xl font-black text-slate-900 mt-2">
              {formatCurrency(originalPrincipal)}
            </p>
          </div>

          <div className="kite-card p-5 border-l-4 border-l-emerald-600">
            <p className="text-xs font-semibold text-slate-500 uppercase">
              {lang === 'ta' ? 'மொத்தம் செலுத்தியது' : 'Total Amount Paid'}
            </p>

            <p className="text-2xl font-black text-emerald-700 mt-2">
              {formatCurrency(totalAmountPaid)}
            </p>
          </div>

          <div className="kite-card p-5 border-l-4 border-l-emerald-600">
            <p className="text-xs font-semibold text-slate-500 uppercase">
              {lang === 'ta' ? 'நிலுவைத் தொகை' : 'Outstanding Balance'}
            </p>

            <p className="text-2xl font-black text-emerald-700 mt-2">
              {formatCurrency(outstandingBalance)}
            </p>

            <p className="text-xs text-emerald-600 mt-2">
              {lang === 'ta'
                ? 'கடன் முழுமையாக செலுத்தப்பட்டது'
                : 'No payment pending'}
            </p>
          </div>

        </div>

        <SavingsSection />

      </div>
    );
  }

  // ==========================================
  // CASE 3: ACTIVE LOAN
  // ==========================================

  return (
    <div className="space-y-6">

      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
          <PieChart className="w-6 h-6 text-teal-600" />
          <span>{t('financial.title')}</span>
        </h1>

        <p className="text-xs text-slate-500 mt-1">
          {t('financial.subtitle')}
        </p>
      </div>

      {/* PRINCIPAL REPAYMENT PROGRESS */}

      <div className="kite-card p-6 bg-gradient-to-r from-slate-900 to-blue-950 text-white">

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">

          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-300">
              {lang === 'ta'
                ? 'அசல் அடைவு முன்னேற்றம்'
                : 'Principal Repayment Progress'}
            </span>

            <div className="text-3xl font-black mt-1">
              {principalRepaidPercent}%

              <span className="text-sm font-normal text-slate-300 ml-2">
                {lang === 'ta' ? 'அடைக்கப்பட்டது' : 'Repaid'}
              </span>
            </div>
          </div>

          <div className="text-right">
            <span className="text-xs text-slate-400 block">
              {t('financial.totalOutstanding')}
            </span>

            <span className="text-2xl font-bold text-rose-400">
              {formatCurrency(outstandingBalance)}
            </span>
          </div>

        </div>

        <div className="w-full bg-slate-700/60 rounded-full h-3 overflow-hidden p-0.5">
          <div
            className="bg-gradient-to-r from-teal-400 to-emerald-400 h-full rounded-full transition-all duration-500"
            style={{ width: `${principalRepaidPercent}%` }}
          />
        </div>

        <div className="flex justify-between text-xs text-slate-300 mt-2">
          <span>
            {lang === 'ta' ? 'செலுத்திய அசல்' : 'Paid'}:{' '}
            {formatCurrency(totalPaidPrincipal)}
          </span>

          <span>
            {lang === 'ta' ? 'மொத்த அசல்' : 'Total'}:{' '}
            {formatCurrency(originalPrincipal)}
          </span>
        </div>

      </div>

      {/* LOAN FINANCIAL CARDS */}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">

        <div className="kite-card p-5 border-l-4 border-l-blue-600">
          <p className="text-xs font-semibold text-slate-500 uppercase">
            {t('financial.originalPrincipal')} (அசல்)
          </p>

          <p className="text-2xl font-black text-slate-900 mt-1">
            {formatCurrency(originalPrincipal)}
          </p>

          <p className="text-xs text-slate-500 mt-2">
            {lang === 'ta' ? 'ஆரம்ப கடன் தொகை' : 'Initial loan amount borrowed'}
          </p>
        </div>

        <div className="kite-card p-5 border-l-4 border-l-teal-600">
          <p className="text-xs font-semibold text-slate-500 uppercase">
            {t('financial.interestRate')} (வட்டி விகிதம்)
          </p>

          <p className="text-2xl font-black text-teal-700 mt-1">
            {Number(data.interest_rate_percent || 0)}%

            <span className="text-xs font-normal text-slate-500 ml-2">
              {lang === 'ta' ? 'மாதத்திற்கு' : 'per month'}
            </span>
          </p>

          <p className="text-xs text-slate-500 mt-2">
            {lang === 'ta'
              ? 'நிர்வாகியால் அங்கீகரிக்கப்பட்ட மாத வட்டி'
              : 'Monthly simple interest calculation'}
          </p>
        </div>

        <div className="kite-card p-5 border-l-4 border-l-indigo-600">
          <p className="text-xs font-semibold text-slate-500 uppercase">
            {t('financial.monthlyDue')} (மாத தவணை)
          </p>

          <p className="text-2xl font-black text-indigo-700 mt-1">
            {formatCurrency(data.monthly_installment)}
          </p>

          <p className="text-xs text-slate-500 mt-2">
            {lang === 'ta'
              ? 'ஒவ்வொரு மாதமும் செலுத்த வேண்டிய தொகை'
              : 'Fixed installment payable each month'}
          </p>
        </div>

        <div className="kite-card p-5 border-l-4 border-l-emerald-600">
          <p className="text-xs font-semibold text-slate-500 uppercase">
            {lang === 'ta' ? 'செலுத்திய மொத்த தொகை' : 'Amount Already Paid'}
          </p>

          <p className="text-2xl font-black text-emerald-700 mt-1">
            {formatCurrency(totalAmountPaid)}
          </p>

          <div className="mt-2 text-xs text-slate-600 flex flex-wrap justify-between gap-2">
            <span>
              {t('financial.paidPrincipal')}: {formatCurrency(totalPaidPrincipal)}
            </span>

            <span>
              {t('financial.paidInterest')}: {formatCurrency(totalPaidInterest)}
            </span>
          </div>
        </div>

        <div className="kite-card p-5 border-l-4 border-l-amber-500">
          <p className="text-xs font-semibold text-slate-500 uppercase">
            {t('financial.outstandingPrincipal')} (மீதமுள்ள அசல்)
          </p>

          <p className="text-2xl font-black text-amber-800 mt-1">
            {formatCurrency(outstandingPrincipal)}
          </p>

          <p className="text-xs text-slate-500 mt-2">
            {lang === 'ta'
              ? 'அசல் கடன் கழிவு போக மீதமுள்ள தொகை'
              : 'Remaining principal yet to be paid'}
          </p>
        </div>

        <div className="kite-card p-5 border-l-4 border-l-orange-500">
          <p className="text-xs font-semibold text-slate-500 uppercase">
            {t('financial.outstandingInterest')} (மீதமுள்ள வட்டி)
          </p>

          <p className="text-2xl font-black text-orange-800 mt-1">
            {formatCurrency(outstandingInterest)}
          </p>

          <p className="text-xs text-slate-500 mt-2">
            {lang === 'ta'
              ? 'நடப்பு மாதத்திற்கு கணக்கிடப்பட்ட வட்டி'
              : 'Accrued interest for the current month'}
          </p>
        </div>

      </div>

      {/* TOTAL OUTSTANDING */}

      <div className="p-6 rounded-2xl bg-rose-50 border-2 border-rose-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">

        <div>
          <span className="text-xs uppercase tracking-widest font-black text-rose-700">
            {t('financial.totalOutstanding')} (மொத்த நிலுவை)
          </span>

          <p className="text-3xl font-black text-rose-900 mt-1">
            {formatCurrency(outstandingBalance)}
          </p>

          <p className="text-xs text-rose-700 mt-1">
            {lang === 'ta'
              ? 'மீதமுள்ள அசல் + வட்டி'
              : 'Sum of Outstanding Principal and Outstanding Interest.'}
          </p>
        </div>

        <div className="text-right">
          <span className="text-xs font-bold text-slate-500 block">
            {t('financial.nextDue')}
          </span>

          <span className="text-lg font-black text-slate-800">
            {data.next_due_date || 'N/A'}
          </span>
        </div>

      </div>

      {/* FORMULA */}

      <div className="p-4 rounded-xl bg-slate-100 text-slate-600 text-xs flex items-start gap-2.5">

        <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />

        <p className="leading-relaxed">
          <strong>
            {lang === 'ta'
              ? 'வெளிப்படையான கணக்கீடு'
              : 'Transparent Accounting'}:
          </strong>{' '}

          {t('financial.calculationFormula')}{' '}

          {lang === 'ta'
            ? 'நிர்வாகியால் உள்ளிடப்படும் ஒவ்வொரு கட்டணமும் சரிபார்க்கப்பட்டு உங்கள் கணக்கில் புதுப்பிக்கப்படுகிறது.'
            : 'Every payment entered by the admin is verified and updated in your account.'}
        </p>

      </div>

    </div>
  );
}
