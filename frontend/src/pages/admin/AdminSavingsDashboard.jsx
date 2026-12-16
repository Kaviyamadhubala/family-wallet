
import React, { useEffect, useMemo, useState } from 'react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

const money = (value) =>
  `₹ ${Number(value || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2
  })}`;

export default function AdminSavingsDashboard() {
  const { lang, t } = useLanguage();

  const [members, setMembers] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');

    try {
      const response = await api.get(
        '/api/savings/admin/all-members-summary'
      );

      setMembers(response.data || []);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        (lang === 'ta'
          ? 'சேமிப்பு விவரங்களை பெற முடியவில்லை'
          : 'Could not load savings records')
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    if (!q) return members;

    return members.filter((m) =>
      String(m.member_id).includes(q) ||
      (m.full_name || '').toLowerCase().includes(q) ||
      (m.mobile_number || '').includes(q)
    );
  }, [members, query]);

  const totalSaved = members.reduce(
    (sum, m) => sum + Number(m.total_saved || 0),
    0
  );

  const totalMonthsTillNow =
    Number(members[0]?.total_months_till_now || 0);

  return (
    <section className="space-y-5">

      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">
            {lang === 'ta'
              ? 'அனைத்து உறுப்பினர்களின் சேமிப்பு'
              : 'Savings Management'}
          </h1>

          <p className="text-sm text-slate-500">
            {lang === 'ta'
              ? 'ஒவ்வொரு உறுப்பினரின் மாதாந்திர பங்களிப்பு விவரங்கள்'
              : 'Monthly contribution details for every member'}
          </p>
        </div>

        <button
          onClick={load}
          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700"
        >
          {lang === 'ta' ? 'புதுப்பிக்கவும்' : 'Refresh'}
        </button>
      </div>

      {/* SUMMARY CARDS */}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

        <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4">
          <p className="text-xs font-semibold text-blue-700">
            {t('admin.totalMembers')}
          </p>

          <p className="mt-1 text-2xl font-black text-blue-900">
            {members.length}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
          <p className="text-xs font-semibold text-emerald-700">
            {lang === 'ta' ? 'மொத்த சேமிப்பு' : 'Total Savings'}
          </p>

          <p className="mt-1 text-2xl font-black text-emerald-900">
            {money(totalSaved)}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4">
          <p className="text-xs font-semibold text-amber-700">
            {lang === 'ta'
              ? 'இதுவரையிலான மொத்த மாதங்கள்'
              : 'Total Months Till Now'}
          </p>

          <p className="mt-1 text-2xl font-black text-amber-900">
            {totalMonthsTillNow}
            <span className="ml-2 text-sm font-semibold">
              {lang === 'ta' ? 'மாதங்கள்' : 'months'}
            </span>
          </p>

          <p className="mt-1 text-xs text-amber-700">
            {members[0]?.first_savings_payment_date
              ? `${lang === 'ta' ? 'தொடக்க தேதி' : 'Starting from'}: ${
                  members[0].first_savings_payment_date
                }`
              : lang === 'ta'
                ? 'சேமிப்பு பதிவு இன்னும் இல்லை'
                : 'No verified savings payments yet'}
          </p>
        </div>

      </div>

      {/* SEARCH */}

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={
          lang === 'ta'
            ? 'பெயர் / கைபேசி / உறுப்பினர் எண்ணை தேடவும்'
            : 'Search name, mobile number or member ID'
        }
        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
      />

      {/* DATA */}

      {loading ? (
        <p className="py-10 text-center text-slate-500">
          {lang === 'ta' ? 'ஏற்றுகிறது...' : 'Loading...'}
        </p>
      ) : error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
          {error}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">

          <table className="w-full min-w-[850px] text-sm">

            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">
                  {lang === 'ta' ? 'உறுப்பினர் எண்' : 'Member ID'}
                </th>

                <th className="px-4 py-3">
                  {lang === 'ta' ? 'பெயர்' : 'Member Name'}
                </th>

                <th className="px-4 py-3">
                  {lang === 'ta' ? 'கைபேசி எண்' : 'Mobile'}
                </th>

                <th className="px-4 py-3 text-right">
                  {lang === 'ta' ? 'மாத பங்களிப்பு' : 'Monthly Contribution'}
                </th>

                <th className="px-4 py-3 text-right">
                  {lang === 'ta' ? 'மொத்த சேமிப்பு' : 'Total Saved'}
                </th>

                <th className="px-4 py-3">
                  {lang === 'ta' ? 'கடைசி பணம் செலுத்திய நாள்' : 'Last Paid Date'}
                </th>

                <th className="px-4 py-3">
                  {lang === 'ta' ? 'அடுத்த due தேதி' : 'Next Due Date'}
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">

              {filtered.map((m) => (
                <tr
                  key={m.member_id}
                  className="hover:bg-slate-50"
                >
                  <td className="px-4 py-3 font-bold text-blue-700">
                    #{m.member_id}
                  </td>

                  <td className="px-4 py-3 font-semibold text-slate-800">
                    {m.full_name}
                  </td>

                  <td className="px-4 py-3 text-slate-600">
                    {m.mobile_number}
                  </td>

                  <td className="px-4 py-3 text-right">
                    {money(m.monthly_contribution)}
                  </td>

                  <td className="px-4 py-3 text-right font-bold text-emerald-700">
                    {money(m.total_saved)}
                  </td>

                  <td className="px-4 py-3">
                    {m.last_payment_date || '—'}
                  </td>

                  <td className="px-4 py-3">
                    {m.next_due_date || '—'}
                  </td>
                </tr>
              ))}

              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan="7"
                    className="px-4 py-10 text-center text-slate-400"
                  >
                    {lang === 'ta'
                      ? 'உறுப்பினர்கள் இல்லை'
                      : 'No members found'}
                  </td>
                </tr>
              )}

            </tbody>
          </table>
        </div>
      )}

    </section>
  );
}
