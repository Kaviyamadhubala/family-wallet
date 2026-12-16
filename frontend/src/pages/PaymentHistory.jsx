import React, { useState, useEffect } from 'react';
import { Receipt, Search, Filter, Printer, CheckCircle2, Clock, XCircle, ArrowDownCircle } from 'lucide-react';
import api from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import ReceiptModal from '../components/ReceiptModal';

export default function PaymentHistory() {
  const { lang, t } = useLanguage();
  const [payments, setPayments] = useState([]);
  const [totalVerified, setTotalVerified] = useState(0);
  const [totalPending, setTotalPending] = useState(0);
  const [monthFilter, setMonthFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const params = {};
      if (monthFilter) params.month = monthFilter;
      if (statusFilter) params.status = statusFilter;

      const res = await api.get('/api/payments/my-history', { params });
      setPayments(res.data.payments);
      setTotalVerified(res.data.total_verified);
      setTotalPending(res.data.total_pending);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [monthFilter, statusFilter]);

  const months = [
    'January 2026', 'February 2026', 'March 2026', 'April 2026',
    'May 2026', 'June 2026', 'July 2026', 'August 2026',
    'September 2026', 'October 2026', 'November 2026', 'December 2026'
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <Receipt className="w-6 h-6 text-blue-600" />
            <span>{t('history.title')}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">{t('history.subtitle')}</p>
        </div>

        {/* Total Summary Pills */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-2 bg-emerald-50 border border-emerald-200 rounded-xl">
            <span className="text-[11px] font-semibold text-emerald-700 block">
              {t('history.totalPaidVerified')}
            </span>
            <span className="text-base font-black text-emerald-900">
              ₹ {totalVerified.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>

          {totalPending > 0 && (
            <div className="px-4 py-2 bg-amber-50 border border-amber-200 rounded-xl">
              <span className="text-[11px] font-semibold text-amber-700 block">
                {t('history.totalPending')}
              </span>
              <span className="text-base font-black text-amber-900">
                ₹ {totalPending.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="kite-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Month Filter */}
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 focus:border-blue-600 outline-none"
            >
              <option value="">{t('history.allMonths')}</option>
              {months.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setStatusFilter('')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                statusFilter === ''
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {lang === 'ta' ? 'அனைத்தும்' : 'All'}
            </button>
            <button
              onClick={() => setStatusFilter('verified')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                statusFilter === 'verified'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t('history.verified')}
            </button>
            <button
              onClick={() => setStatusFilter('pending')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                statusFilter === 'pending'
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t('history.pending')}
            </button>
          </div>
        </div>

        <span className="text-xs font-semibold text-slate-500">
          {payments.length} {lang === 'ta' ? 'பதிவுகள்' : 'records found'}
        </span>
      </div>

      {/* Payment Table */}
      <div className="kite-card overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-slate-500 font-semibold text-xs">
            {lang === 'ta' ? 'பதிவுகள் பெறப்படுகின்றன...' : 'Loading payments...'}
          </div>
        ) : payments.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Receipt className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="text-sm font-semibold text-slate-600">
              {lang === 'ta' ? 'தேர்ந்தெடுக்கப்பட்ட வடிகட்டலில் பதிவுகள் இல்லை' : 'No payments found for this filter'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                  <th className="py-3 px-4">{t('history.receiptNo')}</th>
                  <th className="py-3 px-4">{t('history.month')}</th>
                  <th className="py-3 px-4">{t('history.date')}</th>
                  <th className="py-3 px-4 text-right">{t('history.amount')}</th>
                  <th className="py-3 px-4 text-right">{t('history.principal')}</th>
                  <th className="py-3 px-4 text-right">{t('history.interest')}</th>
                  <th className="py-3 px-4 text-center">{t('history.mode')}</th>
                  <th className="py-3 px-4 text-center">{t('history.status')}</th>
                  <th className="py-3 px-4 text-right">{lang === 'ta' ? 'செயல்பாடு' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-blue-700">
                      {p.receipt_no}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-800">
                      {p.for_month_year}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {p.payment_date}
                    </td>
                    <td className="py-3.5 px-4 text-right font-black text-slate-900 text-sm">
                      ₹ {p.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3.5 px-4 text-right font-medium text-emerald-700">
                      ₹ {p.principal_portion.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3.5 px-4 text-right font-medium text-indigo-700">
                      ₹ {p.interest_portion.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="uppercase text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                        {p.payment_mode}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {p.status === 'verified' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          {t('history.verified')}
                        </span>
                      ) : p.status === 'pending' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                          <Clock className="w-3 h-3 text-amber-600" />
                          {t('history.pending')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                          <XCircle className="w-3 h-3 text-rose-600" />
                          {t('history.rejected')}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => setSelectedReceipt(p.receipt_no)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg font-bold text-xs border border-blue-200 transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>{t('history.viewReceipt')}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Official Receipt Modal */}
      {selectedReceipt && (
        <ReceiptModal
          receiptNo={selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
        />
      )}
    </div>
  );
}
