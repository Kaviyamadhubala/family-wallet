import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  FileSpreadsheet,
  Calendar,
  CreditCard,
  TrendingUp,
  Percent,
  Download,
  ShieldCheck,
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
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

export default function Reports() {
  const { lang, t } = useLanguage();
  const [data, setData] = useState(null);
  const [selectedYear, setSelectedYear] = useState(2026);
  const [loading, setLoading] = useState(true);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/reports/summary', { params: { year: selectedYear } });
      setData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [selectedYear]);

  const handleDownloadExcel = () => {
    window.open(`http://localhost:8000/api/reports/export/collection-excel?year=${selectedYear}`, '_blank');
  };

  const COLORS = ['#2563eb', '#0d9488', '#f59e0b', '#f43f5e'];

  const modeData = data?.payment_modes
    ? [
        { name: 'Cash (ரொக்கம்)', value: data.payment_modes.cash },
        { name: 'UPI (கூகுள் பே)', value: data.payment_modes.upi },
        { name: 'Bank (வங்கி)', value: data.payment_modes.bank_transfer },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <BarChart3 className="w-6 h-6 text-blue-600" />
            <span>{t('admin.reports')}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'ta'
              ? 'மாதாந்திர மற்றும் ஆண்டு வசூல் பகுப்பாய்வு மற்றும் Excel ஏற்றுமதி'
              : 'Monthly and annual collection analytics with one-click Excel download'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(parseInt(e.target.value))}
            className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-300 bg-white"
          >
            <option value={2025}>2025</option>
            <option value={2026}>2026</option>
            <option value={2027}>2027</option>
          </select>

          <button
            onClick={handleDownloadExcel}
            className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>{t('admin.exportExcel')}</span>
          </button>
        </div>
      </div>

      {/* Analytics KPI Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="kite-card p-4">
          <span className="text-[10px] uppercase font-bold text-slate-500">{t('admin.totalCollected')}</span>
          <p className="text-xl font-black text-emerald-700 mt-1">
            ₹ {(data?.total_collected || 0).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="kite-card p-4">
          <span className="text-[10px] uppercase font-bold text-slate-500">{t('admin.totalPrincipal')}</span>
          <p className="text-xl font-black text-teal-700 mt-1">
            ₹ {(data?.total_principal || 0).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="kite-card p-4">
          <span className="text-[10px] uppercase font-bold text-slate-500">{t('admin.totalInterest')}</span>
          <p className="text-xl font-black text-blue-700 mt-1">
            ₹ {(data?.total_interest || 0).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="kite-card p-4">
          <span className="text-[10px] uppercase font-bold text-slate-500">{t('admin.totalOutstanding')}</span>
          <p className="text-xl font-black text-rose-700 mt-1">
            ₹ {(data?.total_outstanding || 0).toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Visual Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Breakdown Chart */}
        <div className="lg:col-span-2 kite-card p-6">
          <h3 className="text-sm font-bold text-slate-900 mb-1">
            {lang === 'ta' ? `${selectedYear} மாதாந்திர வசூல் ஒப்பீடு` : `${selectedYear} Monthly Collection Trend`}
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            {lang === 'ta' ? 'அசல் மற்றும் வட்டி பிரிவு' : 'Principal and Interest components'}
          </p>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.monthly_breakdown || []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${v / 1000}k`} />
                <Tooltip formatter={(v) => `₹ ${Number(v).toLocaleString('en-IN')}`} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="principal" name={lang === 'ta' ? 'அசல் (Principal)' : 'Principal'} fill="#0d9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="interest" name={lang === 'ta' ? 'வட்டி (Interest)' : 'Interest'} fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Payment Modes Pie Chart */}
        <div className="kite-card p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-1">
              {lang === 'ta' ? 'கட்டண முறைகள் ஒப்பீடு' : 'Payment Modes Breakdown'}
            </h3>
            <p className="text-xs text-slate-500 mb-2">
              {lang === 'ta' ? 'ரொக்கம் vs UPI vs வங்கி' : 'Cash vs UPI vs Bank Transfer'}
            </p>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={modeData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={75}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {modeData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => `₹ ${Number(v).toLocaleString('en-IN')}`} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-slate-100 text-xs">
            {modeData.map((m, idx) => (
              <div key={idx} className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-600 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: COLORS[idx] }}></span>
                  {m.name}
                </span>
                <span className="font-bold text-slate-900">₹ {m.value.toLocaleString('en-IN')}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Monthly Breakdown Table */}
      <div className="kite-card p-6 overflow-hidden">
        <h3 className="text-sm font-bold text-slate-900 mb-3">
          {lang === 'ta' ? 'மாதாந்திர வசூல் சுருக்க அட்டவணை' : 'Monthly Collection Summary Table'}
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
              <tr>
                <th className="py-2.5 px-3">{t('history.month')}</th>
                <th className="py-2.5 px-3 text-center">{lang === 'ta' ? 'ரசீதுகள் எண்ணிக்கை' : 'Receipts Count'}</th>
                <th className="py-2.5 px-3 text-right">{t('history.principal')}</th>
                <th className="py-2.5 px-3 text-right">{t('history.interest')}</th>
                <th className="py-2.5 px-3 text-right">{t('admin.totalCollected')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.monthly_breakdown || []).map((m) => (
                <tr key={m.month_num} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-bold text-slate-800">{m.month}</td>
                  <td className="py-2.5 px-3 text-center text-slate-500 font-medium">{m.payment_count}</td>
                  <td className="py-2.5 px-3 text-right text-teal-700 font-semibold">₹ {m.principal.toLocaleString('en-IN')}</td>
                  <td className="py-2.5 px-3 text-right text-blue-700 font-semibold">₹ {m.interest.toLocaleString('en-IN')}</td>
                  <td className="py-2.5 px-3 text-right font-black text-slate-900">₹ {m.total.toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
