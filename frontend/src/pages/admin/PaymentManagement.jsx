import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  PlusCircle,
  Printer,
  Edit,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import ReceiptModal from '../../components/ReceiptModal';

export default function PaymentManagement() {
  const { lang, t } = useLanguage();

  const [payments, setPayments] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Expanded member
  const [expandedMemberId, setExpandedMemberId] = useState(null);

  // Filters
  const [selectedMemberFilter, setSelectedMemberFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modals
  const [addModal, setAddModal] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  // Record payment form
  const [paymentForm, setPaymentForm] = useState({
    member_id: '',
    amount: 5000,
    payment_date: new Date().toISOString().split('T')[0],
    for_month_year: 'November 2026',
    payment_mode: 'cash',
    remarks: '',
    status: 'verified',
  });

  // Edit payment form
  const [editForm, setEditForm] = useState(null);

  // Month list
  const months = [
    'January 2026',
    'February 2026',
    'March 2026',
    'April 2026',
    'May 2026',
    'June 2026',
    'July 2026',
    'August 2026',
    'September 2026',
    'October 2026',
    'November 2026',
    'December 2026',
  ];

  // ------------------------------------------
  // FETCH MEMBERS
  // ------------------------------------------

  const fetchMembers = async () => {
    try {
      const res = await api.get('/api/admin/members?status=active');

      setMembers(res.data);

      if (res.data.length > 0) {
        setPaymentForm((prev) => ({
          ...prev,
          member_id: prev.member_id || res.data[0].id,
        }));
      }
    } catch (err) {
      console.error('Failed to load members:', err);
    }
  };

  // ------------------------------------------
  // FETCH PAYMENTS
  // ------------------------------------------

  const fetchPayments = async () => {
    setLoading(true);

    try {
      const params = {};

      if (selectedMemberFilter) {
        params.member_id = selectedMemberFilter;
      }

      if (monthFilter) {
        params.month = monthFilter;
      }

      if (statusFilter) {
        params.status = statusFilter;
      }

      const res = await api.get('/api/payments/all', { params });

      setPayments(res.data);
    } catch (err) {
      console.error('Failed to load payments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMembers();
  }, []);

  useEffect(() => {
    fetchPayments();
  }, [selectedMemberFilter, monthFilter, statusFilter]);

  // ------------------------------------------
  // FORMAT CURRENCY
  // ------------------------------------------

  const formatAmount = (amount) => {
    return Number(amount || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  // ------------------------------------------
  // MEMBER-WISE SAVINGS
  // ------------------------------------------

  const getMemberPayments = (member) => {
    return payments.filter((payment) => {
      if (
        payment.member_id !== undefined &&
        payment.member_id !== null
      ) {
        return Number(payment.member_id) === Number(member.id);
      }

      return payment.member_name === member.full_name;
    });
  };

  const getVerifiedSavingsTotal = (memberPayments) => {
    return memberPayments
      .filter((payment) => payment.status === 'verified')
      .reduce(
        (total, payment) => total + Number(payment.amount || 0),
        0
      );
  };

  // ------------------------------------------
  // RECORD PAYMENT
  // ------------------------------------------

  const handleRecordPayment = async (e) => {
    e.preventDefault();

    try {
      const payload = {
        member_id: Number(paymentForm.member_id),
        amount: Number(paymentForm.amount),

        // Savings are not loan repayments.
        principal_portion: 0,
        interest_portion: 0,

        payment_date: paymentForm.payment_date,
        for_month_year: paymentForm.for_month_year,
        payment_mode: paymentForm.payment_mode,
        remarks: paymentForm.remarks,
        status: paymentForm.status,
      };

      const res = await api.post(
        '/api/payments/record',
        payload
      );

      alert(res.data.message || 'Payment recorded successfully');

      setAddModal(false);

      setPaymentForm((prev) => ({
        ...prev,
        amount: 5000,
        payment_date: new Date().toISOString().split('T')[0],
        remarks: '',
      }));

      await fetchPayments();
    } catch (err) {
      console.error(err);

      alert(
        err.response?.data?.detail ||
        'Failed to record payment'
      );
    }
  };

  // ------------------------------------------
  // UPDATE PAYMENT
  // ------------------------------------------

  const handleUpdatePayment = async (e) => {
    e.preventDefault();

    try {
      const payload = {
        amount: Number(editForm.amount),

        // Preserve existing database values.
        principal_portion: Number(
          editForm.principal_portion || 0
        ),

        interest_portion: Number(
          editForm.interest_portion || 0
        ),

        payment_date: editForm.payment_date,
        for_month_year: editForm.for_month_year,
        payment_mode: editForm.payment_mode,
        remarks: editForm.remarks,
        status: editForm.status,
      };

      const res = await api.put(
        `/api/payments/${editForm.id}`,
        payload
      );

      alert(res.data.message || 'Payment updated successfully');

      setEditModal(false);
      setEditForm(null);

      await fetchPayments();
    } catch (err) {
      console.error(err);

      alert(
        err.response?.data?.detail ||
        'Failed to update payment'
      );
    }
  };

  // ------------------------------------------
  // OPEN EDIT MODAL
  // ------------------------------------------

  const openEditModal = (payment) => {
    setEditForm({
      ...payment,
      amount: Number(payment.amount || 0),
      principal_portion: Number(
        payment.principal_portion || 0
      ),
      interest_portion: Number(
        payment.interest_portion || 0
      ),
    });

    setEditModal(true);
  };

  // ------------------------------------------
  // MAIN PAGE
  // ------------------------------------------

  return (
    <div className="space-y-6">

      {/* PAGE TITLE */}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">

        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <CreditCard className="w-6 h-6 text-blue-600" />

            <span>{t('nav.adminPayments')}</span>
          </h1>

          <p className="text-xs text-slate-500 mt-1">
            {lang === 'ta'
              ? 'உறுப்பினர்களின் மாதாந்திர பங்களிப்புகளை பதிவு செய்து ரசீதுகளை உருவாக்கவும்'
              : 'Record member monthly contributions, generate receipts, and manage transactions'}
          </p>
        </div>

        <button
          onClick={() => setAddModal(true)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          <span>{t('admin.recordPayment')}</span>
        </button>

      </div>

      {/* FILTER BAR */}

      <div className="kite-card p-4 flex flex-wrap items-center justify-between gap-3">

        <div className="flex flex-wrap items-center gap-3">

          {/* MEMBER FILTER */}

          <select
            value={selectedMemberFilter}
            onChange={(e) => {
              setSelectedMemberFilter(e.target.value);
              setExpandedMemberId(null);
            }}
            className="text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700"
          >
            <option value="">
              {lang === 'ta' ? 'அனைத்து உறுப்பினர்கள்' : 'All Members'}
            </option>

            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.full_name}
              </option>
            ))}
          </select>

          {/* MONTH FILTER */}

          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700"
          >
            <option value="">
              {t('history.allMonths')}
            </option>

            {months.map((month) => (
              <option key={month} value={month}>
                {month}
              </option>
            ))}
          </select>

          {/* STATUS FILTER */}

          <div className="flex items-center gap-1">

            <button
              onClick={() => setStatusFilter('')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                statusFilter === ''
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {lang === 'ta' ? 'அனைத்தும்' : 'All'}
            </button>

            <button
              onClick={() => setStatusFilter('verified')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                statusFilter === 'verified'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {t('history.verified')}
            </button>

            <button
              onClick={() => setStatusFilter('pending')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                statusFilter === 'pending'
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {t('history.pending')}
            </button>

          </div>

        </div>

        <span className="text-xs font-semibold text-slate-500">
          {payments.length}{' '}
          {lang === 'ta' ? 'பரிவர்த்தனைகள்' : 'transactions'}
        </span>

      </div>

      {/* MEMBER-WISE SAVINGS TABLE */}

      <div className="kite-card overflow-hidden">

        {loading ? (

          <div className="py-16 text-center text-slate-500 font-semibold text-xs">
            {lang === 'ta'
              ? 'சேமிப்பு விவரங்கள் பெறப்படுகின்றன...'
              : 'Loading savings records...'}
          </div>

        ) : members.length === 0 ? (

          <div className="py-16 text-center text-slate-400">
            {lang === 'ta'
              ? 'உறுப்பினர்கள் எவரும் இல்லை'
              : 'No members found.'}
          </div>

        ) : (

          <div className="overflow-x-auto">

            <table className="w-full text-left text-xs border-collapse">

              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                  <th className="py-3 px-4">
                    {lang === 'ta' ? 'உறுப்பினர் பெயர்' : 'Member Name'}
                  </th>

                  <th className="py-3 px-4 text-center">
                    {lang === 'ta' ? 'கட்டணங்கள்' : 'Payments'}
                  </th>

                  <th className="py-3 px-4 text-right">
                    {lang === 'ta'
                      ? 'மொத்த சரிபார்க்கப்பட்ட சேமிப்பு'
                      : 'Total Verified Savings'}
                  </th>

                  <th className="py-3 px-4 text-center">
                    {lang === 'ta' ? 'செயல்' : 'Action'}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">

                {members
                  .filter((member) =>
                    !selectedMemberFilter ||
                    Number(member.id) === Number(selectedMemberFilter)
                  )
                  .map((member) => {

                    const memberPayments = getMemberPayments(member);

                    const isExpanded =
                      Number(expandedMemberId) === Number(member.id);

                    const verifiedTotal =
                      getVerifiedSavingsTotal(memberPayments);

                    return (
                      <React.Fragment key={member.id}>

                        {/* MEMBER SUMMARY ROW */}

                        <tr className="hover:bg-blue-50/50 transition-colors">

                          <td className="py-4 px-4 font-bold text-slate-900">
                            {member.full_name}
                          </td>

                          <td className="py-4 px-4 text-center font-semibold text-slate-600">
                            {memberPayments.length}
                          </td>

                          <td className="py-4 px-4 text-right font-black text-emerald-700">
                            ₹ {formatAmount(verifiedTotal)}
                          </td>

                          <td className="py-4 px-4 text-center">

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedMemberId(
                                  isExpanded ? null : member.id
                                )
                              }
                              className={`px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                                isExpanded
                                  ? 'bg-slate-200 text-slate-700'
                                  : 'bg-blue-600 text-white hover:bg-blue-700'
                              }`}
                            >
                              {isExpanded ? (
                                <>
                                  {lang === 'ta'
                                    ? 'மறைக்கவும்'
                                    : 'Hide Savings'}
                                  <ChevronUp className="w-3 h-3 inline ml-1" />
                                </>
                              ) : (
                                <>
                                  {lang === 'ta'
                                    ? 'சேமிப்பைக் காண்க'
                                    : 'View Savings'}
                                  <ChevronDown className="w-3 h-3 inline ml-1" />
                                </>
                              )}
                            </button>

                          </td>

                        </tr>

                        {/* EXPANDED SAVINGS HISTORY */}

                        {isExpanded && (

                          <tr>
                            <td colSpan="4" className="p-4 bg-slate-50">

                              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">

                                {/* MEMBER TOTAL */}

                                <div className="p-4 border-b border-slate-200 flex flex-wrap justify-between gap-2">

                                  <div>
                                    <h3 className="font-bold text-slate-900 text-sm">
                                      {member.full_name} -{' '}
                                      {lang === 'ta'
                                        ? 'சேமிப்பு வரலாறு'
                                        : 'Savings History'}
                                    </h3>

                                    <p className="text-xs text-slate-500 mt-1">
                                      {lang === 'ta'
                                        ? 'அனைத்து மாதாந்திர சேமிப்பு பரிவர்த்தனைகள்'
                                        : 'All monthly savings transactions'}
                                    </p>
                                  </div>

                                  <div className="text-right">
                                    <p className="text-xs text-slate-500">
                                      {lang === 'ta'
                                        ? 'மொத்த சரிபார்க்கப்பட்ட சேமிப்பு'
                                        : 'Total Verified Savings'}
                                    </p>

                                    <p className="text-lg font-black text-emerald-700">
                                      ₹ {formatAmount(verifiedTotal)}
                                    </p>
                                  </div>

                                </div>

                                {/* PAYMENT HISTORY */}

                                {memberPayments.length === 0 ? (

                                  <div className="py-10 text-center text-sm text-slate-400">
                                    {lang === 'ta'
                                      ? 'இந்த உறுப்பினருக்கு சேமிப்பு பதிவுகள் இல்லை.'
                                      : 'No savings payments found for this member.'}
                                  </div>

                                ) : (

                                  <div className="overflow-x-auto">

                                    <table className="w-full text-left text-xs">

                                      <thead>
                                        <tr className="bg-slate-50 text-slate-500 uppercase">

                                          <th className="py-3 px-4">
                                            {t('history.receiptNo')}
                                          </th>

                                          <th className="py-3 px-4">
                                            {t('history.month')}
                                          </th>

                                          <th className="py-3 px-4">
                                            {t('history.date')}
                                          </th>

                                          <th className="py-3 px-4 text-right">
                                            {t('history.amount')}
                                          </th>

                                          <th className="py-3 px-4 text-center">
                                            {t('history.mode')}
                                          </th>

                                          <th className="py-3 px-4 text-center">
                                            {t('history.status')}
                                          </th>

                                          <th className="py-3 px-4 text-center">
                                            {lang === 'ta' ? 'செயல்கள்' : 'Actions'}
                                          </th>

                                        </tr>
                                      </thead>

                                      <tbody className="divide-y divide-slate-100">

                                        {[...memberPayments]
                                          .sort((a, b) =>
                                            new Date(b.payment_date) -
                                            new Date(a.payment_date)
                                          )
                                          .map((payment) => (

                                            <tr
                                              key={payment.id}
                                              className="hover:bg-slate-50"
                                            >

                                              <td className="py-3 px-4 font-mono font-bold text-blue-700">
                                                {payment.receipt_no}
                                              </td>

                                              <td className="py-3 px-4 font-semibold text-slate-800">
                                                {payment.for_month_year}
                                              </td>

                                              <td className="py-3 px-4 text-slate-600">
                                                {payment.payment_date}
                                              </td>

                                              <td className="py-3 px-4 text-right font-black text-slate-900">
                                                ₹ {formatAmount(payment.amount)}
                                              </td>

                                              <td className="py-3 px-4 text-center uppercase">
                                                {payment.payment_mode}
                                              </td>

                                              <td className="py-3 px-4 text-center">

                                                <span
                                                  className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                                                    payment.status === 'verified'
                                                      ? 'bg-emerald-50 text-emerald-700'
                                                      : payment.status === 'pending'
                                                      ? 'bg-amber-50 text-amber-700'
                                                      : 'bg-red-50 text-red-700'
                                                  }`}
                                                >
                                                  {payment.status}
                                                </span>

                                              </td>

                                              <td className="py-3 px-4">

                                                <div className="flex justify-center gap-2">

                                                  {/* PRINT RECEIPT */}

                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setSelectedReceipt(payment.receipt_no)
                                                    }
                                                    className="p-1.5 text-blue-700 hover:bg-blue-50 rounded-lg"
                                                    title="Print Receipt"
                                                  >
                                                    <Printer className="w-4 h-4" />
                                                  </button>

                                                  {/* EDIT PAYMENT */}

                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      openEditModal(payment)
                                                    }
                                                    className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-lg"
                                                    title="Edit Payment"
                                                  >
                                                    <Edit className="w-4 h-4" />
                                                  </button>

                                                </div>

                                              </td>

                                            </tr>

                                          ))}

                                      </tbody>

                                    </table>

                                  </div>

                                )}

                              </div>

                            </td>
                          </tr>

                        )}

                      </React.Fragment>
                    );
                  })}

              </tbody>

            </table>

          </div>

        )}

      </div>

      {/* ============================================
          RECORD PAYMENT MODAL
      ============================================ */}

      {addModal && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">

          <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-slate-200 my-8">

            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-4">

              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-blue-600" />
                <span>{t('admin.recordPayment')}</span>
              </h3>

              <button
                onClick={() => setAddModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>

            </div>

            <form
              onSubmit={handleRecordPayment}
              className="space-y-3"
            >

              {/* SELECT MEMBER */}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {lang === 'ta' ? 'உறுப்பினர் தேர்வு' : 'Select Member'} *
                </label>

                <select
                  value={paymentForm.member_id}
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      member_id: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                  required
                >
                  {members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.full_name}
                    </option>
                  ))}
                </select>
              </div>

              {/* AMOUNT AND MONTH */}

              <div className="grid grid-cols-2 gap-3">

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {lang === 'ta' ? 'செலுத்திய தொகை' : 'Amount Paid'} (₹) *
                  </label>

                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={paymentForm.amount}
                    onChange={(e) =>
                      setPaymentForm({
                        ...paymentForm,
                        amount: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-bold text-blue-700"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {lang === 'ta' ? 'மாதம்' : 'Month'} *
                  </label>

                  <select
                    value={paymentForm.for_month_year}
                    onChange={(e) =>
                      setPaymentForm({
                        ...paymentForm,
                        for_month_year: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                    required
                  >
                    {months.map((month) => (
                      <option key={month} value={month}>
                        {month}
                      </option>
                    ))}
                  </select>
                </div>

              </div>

              {/* DATE AND PAYMENT MODE */}

              <div className="grid grid-cols-2 gap-3">

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {lang === 'ta' ? 'தேதி' : 'Date'}
                  </label>

                  <input
                    type="date"
                    value={paymentForm.payment_date}
                    onChange={(e) =>
                      setPaymentForm({
                        ...paymentForm,
                        payment_date: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {lang === 'ta' ? 'கட்டண முறை' : 'Payment Mode'}
                  </label>

                  <select
                    value={paymentForm.payment_mode}
                    onChange={(e) =>
                      setPaymentForm({
                        ...paymentForm,
                        payment_mode: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs uppercase"
                  >
                    <option value="cash">Cash (ரொக்கம்)</option>
                    <option value="upi">UPI / GPay / PhonePe</option>
                    <option value="bank_transfer">
                      Bank Transfer (வங்கி பரிமாற்றம்)
                    </option>
                  </select>
                </div>

              </div>

              {/* REMARKS */}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {t('receipt.remarks')}
                </label>

                <input
                  type="text"
                  value={paymentForm.remarks}
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      remarks: e.target.value,
                    })
                  }
                  placeholder={
                    lang === 'ta'
                      ? 'குறிப்புகள் (விரும்பினால்)'
                      : 'Optional notes'
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
              </div>

              {/* BUTTONS */}

              <div className="flex gap-2 pt-4">

                <button
                  type="button"
                  onClick={() => setAddModal(false)}
                  className="flex-1 py-2.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-xl"
                >
                  {lang === 'ta' ? 'ரத்து' : 'Cancel'}
                </button>

                <button
                  type="submit"
                  className="flex-1 py-2.5 text-xs font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700"
                >
                  {t('admin.recordPayment')}
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

      {/* ============================================
          EDIT PAYMENT MODAL
      ============================================ */}

      {editModal && editForm && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">

          <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-slate-200 my-8">

            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-4">

              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Edit className="w-5 h-5 text-teal-600" />

                <span>
                  {lang === 'ta'
                    ? 'கட்டண விவரம் திருத்தம்'
                    : 'Edit Payment'}: {editForm.receipt_no}
                </span>
              </h3>

              <button
                onClick={() => {
                  setEditModal(false);
                  setEditForm(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>

            </div>

            <form
              onSubmit={handleUpdatePayment}
              className="space-y-3"
            >

              {/* AMOUNT */}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {lang === 'ta' ? 'செலுத்திய தொகை' : 'Amount Paid'} (₹)
                </label>

                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={editForm.amount}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      amount: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-bold"
                  required
                />
              </div>

              {/* STATUS AND PAYMENT MODE */}

              <div className="grid grid-cols-2 gap-3">

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {t('history.status')}
                  </label>

                  <select
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        status: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-bold"
                  >
                    <option value="verified">Verified (சரிபார்க்கப்பட்டது)</option>
                    <option value="pending">Pending (நிலுவை)</option>
                    <option value="rejected">Rejected (நிராகரிக்கப்பட்டது)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {t('history.mode')}
                  </label>

                  <select
                    value={editForm.payment_mode}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        payment_mode: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs uppercase"
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank_transfer">Bank Transfer</option>
                  </select>
                </div>

              </div>

              {/* BUTTONS */}

              <div className="flex gap-2 pt-4">

                <button
                  type="button"
                  onClick={() => {
                    setEditModal(false);
                    setEditForm(null);
                  }}
                  className="flex-1 py-2.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-xl"
                >
                  {lang === 'ta' ? 'ரத்து' : 'Cancel'}
                </button>

                <button
                  type="submit"
                  className="flex-1 py-2.5 text-xs font-bold text-white bg-teal-600 rounded-xl hover:bg-teal-700"
                >
                  {lang === 'ta' ? 'புதுப்பிக்கவும்' : 'Save Changes'}
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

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