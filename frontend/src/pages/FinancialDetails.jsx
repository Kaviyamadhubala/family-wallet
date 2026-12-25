```jsx
import React, { useState, useEffect } from 'react';
import {
  PieChart,
  CheckCircle2,
  PiggyBank,
  Award,
  Wallet,
  Landmark,
} from 'lucide-react';

import api from '../services/api';
import { useLanguage } from '../context/LanguageContext';

export default function FinancialDetails() {
  const { lang } = useLanguage();

  const [data, setData] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const isTamil = lang === 'ta';

  const tx = (tamil, english) => isTamil ? tamil : english;

  useEffect(() => {
    const fetchFinancialData = async () => {
      try {
        const [financialRes, dashboardRes] = await Promise.all([
          api.get('/api/user/financial-details'),
          api.get('/api/user/dashboard'),
        ]);

        console.log(
          'Financial Details API:',
          JSON.stringify(financialRes.data, null, 2)
        );

        console.log(
          'Dashboard API:',
          JSON.stringify(dashboardRes.data, null, 2)
        );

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
    const amount = Number(value || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

    return '\u20B9 ' + amount;
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-500 font-semibold text-xs">
        {tx(
          'நிதி விவரங்கள் பெறப்படுகின்றன...',
          'Loading financial details...'
        )}
      </div>
    );
  }

  if (error || !data || !dashboard) {
    return (
      <div className="kite-card p-8 text-center">
        <p className="text-sm font-semibold text-rose-600">
          {tx(
            'நிதி விவரங்களைப் பெற முடியவில்லை. பக்கத்தை மீண்டும் புதுப்பிக்கவும்.',
            'Unable to load financial details. Please refresh the page.'
          )}
        </p>
      </div>
    );
  }

  // SAVINGS

  const totalSavings = Number(
    dashboard.total_savings ??
    dashboard.total_savings_saved ??
    0
  );

  // GROUP FINANCIAL BALANCES

  const groupOutstandingLoanBalance = Number(
    data.group_outstanding_loan_balance ??
    dashboard.group_outstanding_loan_balance ??
    0
  );

  const groupBankBalance = Number(
    data.organization_bank_balance ??
    dashboard.organization_bank_balance ??
    0
  );

  // LOAN DETAILS

  const originalPrincipal = Number(data.original_principal || 0);
  const totalPaidPrincipal = Number(data.total_paid_principal || 0);
  const totalPaidInterest = Number(data.total_paid_interest || 0);
  const totalAmountPaid = Number(data.total_amount_paid || 0);

  const outstandingPrincipal = Number(data.outstanding_principal || 0);

  const outstandingInterest = Number(data.next_month_interest ?? 0);

  const outstandingBalance =
    outstandingPrincipal + outstandingInterest;

  const actualUnpaidInterest = Number(data.outstanding_interest || 0);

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
      (
        outstandingPrincipal <= 0.01 &&
        actualUnpaidInterest <= 0.01
      )
    );

  const principalRepaidPercent = originalPrincipal > 0
    ? Math.min(
        100,
        Math.round(
          (totalPaidPrincipal / originalPrincipal) * 100
        )
      )
    : 0;

  // GROUP OUTSTANDING LOAN BALANCE CARD

  const GroupOutstandingLoanSection = () => (
    <div className="kite-card p-6 border-l-4 border-l-amber-500">
      <div className="flex items-center gap-3">
        <div className="p-3 rounded-xl bg-amber-50">
          <Landmark className="w-7 h-7 text-amber-700" />
        </div>

        <div>
          <p className="text-xs font-bold text-slate-500 uppercase">
            {tx(
              'குழுவின் நிலுவை கடன் தொகை',
              "Group's Outstanding Loan Balance"
            )}
          </p>

          <p className="text-3xl font-black text-amber-800 mt-2">
            {formatCurrency(groupOutstandingLoanBalance)}
          </p>
        </div>
      </div>

      <p className="text-xs text-slate-500 mt-4">
        {tx(
          'குழுவின் அனைத்து உறுப்பினர்களின் மீதமுள்ள அசல் மற்றும் வட்டி தொகை',
          'Total outstanding principal and interest of all group members'
        )}
      </p>
    </div>
  );

  // GROUP BANK BALANCE CARD

  const BankBalanceSection = () => (
    <div className="kite-card p-6 border-l-4 border-l-blue-600">
      <div className="flex items-center gap-3">
        <div className="p-3 rounded-xl bg-blue-50">
          <Wallet className="w-7 h-7 text-blue-700" />
        </div>

        <div>
          <p className="text-xs font-bold text-slate-500 uppercase">
            {tx(
              'குழுவின் வங்கி இருப்பு',
              "Group's Bank Balance"
            )}
          </p>

          <p className="text-3xl font-black text-blue-800 mt-2">
            {formatCurrency(groupBankBalance)}
          </p>
        </div>
      </div>

      <p className="text-xs text-slate-500 mt-4">
        {tx(
          'அனைத்து உறுப்பினர்களுக்கும் பொதுவான குழுவின் தற்போதைய வங்கி இருப்பு',
          'Current group bank balance visible to all members'
        )}
      </p>
    </div>
  );

  // COMMON GROUP FINANCIAL SECTION

  const GroupFinancialSection = () => (
    <div className="space-y-4">
      <GroupOutstandingLoanSection />
      <BankBalanceSection />
    </div>
  );

  // COMMON SAVINGS SECTION

  const SavingsSection = () => (
    <div className="space-y-4">

      <div className="flex items-center gap-2">
        <PiggyBank className="w-5 h-5 text-emerald-600" />

        <h2 className="text-base font-bold text-slate-800">
          {tx('எனது சேமிப்பு விவரங்கள்', 'My Savings Details')}
        </h2>
      </div>

      <div className="kite-card p-6 border-l-4 border-l-emerald-600">

        <div className="flex items-center gap-3">
          <PiggyBank className="w-7 h-7 text-emerald-600" />

          <p className="text-xs font-semibold text-slate-500 uppercase">
            {tx('மொத்த சேமிப்பு', 'Total Savings')}
          </p>
        </div>

        <p className="text-3xl font-black text-emerald-700 mt-4">
          {formatCurrency(totalSavings)}
        </p>

        <p className="text-xs text-slate-500 mt-2">
          {tx(
            'இதுவரை சரிபார்க்கப்பட்ட மொத்த சேமிப்பு',
            'Total verified savings collected till date'
          )}
        </p>

      </div>
    </div>
  );

  // CASE 1: NO LOAN

  if (!hasLoan) {
    return (
      <div className="space-y-6">

        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <PiggyBank className="w-6 h-6 text-emerald-600" />
            {tx('சேமிப்பு விவரங்கள்', 'Savings Details')}
          </h1>

          <p className="text-xs text-slate-500 mt-1">
            {tx(
              'உங்கள் மொத்த சேமிப்பு விவரங்கள்',
              'Your total savings and account balance'
            )}
          </p>
        </div>

        <div className="kite-card p-6 border border-emerald-200 bg-emerald-50">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-600" />

            <div>
              <h2 className="font-bold text-emerald-900">
                {tx(
                  'உங்களுக்கு தற்போது கடன் இல்லை',
                  'You Currently Have No Loan'
                )}
              </h2>

              <p className="text-xs text-emerald-700 mt-1">
                {tx(
                  'உங்கள் சேமிப்பு விவரங்கள் மட்டும் காட்டப்படுகின்றன.',
                  'Only your savings details are displayed here.'
                )}
              </p>
            </div>
          </div>
        </div>

        <SavingsSection />

        <GroupFinancialSection />

      </div>
    );
  }

  // CASE 2: FULLY REPAID LOAN

  if (loanCompleted) {
    return (
      <div className="space-y-6">

        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <PieChart className="w-6 h-6 text-teal-600" />
            {tx('நிதி விவரங்கள்', 'Financial Details')}
          </h1>

          <p className="text-xs text-slate-500 mt-1">
            {tx(
              'உங்கள் கடன் மற்றும் சேமிப்பு விவரங்கள்',
              'Your loan repayment and savings details'
            )}
          </p>
        </div>

        <div className="kite-card p-6 border border-emerald-200 bg-emerald-50">
          <div className="flex items-center gap-4">

            <div className="p-4 rounded-2xl bg-emerald-100">
              <Award className="w-10 h-10 text-emerald-700" />
            </div>

            <div>
              <h2 className="text-xl font-black text-emerald-900">
                {tx(
                  'கடன் முழுமையாக செலுத்தப்பட்டது!',
                  'Loan Fully Repaid!'
                )}
              </h2>

              <p className="text-sm text-emerald-700 mt-1">
                {tx(
                  'நிலுவைத் தொகை எதுவும் இல்லை.',
                  'Congratulations! You have no outstanding loan balance.'
                )}
              </p>
            </div>

          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

          <div className="kite-card p-5 border-l-4 border-l-blue-600">
            <p className="text-xs font-semibold text-slate-500 uppercase">
              {tx('ஆரம்ப கடன் தொகை', 'Original Loan Amount')}
            </p>

            <p className="text-2xl font-black text-slate-900 mt-2">
              {formatCurrency(originalPrincipal)}
            </p>
          </div>

          <div className="kite-card p-5 border-l-4 border-l-emerald-600">
            <p className="text-xs font-semibold text-slate-500 uppercase">
              {tx('மொத்தம் செலுத்தியது', 'Total Amount Paid')}
            </p>

            <p className="text-2xl font-black text-emerald-700 mt-2">
              {formatCurrency(totalAmountPaid)}
            </p>
          </div>

          <div className="kite-card p-5 border-l-4 border-l-emerald-600">
            <p className="text-xs font-semibold text-slate-500 uppercase">
              {tx('நிலுவைத் தொகை', 'Outstanding Balance')}
            </p>

            <p className="text-2xl font-black text-emerald-700 mt-2">
              {formatCurrency(0)}
            </p>

            <p className="text-xs text-emerald-600 mt-2">
              {tx(
                'கடன் முழுமையாக செலுத்தப்பட்டது',
                'No payment pending'
              )}
            </p>
          </div>

        </div>

        <SavingsSection />

        <GroupFinancialSection />

      </div>
    );
  }

  // CASE 3: ACTIVE LOAN

  return (
    <div className="space-y-6">

      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
          <PieChart className="w-6 h-6 text-teal-600" />
          {tx('நிதி விவரங்கள்', 'Financial Details')}
        </h1>

        <p className="text-xs text-slate-500 mt-1">
          {tx(
            'உங்கள் கடன் மற்றும் சேமிப்பு விவரங்கள்',
            'Your loan and savings details'
          )}
        </p>
      </div>

      {/* PRINCIPAL REPAYMENT PROGRESS */}

      <div className="kite-card p-6 bg-gradient-to-r from-slate-900 to-blue-950 text-white">

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">

          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-300">
              {tx(
                'அசல் அடைவு முன்னேற்றம்',
                'Principal Repayment Progress'
              )}
            </span>

            <div className="text-3xl font-black mt-1">
              {principalRepaidPercent}%

              <span className="text-sm font-normal text-slate-300 ml-2">
                {tx('அடைக்கப்பட்டது', 'Repaid')}
              </span>
            </div>
          </div>

          <div className="text-right">
            <span className="text-xs text-slate-400 block">
              {tx('மொத்த நிலுவை', 'Total Outstanding')}
            </span>

            <span className="text-2xl font-bold text-rose-400">
              {formatCurrency(outstandingBalance)}
            </span>
          </div>

        </div>

        <div className="w-full bg-slate-700/60 rounded-full h-3 overflow-hidden p-0.5">
          <div
            className="bg-gradient-to-r from-teal-400 to-emerald-400 h-full rounded-full transition-all duration-500"
            style={{ width: principalRepaidPercent + '%' }}
          />
        </div>

        <div className="flex justify-between text-xs text-slate-300 mt-2">
          <span>
            {tx('செலுத்திய அசல்', 'Paid')}:{' '}
            {formatCurrency(totalPaidPrincipal)}
          </span>

          <span>
            {tx('மொத்த அசல்', 'Total')}:{' '}
            {formatCurrency(originalPrincipal)}
          </span>
        </div>

      </div>

      {/* LOAN FINANCIAL CARDS */}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">

        <div className="kite-card p-5 border-l-4 border-l-blue-600">
          <p className="text-xs font-semibold text-slate-500 uppercase">
            {tx('ஆரம்ப கடன் தொகை', 'Original Loan Amount')} ({tx('அசல்', 'Principal')})
          </p>

          <p className="text-2xl font-black text-slate-900 mt-1">
            {formatCurrency(originalPrincipal)}
          </p>

          <p className="text-xs text-slate-500 mt-2">
            {tx(
              'ஆரம்பத்தில் பெற்ற கடன் தொகை',
              'Initial loan amount borrowed'
            )}
          </p>
        </div>

        <div className="kite-card p-5 border-l-4 border-l-teal-600">
          <p className="text-xs font-semibold text-slate-500 uppercase">
            {tx('வட்டி விகிதம்', 'Interest Rate')}
          </p>

          <p className="text-2xl font-black text-teal-700 mt-1">
            {Number(data.interest_rate_percent || 0)}%

            <span className="text-xs font-normal text-slate-500 ml-2">
              {tx('மாதத்திற்கு', 'per month')}
            </span>
          </p>

          <p className="text-xs text-slate-500 mt-2">
            {tx(
              'மாத வட்டி கணக்கீடு',
              'Monthly simple interest calculation'
            )}
          </p>
        </div>

        <div className="kite-card p-5 border-l-4 border-l-indigo-600">
          <p className="text-xs font-semibold text-slate-500 uppercase">
            {tx('மாத தவணை', 'Monthly Installment')}
          </p>

          <p className="text-2xl font-black text-indigo-700 mt-1">
            {formatCurrency(data.monthly_installment)}
          </p>

          <p className="text-xs text-slate-500 mt-2">
            {tx(
              'ஒவ்வொரு மாதமும் செலுத்த வேண்டிய தொகை',
              'Fixed installment payable each month'
            )}
          </p>
        </div>

        <div className="kite-card p-5 border-l-4 border-l-emerald-600">
          <p className="text-xs font-semibold text-slate-500 uppercase">
            {tx('செலுத்திய மொத்த தொகை', 'Amount Already Paid')}
          </p>

          <p className="text-2xl font-black text-emerald-700 mt-1">
            {formatCurrency(totalAmountPaid)}
          </p>

          <div className="mt-2 text-xs text-slate-600 flex flex-wrap justify-between gap-2">
            <span>
              {tx('செலுத்திய அசல்', 'Paid Principal')}:{' '}
              {formatCurrency(totalPaidPrincipal)}
            </span>

            <span>
              {tx('செலுத்திய வட்டி', 'Paid Interest')}:{' '}
              {formatCurrency(totalPaidInterest)}
            </span>
          </div>
        </div>

        <div className="kite-card p-5 border-l-4 border-l-amber-500">
          <p className="text-xs font-semibold text-slate-500 uppercase">
            {tx('மீதமுள்ள அசல்', 'Outstanding Principal')}
          </p>

          <p className="text-2xl font-black text-amber-800 mt-1">
            {formatCurrency(outstandingPrincipal)}
          </p>

          <p className="text-xs text-slate-500 mt-2">
            {tx(
              'அசல் கடனில் செலுத்தாமல் மீதமுள்ள தொகை',
              'Remaining principal yet to be paid'
            )}
          </p>
        </div>

        <div className="kite-card p-5 border-l-4 border-l-orange-500">
          <p className="text-xs font-semibold text-slate-500 uppercase">
            {tx('மீதமுள்ள வட்டி', 'Outstanding Interest')}
          </p>

          <p className="text-2xl font-black text-orange-800 mt-1">
            {formatCurrency(outstandingInterest)}
          </p>

          <p className="text-xs text-slate-500 mt-2">
            {tx(
              'அடுத்த மாதத்திற்கான மதிப்பிடப்பட்ட வட்டி',
              'Estimated interest for next month'
            )}
          </p>
        </div>

      </div>

      {/* TOTAL OUTSTANDING */}

      <div className="p-6 rounded-2xl bg-rose-50 border-2 border-rose-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">

        <div>
          <span className="text-xs uppercase tracking-widest font-black text-rose-700">
            {tx('மொத்த நிலுவை', 'Total Outstanding')}
          </span>

          <p className="text-3xl font-black text-rose-900 mt-1">
            {formatCurrency(outstandingBalance)}
          </p>

          <p className="text-xs text-rose-700 mt-1">
            {tx(
              'மீதமுள்ள அசல் + அடுத்த மாத வட்டி',
              'Outstanding Principal + Next Month Interest'
            )}
          </p>
        </div>

        <div className="text-right">
          <span className="text-xs font-bold text-slate-500 block">
            {tx('அடுத்த தவணை தேதி', 'Next Due Date')}
          </span>

          <span className="text-lg font-black text-slate-800">
            {data.next_due_date || 'N/A'}
          </span>
        </div>

      </div>

      {/* MY SAVINGS DETAILS */}

      <SavingsSection />

      {/* GROUP FINANCIAL BALANCES */}

      <GroupFinancialSection />

    </div>
  );
}
```