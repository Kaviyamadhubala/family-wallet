
import React, { useState, useEffect } from 'react';
import {
  Users,
  TrendingUp,
  Percent,
  ShieldAlert,
  ArrowUpRight,
  AlertCircle,
  Wallet,
} from 'lucide-react';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import StatCard from '../../components/StatCard';

export default function AdminDashboard({ setTab }) {
  const { lang, t } = useLanguage();

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  // ---------------- FETCH DASHBOARD DATA ----------------

  const fetchStats = async () => {
    try {
      const res = await api.get('/api/admin/dashboard-stats');
      setStats(res.data);
    } catch (err) {
      console.error(
        'Failed to load dashboard statistics:',
        err
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  // ---------------- FORMAT CURRENCY ----------------

  const formatCurrency = (val) => {
    if (val === undefined || val === null) {
      return '₹ 0';
    }

    return `₹ ${Number(val).toLocaleString('en-IN', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`;
  };

  // ---------------- BANK BALANCE CALCULATION ----------------

  const totalSavingsCollected = Number(
    stats?.total_collected || 0
  );

  const outstandingLoanBalance = Number(
    stats?.total_outstanding_balance || 0
  );

  const loanInterestCollected = Number(
    stats?.total_loan_interest_collected || 0
  );

  const bankBalance =
    totalSavingsCollected -
    outstandingLoanBalance +
    loanInterestCollected;

  // ---------------- CURRENT MONTH STATUS ----------------

  const currentMonthSavings = Number(
    stats?.current_month_savings_collected || 0
  );

  const currentMonthPrincipal = Number(
    stats?.current_month_loan_principal_collected || 0
  );

  const currentMonthInterest = Number(
    stats?.current_month_loan_interest_collected || 0
  );

  const currentMonthStatus =
    currentMonthSavings +
    currentMonthPrincipal +
    currentMonthInterest;

  const currentMonthName = new Date().toLocaleDateString(
    lang === 'ta' ? 'ta-IN' : 'en-IN',
    {
      month: 'long',
      year: 'numeric',
    }
  );

  // ---------------- LOADING ----------------

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-500 font-semibold text-xs">
        {lang === 'ta'
          ? 'நிர்வாக புள்ளிவிவரங்கள் பெறப்படுகின்றன...'
          : 'Loading admin analytics...'}
      </div>
    );
  }

  // ---------------- DASHBOARD UI ----------------

  return (
    <div className="space-y-6">

      {/* ADMIN HEADER */}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">

        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>{t('admin.overview')}</span>
          </h1>

          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'ta'
              ? 'குடும்ப அமைப்பின் நிதி நிலைமை, உறுப்பினர் கட்டணங்கள் மற்றும் வசூல் அறிக்கை'
              : 'Real-time financial status, savings and loan repayment overview'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">

          <button
            onClick={() => setTab('admin-payments')}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
          >
            + {t('admin.recordPayment')}
          </button>

          <button
            onClick={() => setTab('admin-members')}
            className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
          >
            + {t('admin.addMember')}
          </button>

        </div>
      </div>

      {/* FINANCIAL SUMMARY CARDS */}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-4">

        {/* TOTAL MEMBERS */}

        <StatCard
          title={t('admin.totalMembers')}
          value={stats?.total_members || 0}
          subtitle={`${stats?.active_members || 0} ${t('admin.activeMembers')}`}
          icon={Users}
          badgeText={
            stats?.pending_members > 0
              ? `${stats.pending_members} ${t('admin.pendingApproval')}`
              : null
          }
          badgeType="warning"
          colorClass="text-blue-700"
          onClick={() => setTab('admin-members')}
        />

        {/* TOTAL SAVINGS COLLECTED */}

        <StatCard
          title={
            lang === 'ta'
              ? 'மொத்த சேமிப்பு வசூல்'
              : 'Total Savings Collected'
          }
          value={formatCurrency(stats?.total_collected)}
          subtitle={
            lang === 'ta'
              ? 'உறுப்பினர்களிடமிருந்து பெறப்பட்ட சேமிப்பு'
              : 'Total savings received from members'
          }
          icon={TrendingUp}
          badgeText={
            lang === 'ta' ? 'சேமிப்பு' : 'Savings'
          }
          badgeType="success"
          colorClass="text-emerald-700"
        />

        {/* LOAN INTEREST COLLECTED */}

        <StatCard
          title={
            lang === 'ta'
              ? 'கடன் வட்டி வசூல்'
              : 'Loan Interest Collected'
          }
          value={formatCurrency(
            stats?.total_loan_interest_collected
          )}
          subtitle={
            lang === 'ta'
              ? 'கடன் திருப்பிச் செலுத்துதலில் வசூலிக்கப்பட்ட வட்டி'
              : 'Interest collected from loan repayments'
          }
          icon={Percent}
          badgeText={
            lang === 'ta' ? 'கடன் வட்டி' : 'Loan Interest'
          }
          badgeType="info"
          colorClass="text-violet-700"
        />

        {/* CURRENT MONTH STATUS */}

        <StatCard
          title={
            lang === 'ta'
              ? 'நடப்பு மாத நிலவரம்'
              : 'Current Month Status'
          }
          value={formatCurrency(currentMonthStatus)}
          subtitle={
            lang === 'ta'
              ? `${currentMonthName} - சேமிப்பு + கடன் அசல் + வட்டி`
              : `${currentMonthName}: Savings + Loan Principal + Interest`
          }
          icon={TrendingUp}
          badgeText={currentMonthName}
          badgeType="success"
          colorClass="text-teal-700"
        />

        {/* OUTSTANDING LOAN BALANCE */}

        <StatCard
          title={
            lang === 'ta'
              ? 'நிலுவை கடன் தொகை'
              : 'Outstanding Loan Balance'
          }
          value={formatCurrency(
            stats?.total_outstanding_balance
          )}
          subtitle={
            lang === 'ta'
              ? 'செலுத்தப்படாத கடன் அசல்'
              : 'Remaining unpaid loan principal'
          }
          icon={ShieldAlert}
          badgeText={
            lang === 'ta' ? 'கடன் நிலுவை' : 'Loan Outstanding'
          }
          badgeType="danger"
          colorClass="text-rose-700"
        />

        {/* BANK BALANCE */}

        <StatCard
          title={
            lang === 'ta'
              ? 'வங்கி இருப்பு'
              : 'Bank Balance'
          }
          value={formatCurrency(bankBalance)}
          subtitle={
            lang === 'ta'
              ? 'சேமிப்பு - நிலுவை கடன் + வசூலிக்கப்பட்ட வட்டி'
              : 'Savings - outstanding loans + collected interest'
          }
          icon={Wallet}
          badgeText={
            lang === 'ta'
              ? 'வங்கி இருப்பு'
              : 'Available Balance'
          }
          badgeType="success"
          colorClass="text-emerald-700"
        />

      </div>

      {/* MONTHLY LOAN COLLECTION CHART */}

      <div className="kite-card p-6">

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-6">

          <div>
            <h3 className="text-sm font-bold text-slate-800">
              {lang === 'ta'
                ? 'மாதாந்திர கடன் வசூல் வரைபடம் (அசல் vs வட்டி)'
                : 'Monthly Loan Collection Trend (Principal vs Interest)'}
            </h3>

            <p className="text-xs text-slate-500">
              {lang === 'ta'
                ? 'கடந்த 6 மாதங்களின் கடன் வசூல் போக்கு'
                : 'Past 6 months loan repayment trend'}
            </p>
          </div>

          <button
            onClick={() => setTab('admin-reports')}
            className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
          >
            <span>{t('admin.reports')}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>

        </div>

        <div className="h-72 w-full">

          <ResponsiveContainer width="100%" height="100%">

            <BarChart
              data={stats?.monthly_trends || []}
              margin={{
                top: 10,
                right: 10,
                left: 0,
                bottom: 0,
              }}
            >

              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#f1f5f9"
              />

              <XAxis
                dataKey="month"
                tick={{ fontSize: 11 }}
              />

              <YAxis
                tick={{ fontSize: 11 }}
                tickFormatter={(val) => `₹${val / 1000}k`}
              />

              <Tooltip
                formatter={(val) =>
                  `₹ ${Number(val).toLocaleString('en-IN')}`
                }
              />

              <Legend
                wrapperStyle={{ fontSize: '12px' }}
              />

              <Bar
                dataKey="principal"
                name={
                  lang === 'ta'
                    ? 'கடன் அசல்'
                    : 'Loan Principal'
                }
                fill="#0d9488"
                radius={[4, 4, 0, 0]}
              />

              <Bar
                dataKey="interest"
                name={
                  lang === 'ta'
                    ? 'கடன் வட்டி'
                    : 'Loan Interest'
                }
                fill="#2563eb"
                radius={[4, 4, 0, 0]}
              />

            </BarChart>

          </ResponsiveContainer>

        </div>
      </div>

      {/* UNPAID MEMBERS TABLE */}

      <div className="kite-card p-6">

        <div className="flex items-center justify-between mb-4">

          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">

              <AlertCircle className="w-4 h-4 text-amber-500" />

              <span>
                {t('admin.unpaidThisMonth')} ({stats?.unpaid_count || 0})
              </span>

            </h3>

            <p className="text-xs text-slate-500">
              {lang === 'ta'
                ? 'நடப்பு மாத தவணையை இதுவரை செலுத்தாத உறுப்பினர்கள்'
                : 'Members who have not made payment for the current month'}
            </p>
          </div>

          <button
            onClick={() => setTab('admin-payments')}
            className="text-xs font-bold text-teal-700 hover:text-teal-800"
          >
            {t('admin.recordPayment')} →
          </button>

        </div>

        {stats?.unpaid_members &&
        stats.unpaid_members.length > 0 ? (

          <div className="overflow-x-auto">

            <table className="w-full text-left text-xs border-collapse">

              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">

                  <th className="py-3 px-4">
                    {t('dashboard.memberName')}
                  </th>

                  <th className="py-3 px-4">
                    {t('auth.mobileNumber')}
                  </th>

                  <th className="py-3 px-4 text-right">
                    {t('dashboard.monthlyInstallment')}
                  </th>

                  <th className="py-3 px-4 text-right">
                    {t('financial.totalOutstanding')}
                  </th>

                  <th className="py-3 px-4 text-center">
                    {t('dashboard.nextPaymentDate')}
                  </th>

                  <th className="py-3 px-4 text-right">
                    {lang === 'ta' ? 'செயல்பாடு' : 'Action'}
                  </th>

                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">

                {stats.unpaid_members.map((m) => (

                  <tr
                    key={m.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >

                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      {m.full_name}
                    </td>

                    <td className="py-3.5 px-4 text-slate-600 font-mono">
                      {m.mobile_number}
                    </td>

                    <td className="py-3.5 px-4 text-right font-black text-slate-800">
                      ₹ {Number(m.monthly_due || 0).toLocaleString('en-IN')}
                    </td>

                    <td className="py-3.5 px-4 text-right font-black text-rose-700">
                      ₹ {Number(m.outstanding_balance || 0).toLocaleString('en-IN')}
                    </td>

                    <td className="py-3.5 px-4 text-center text-slate-500">
                      {m.due_date || 'N/A'}
                    </td>

                    <td className="py-3.5 px-4 text-right">

                      <button
                        onClick={() => setTab('admin-payments')}
                        className="px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg font-bold border border-blue-200 transition-colors"
                      >
                        {lang === 'ta'
                          ? 'கட்டணம் பதிவுசெய்'
                          : 'Collect'}
                      </button>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        ) : (

          <div className="py-8 text-center text-emerald-600 font-semibold text-xs">
            🎉{' '}
            {lang === 'ta'
              ? 'அனைத்து உறுப்பினர்களும் இந்த மாத தவணையை செலுத்திவிட்டனர்!'
              : 'All members have paid for this month!'}
          </div>

        )}

      </div>

    </div>
  );
}
