
import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import api from '../../services/api';

export default function LoanManagement() {
  const { token } = useAuth();
  const { t } = useLanguage();

  const [loans, setLoans] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showDisburse, setShowDisburse] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [paymentType, setPaymentType] = useState('principal');

  const [selectedLoanId, setSelectedLoanId] = useState(null);
  const [editingLoan, setEditingLoan] = useState(null);
  const [msg, setMsg] = useState('');

  const today = new Date().toLocaleDateString('en-CA');

  const [disburseForm, setDisburseForm] = useState({
    member_id: '',
    loan_amount: '',
    reason: '',
    interest_rate_percent: '1.0',
    disbursement_date: today
  });

  const [paymentForm, setPaymentForm] = useState({
    loan_id: '',
    amount: '',
    payment_date: today,
    payment_mode: 'cash',
    remarks: ''
  });

  const [editForm, setEditForm] = useState({
    loan_amount: '',
    reason: '',
    interest_rate_percent: '',
    disbursement_date: ''
  });

  const headers = {
    Authorization: `Bearer ${token}`
  };

  // ---------------- FORMAT HELPERS ----------------

  const fmt = (value) =>
    `₹${Number(value || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;

  const fmtDate = (date) => {
    if (!date) return '—';

    const parts = String(date).split('-');

    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }

    return date;
  };

  const getPrincipal = (loan) =>
    Number(loan.outstanding_principal || 0);

  const getInterest = (loan) =>
    Number(loan.outstanding_interest || 0);

  const getTotalPayable = (loan) => {
    const principal = getPrincipal(loan);
    const interest = getInterest(loan);

    return Number(
      loan.total_payable ??
      loan.total_outstanding ??
      (principal + interest)
    );
  };

  const getPayments = (loan) =>
    Array.isArray(loan.payments) ? loan.payments : [];

  const verifiedPayments = (payments) =>
    payments.filter((payment) => payment.status === 'verified');

  // ---------------- LOAD DATA ----------------

  const fetchAll = useCallback(async () => {
    try {
      const [loanResponse, memberResponse] = await Promise.all([
        api.get('/api/loans/admin/all', {
          headers: { Authorization: `Bearer ${token}` }
        }),
        api.get('/api/admin/members', {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);

      const loanData = Array.isArray(loanResponse.data)
        ? loanResponse.data
        : [];

      const memberData = Array.isArray(memberResponse.data)
        ? memberResponse.data
        : [];

      setLoans(loanData);
      setMembers(memberData);

      return loanData;
    } catch (error) {
      console.error('Loan loading error:', error);

      setMsg(
        '❌ ' +
        (error.response?.data?.detail ||
          'Unable to load loan details')
      );

      return [];
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // ---------------- SUMMARY CALCULATIONS ----------------

  // Total principal currently pending from all loans.
  const totalPrincipal = loans.reduce(
    (sum, loan) => sum + getPrincipal(loan),
    0
  );

  // Total verified principal repayments.
  // Interest-only payments have amount = 0 and are excluded.
  const totalPrincipalCollected = loans.reduce(
    (sum, loan) => {
      const verified = verifiedPayments(getPayments(loan));

      const collected = verified.reduce(
        (paymentSum, payment) =>
          paymentSum + Number(payment.amount || 0),
        0
      );

      return sum + collected;
    },
    0
  );

  // Original total loan amount disbursed.
  const totalLoanDisbursed =
    totalPrincipal + totalPrincipalCollected;

  // ---------------- DISBURSE LOAN ----------------

  const handleDisburse = async (e) => {
    e.preventDefault();

    if (!disburseForm.member_id) {
      setMsg('❌ Please select a member.');
      return;
    }

    if (Number(disburseForm.loan_amount) <= 0) {
      setMsg('❌ Enter a valid loan amount.');
      return;
    }

    setSaving(true);

    try {
      const response = await api.post(
        '/api/loans/admin/disburse',
        {
          ...disburseForm,
          member_id: Number(disburseForm.member_id),
          loan_amount: Number(disburseForm.loan_amount),
          interest_rate_percent: Number(
            disburseForm.interest_rate_percent
          )
        },
        { headers }
      );

      setMsg('✅ ' + response.data.message);

      setShowDisburse(false);

      setDisburseForm({
        member_id: '',
        loan_amount: '',
        reason: '',
        interest_rate_percent: '1.0',
        disbursement_date: today
      });

      await fetchAll();
    } catch (error) {
      setMsg(
        '❌ ' +
        (error.response?.data?.detail ||
          'Unable to disburse loan')
      );
    } finally {
      setSaving(false);
    }
  };

  // ---------------- OPEN PAYMENT FORM ----------------

  const openPaymentForm = (type) => {
    setPaymentType(type);
    setShowPayment(true);
    setShowDisburse(false);
    setEditingLoan(null);
    setMsg('');

    setPaymentForm({
      loan_id: '',
      amount: '',
      payment_date: today,
      payment_mode: 'cash',
      remarks: ''
    });
  };

  // ---------------- RECORD PRINCIPAL PAYMENT ----------------

  const handleRecordPrincipalPayment = async (e) => {
    e.preventDefault();

    const amount = Number(paymentForm.amount);
    const loanId = Number(paymentForm.loan_id);

    const loan = loans.find(
      (item) => Number(item.id) === loanId
    );

    if (!loan) {
      setMsg('❌ Please select a valid loan.');
      return;
    }

    if (amount <= 0) {
      setMsg('❌ Enter a valid payment amount.');
      return;
    }

    if (amount > getPrincipal(loan)) {
      setMsg(
        `❌ Principal repayment cannot exceed ${fmt(
          getPrincipal(loan)
        )}.`
      );
      return;
    }

    setSaving(true);

    try {
      const response = await api.post(
        '/api/loans/admin/record-payment',
        {
          ...paymentForm,
          loan_id: loanId,
          amount
        },
        { headers }
      );

      setMsg(
        `✅ ${response.data.message || 'Payment recorded'} | ` +
        `Receipt: ${response.data.receipt_no || '—'} | ` +
        `Interest calculated: ${fmt(response.data.interest_portion)} | ` +
        `Principal balance: ${fmt(response.data.balance_after_payment)}`
      );

      setShowPayment(false);

      await fetchAll();

      setSelectedLoanId(loanId);
    } catch (error) {
      setMsg(
        '❌ ' +
        (error.response?.data?.detail ||
          'Unable to record principal payment')
      );
    } finally {
      setSaving(false);
    }
  };

  // ---------------- RECORD INTEREST-ONLY PAYMENT ----------------

  const handleRecordInterestPayment = async (e) => {
    e.preventDefault();

    const amount = Number(paymentForm.amount);
    const loanId = Number(paymentForm.loan_id);

    const loan = loans.find(
      (item) => Number(item.id) === loanId
    );

    if (!loan) {
      setMsg('❌ Please select a valid loan.');
      return;
    }

    if (amount <= 0) {
      setMsg('❌ Enter a valid interest payment amount.');
      return;
    }

    if (amount > getInterest(loan)) {
      setMsg(
        `❌ Interest payment cannot exceed ${fmt(
          getInterest(loan)
        )}.`
      );
      return;
    }

    setSaving(true);

    try {
      const response = await api.post(
        '/api/loans/admin/record-interest-payment',
        {
          ...paymentForm,
          loan_id: loanId,
          amount
        },
        { headers }
      );

      setMsg(
        `✅ ${response.data.message || 'Interest payment recorded'} | ` +
        `Receipt: ${response.data.receipt_no || '—'}`
      );

      setShowPayment(false);

      await fetchAll();

      setSelectedLoanId(loanId);
    } catch (error) {
      setMsg(
        '❌ ' +
        (error.response?.data?.detail ||
          'Unable to record interest payment')
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePaymentSubmit = (e) => {
    if (paymentType === 'principal') {
      return handleRecordPrincipalPayment(e);
    }

    return handleRecordInterestPayment(e);
  };

  // ---------------- EDIT LOAN ----------------

  const openEdit = (loan) => {
    setEditingLoan(loan.id);

    setEditForm({
      loan_amount: loan.loan_amount ?? '',
      reason: loan.reason ?? '',
      interest_rate_percent:
        loan.interest_rate_percent ?? '',
      disbursement_date: loan.disbursement_date || ''
    });

    setShowDisburse(false);
    setShowPayment(false);
    setMsg('');
  };

  const handleUpdateLoan = async (e) => {
    e.preventDefault();

    if (Number(editForm.loan_amount) <= 0) {
      setMsg('❌ Enter a valid loan amount.');
      return;
    }

    setSaving(true);

    try {
      const response = await api.put(
        `/api/loans/admin/${editingLoan}`,
        {
          loan_amount: Number(editForm.loan_amount),
          reason: editForm.reason,
          interest_rate_percent: Number(
            editForm.interest_rate_percent
          ),
          disbursement_date: editForm.disbursement_date
        },
        { headers }
      );

      setMsg('✅ ' + response.data.message);

      setEditingLoan(null);

      await fetchAll();
    } catch (error) {
      setMsg(
        '❌ ' +
        (error.response?.data?.detail ||
          'Unable to update loan')
      );
    } finally {
      setSaving(false);
    }
  };

  // ---------------- DELETE PAYMENT ----------------

  const handleDeletePayment = async (paymentId, loanId) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this loan payment? The loan balances will be recalculated.'
    );

    if (!confirmed) return;

    setSaving(true);

    try {
      const response = await api.delete(
        `/api/loans/admin/payments/${paymentId}`,
        { headers }
      );

      setMsg('✅ ' + response.data.message);

      await fetchAll();

      setSelectedLoanId(Number(loanId));
    } catch (error) {
      setMsg(
        '❌ ' +
        (error.response?.data?.detail ||
          'Unable to delete payment')
      );
    } finally {
      setSaving(false);
    }
  };

  // ---------------- OPEN DISBURSE FORM ----------------

  const openDisburseForm = () => {
    setShowDisburse(true);
    setShowPayment(false);
    setEditingLoan(null);
    setMsg('');
  };

  // ---------------- LOADING ----------------

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // ---------------- UI ----------------

  return (
    <div className="space-y-6">

      {/* HEADER */}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            📋 {t('nav.adminLoans')}
          </h1>

          <p className="text-sm text-slate-500 mt-1">
            Manage loan disbursements, principal repayments and interest payments.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => openPaymentForm('principal')}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold"
          >
            + Principal Repayment
          </button>

          <button
            onClick={() => openPaymentForm('interest')}
            className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg text-sm font-semibold"
          >
            + Interest Payment
          </button>

          <button
            onClick={openDisburseForm}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-semibold"
          >
            + {t('admin.disburseLoan')}
          </button>
        </div>
      </div>

      {/* MESSAGE */}

      {msg && (
        <div className="bg-blue-50 border border-blue-200 text-blue-700 rounded-lg p-3 text-sm flex justify-between gap-3">
          <span>{msg}</span>

          <button
            onClick={() => setMsg('')}
            className="font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* SUMMARY CARDS */}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <p className="text-sm text-slate-500">
            Total Outstanding Principal
          </p>

          <h2 className="text-xl font-bold text-red-600 mt-2">
            {fmt(totalPrincipal)}
          </h2>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <p className="text-sm text-slate-500">
            Total Loan Principal Collected
          </p>

          <h2 className="text-xl font-bold text-blue-700 mt-2">
            {fmt(totalPrincipalCollected)}
          </h2>
        </div>

        <div className="bg-white border border-emerald-200 rounded-xl p-5 shadow-sm">
          <p className="text-sm text-slate-500">
            Total Loan Amount Disbursed
          </p>

          <h2 className="text-xl font-bold text-emerald-700 mt-2">
            {fmt(totalLoanDisbursed)}
          </h2>

          <p className="text-xs text-slate-400 mt-1">
            Outstanding Principal + Principal Collected
          </p>
        </div>

      </div>

      {/* DISBURSE FORM */}

      {showDisburse && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">

          <h2 className="text-lg font-bold text-slate-800 mb-4">
            🏦 {t('admin.disburseLoan')}
          </h2>

          <form
            onSubmit={handleDisburse}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <div>
              <label className="block text-sm font-medium mb-1">
                Member
              </label>

              <select
                value={disburseForm.member_id}
                onChange={(e) =>
                  setDisburseForm({
                    ...disburseForm,
                    member_id: e.target.value
                  })
                }
                className="w-full border rounded-lg p-2 text-sm"
                required
              >
                <option value="">-- Select Member --</option>

                {members
                  .filter((member) => member.status === 'active')
                  .map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.full_name} (#{member.id})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Loan Amount (₹)
              </label>

              <input
                type="number"
                min="0.01"
                step="0.01"
                value={disburseForm.loan_amount}
                onChange={(e) =>
                  setDisburseForm({
                    ...disburseForm,
                    loan_amount: e.target.value
                  })
                }
                className="w-full border rounded-lg p-2 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Reason
              </label>

              <input
                type="text"
                value={disburseForm.reason}
                onChange={(e) =>
                  setDisburseForm({
                    ...disburseForm,
                    reason: e.target.value
                  })
                }
                className="w-full border rounded-lg p-2 text-sm"
                placeholder="Medical, Education, Business..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Interest Rate (%)
              </label>

              <input
                type="number"
                min="0"
                step="0.01"
                value={disburseForm.interest_rate_percent}
                onChange={(e) =>
                  setDisburseForm({
                    ...disburseForm,
                    interest_rate_percent: e.target.value
                  })
                }
                className="w-full border rounded-lg p-2 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Disbursement Date
              </label>

              <input
                type="date"
                value={disburseForm.disbursement_date}
                onChange={(e) =>
                  setDisburseForm({
                    ...disburseForm,
                    disbursement_date: e.target.value
                  })
                }
                className="w-full border rounded-lg p-2 text-sm"
                required
              />

              <p className="text-xs text-slate-400 mt-1">
                Initial due date is 30 days after disbursement.
              </p>
            </div>

            <div className="sm:col-span-2 flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-5 py-2 rounded-lg"
              >
                {saving ? 'Saving...' : 'Disburse Loan'}
              </button>

              <button
                type="button"
                onClick={() => setShowDisburse(false)}
                className="bg-slate-100 px-5 py-2 rounded-lg"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PAYMENT FORM */}

      {showPayment && (
        <div className="bg-white rounded-2xl border border-blue-200 shadow-sm p-6">

          <h2 className="text-lg font-bold text-slate-800 mb-2">
            💳 {paymentType === 'principal'
              ? 'Record Principal Repayment'
              : 'Record Interest Payment'}
          </h2>

          <p className="text-sm text-slate-500 mb-4">
            {paymentType === 'principal'
              ? 'The full payment reduces principal. Calculated interest is tracked separately.'
              : 'This payment reduces outstanding interest only. It does not reduce principal.'}
          </p>

          <form
            onSubmit={handlePaymentSubmit}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >

            <div>
              <label className="block text-sm font-medium mb-1">
                Select Loan
              </label>

              <select
                value={paymentForm.loan_id}
                onChange={(e) =>
                  setPaymentForm({
                    ...paymentForm,
                    loan_id: e.target.value
                  })
                }
                className="w-full border rounded-lg p-2 text-sm"
                required
              >
                <option value="">-- Select Loan --</option>

                {loans
                  .filter((loan) =>
                    loan.status === 'active' &&
                    (paymentType === 'principal'
                      ? getPrincipal(loan) > 0
                      : getInterest(loan) > 0)
                  )
                  .map((loan) => (
                    <option key={loan.id} value={loan.id}>
                      Loan #{loan.id} — {loan.member_name} —
                      {paymentType === 'principal'
                        ? ` Principal: ${fmt(getPrincipal(loan))}`
                        : ` Interest: ${fmt(getInterest(loan))}`}
                    </option>
                  ))}
              </select>
            </div>

            {paymentForm.loan_id && (() => {
              const selectedLoan = loans.find(
                (loan) =>
                  Number(loan.id) === Number(paymentForm.loan_id)
              );

              if (!selectedLoan) return null;

              return (
                <div className="sm:col-span-2 bg-slate-50 border rounded-lg p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <p className="text-xs text-slate-500">
                        Outstanding Principal
                      </p>
                      <p className="font-bold text-red-600">
                        {fmt(getPrincipal(selectedLoan))}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">
                        Outstanding Interest
                      </p>
                      <p className="font-bold text-orange-600">
                        {fmt(getInterest(selectedLoan))}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">
                        Total Payable
                      </p>
                      <p className="font-bold text-emerald-700">
                        {fmt(getTotalPayable(selectedLoan))}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()}

            <div>
              <label className="block text-sm font-medium mb-1">
                {paymentType === 'principal'
                  ? 'Principal Repayment Amount (₹)'
                  : 'Interest Payment Amount (₹)'}
              </label>

              <input
                type="number"
                min="0.01"
                step="0.01"
                value={paymentForm.amount}
                onChange={(e) =>
                  setPaymentForm({
                    ...paymentForm,
                    amount: e.target.value
                  })
                }
                className="w-full border rounded-lg p-2 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Payment Date
              </label>

              <input
                type="date"
                value={paymentForm.payment_date}
                onChange={(e) =>
                  setPaymentForm({
                    ...paymentForm,
                    payment_date: e.target.value
                  })
                }
                className="w-full border rounded-lg p-2 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Payment Mode
              </label>

              <select
                value={paymentForm.payment_mode}
                onChange={(e) =>
                  setPaymentForm({
                    ...paymentForm,
                    payment_mode: e.target.value
                  })
                }
                className="w-full border rounded-lg p-2 text-sm"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Remarks
              </label>

              <input
                type="text"
                value={paymentForm.remarks}
                onChange={(e) =>
                  setPaymentForm({
                    ...paymentForm,
                    remarks: e.target.value
                  })
                }
                className="w-full border rounded-lg p-2 text-sm"
                placeholder="Optional remarks"
              />
            </div>

            <div className="sm:col-span-2 flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className={`disabled:opacity-50 text-white px-5 py-2 rounded-lg ${
                  paymentType === 'principal'
                    ? 'bg-blue-600 hover:bg-blue-700'
                    : 'bg-orange-500 hover:bg-orange-600'
                }`}
              >
                {saving
                  ? 'Recording...'
                  : paymentType === 'principal'
                  ? 'Record Principal Payment'
                  : 'Record Interest Payment'}
              </button>

              <button
                type="button"
                onClick={() => setShowPayment(false)}
                className="bg-slate-100 px-5 py-2 rounded-lg"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT LOAN FORM */}

      {editingLoan !== null && (
        <div className="bg-white rounded-2xl border border-amber-200 shadow-sm p-6">

          <h2 className="text-lg font-bold text-slate-800 mb-4">
            ✏️ Edit Loan #{editingLoan}
          </h2>

          <form
            onSubmit={handleUpdateLoan}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <div>
              <label className="block text-sm font-medium mb-1">
                Loan Amount (₹)
              </label>

              <input
                type="number"
                min="0.01"
                step="0.01"
                value={editForm.loan_amount}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    loan_amount: e.target.value
                  })
                }
                className="w-full border rounded-lg p-2 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Interest Rate (%)
              </label>

              <input
                type="number"
                min="0"
                step="0.01"
                value={editForm.interest_rate_percent}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    interest_rate_percent: e.target.value
                  })
                }
                className="w-full border rounded-lg p-2 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Reason
              </label>

              <input
                type="text"
                value={editForm.reason}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    reason: e.target.value
                  })
                }
                className="w-full border rounded-lg p-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Disbursement Date
              </label>

              <input
                type="date"
                value={editForm.disbursement_date}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    disbursement_date: e.target.value
                  })
                }
                className="w-full border rounded-lg p-2 text-sm"
                required
              />
            </div>

            <div className="sm:col-span-2 flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white px-5 py-2 rounded-lg"
              >
                {saving ? 'Updating...' : 'Save Changes'}
              </button>

              <button
                type="button"
                onClick={() => setEditingLoan(null)}
                className="bg-slate-100 px-5 py-2 rounded-lg"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ALL LOANS TABLE */}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">

        <div className="p-5 border-b border-slate-100 flex justify-between items-center flex-wrap gap-2">
          <h2 className="font-bold text-slate-800">
            All Loans ({loans.length})
          </h2>

          <button
            onClick={fetchAll}
            className="text-blue-600 hover:underline text-xs font-semibold"
          >
            ↻ Refresh
          </button>
        </div>

        {loans.length === 0 ? (
          <p className="text-center text-slate-400 py-8">
            {t('loans.noLoans')}
          </p>
        ) : (

          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[900px]">

              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-left">Member</th>
                  <th className="px-4 py-3 text-left">Reason</th>
                  <th className="px-4 py-3 text-right">Loan Amount</th>
                  <th className="px-4 py-3 text-right">Rate</th>
                  <th className="px-4 py-3 text-right">Outstanding Principal</th>
                  <th className="px-4 py-3 text-left">Next Due</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-center">Payments</th>
                  <th className="px-4 py-3 text-center">Edit</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {[...loans]
                  .sort((a, b) => {
                    const order = {
                      active: 1,
                      pending: 2,
                      closed: 3
                    };

                    return (order[a.status?.toLowerCase()] ?? 4) -
                          (order[b.status?.toLowerCase()] ?? 4);
                  })
                  .map((loan) => {
                  const payments = getPayments(loan);
                  const isExpanded =
                    Number(selectedLoanId) === Number(loan.id);

                  const verified = verifiedPayments(payments);

                  return (
                    <React.Fragment key={loan.id}>
                      <tr className="hover:bg-slate-50">

                        <td className="px-4 py-3 font-semibold">
                          {loan.member_name}

                          <span className="block text-xs text-slate-400">
                            Member #{loan.member_id}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-slate-500">
                          {loan.reason || '—'}
                        </td>

                        <td className="px-4 py-3 text-right font-semibold text-blue-700">
                          {fmt(loan.loan_amount)}
                        </td>

                        <td className="px-4 py-3 text-right">
                          {loan.interest_rate_percent}%
                        </td>

                        <td className="px-4 py-3 text-right font-bold text-red-600">
                          {fmt(getPrincipal(loan))}
                        </td>

                        <td className="px-4 py-3">
                          {fmtDate(loan.next_due_date)}
                        </td>

                        <td className="px-4 py-3 text-center">
                          <span
                            className={`px-2 py-1 rounded-full text-xs font-semibold ${
                              loan.status === 'active'
                                ? 'bg-green-100 text-green-700'
                                : loan.status === 'pending'
                                ? 'bg-yellow-100 text-yellow-700'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {loan.status}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() =>
                              setSelectedLoanId(
                                isExpanded ? null : Number(loan.id)
                              )
                            }
                            className="text-blue-600 hover:underline text-xs font-semibold"
                          >
                            {isExpanded
                              ? 'Hide Payments'
                              : `View (${payments.length})`}
                          </button>
                        </td>

                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => openEdit(loan)}
                            className="bg-amber-100 hover:bg-amber-200 text-amber-700 px-3 py-1 rounded-lg text-xs font-semibold"
                          >
                            ✏️ Edit
                          </button>
                        </td>
                      </tr>

                      {/* PAYMENT HISTORY */}

                      {isExpanded && (
                        <tr>
                          <td colSpan={9} className="bg-blue-50 px-4 py-4">

                            <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                              <div>
                                <h3 className="font-bold text-slate-700">
                                  Payment Details — Loan #{loan.id}
                                </h3>

                                <p className="text-xs text-slate-500 mt-1">
                                  Principal and interest are tracked separately.
                                  Interest-only payments do not reduce principal.
                                </p>
                              </div>

                              <span className="text-xs text-slate-500">
                                {payments.length} payment(s)
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                              <div className="bg-white rounded-lg p-3">
                                <p className="text-xs text-slate-500">
                                  Principal Remaining
                                </p>
                                <p className="font-bold text-red-600">
                                  {fmt(getPrincipal(loan))}
                                </p>
                              </div>

                              <div className="bg-white rounded-lg p-3">
                                <p className="text-xs text-slate-500">
                                  Interest Remaining
                                </p>
                                <p className="font-bold text-orange-600">
                                  {fmt(getInterest(loan))}
                                </p>
                              </div>

                              <div className="bg-white rounded-lg p-3">
                                <p className="text-xs text-slate-500">
                                  Total Payable
                                </p>
                                <p className="font-bold text-emerald-700">
                                  {fmt(getTotalPayable(loan))}
                                </p>
                              </div>
                            </div>

                            {payments.length === 0 ? (
                              <p className="text-sm text-slate-500">
                                No payments recorded for this loan.
                              </p>
                            ) : (

                              <div className="overflow-x-auto">
                                <table className="w-full text-xs min-w-[1050px]">

                                  <thead>
                                    <tr className="text-slate-600 border-b border-blue-200">
                                      <th className="text-left py-2 px-3">Date</th>
                                      <th className="text-left py-2 px-3">Receipt</th>
                                      <th className="text-right py-2 px-3">Principal Paid</th>
                                      <th className="text-right py-2 px-3">Interest Calculated</th>
                                      <th className="text-right py-2 px-3">Interest Paid</th>
                                      <th className="text-right py-2 px-3">Principal Balance</th>
                                      <th className="text-center py-2 px-3">Mode</th>
                                      <th className="text-center py-2 px-3">Status</th>
                                      <th className="text-center py-2 px-3">Delete</th>
                                    </tr>
                                  </thead>

                                  <tbody>
                                    {payments.map((payment) => {
                                      const isInterestOnly =
                                        Number(payment.amount || 0) === 0 &&
                                        Number(payment.interest_paid || 0) > 0;

                                      return (
                                        <tr
                                          key={payment.id}
                                          className="border-b border-blue-100 hover:bg-blue-100/50"
                                        >
                                          <td className="py-3 px-3">
                                            {fmtDate(payment.payment_date)}
                                          </td>

                                          <td className="py-3 px-3 font-mono">
                                            {payment.receipt_no || '—'}
                                          </td>

                                          <td className="py-3 px-3 text-right font-bold text-blue-700">
                                            {fmt(payment.amount)}
                                            {isInterestOnly && (
                                              <span className="block text-orange-600 font-normal">
                                                Interest-only
                                              </span>
                                            )}
                                          </td>

                                          <td className="py-3 px-3 text-right font-semibold text-orange-600">
                                            {fmt(payment.interest_portion)}
                                          </td>

                                          <td className="py-3 px-3 text-right font-semibold text-green-700">
                                            {fmt(payment.interest_paid)}
                                          </td>

                                          <td className="py-3 px-3 text-right font-bold text-red-600">
                                            {fmt(
                                              payment.balance_after_payment ??
                                              payment.principal_balance_after_payment
                                            )}
                                          </td>

                                          <td className="py-3 px-3 text-center capitalize">
                                            {payment.payment_mode || '—'}
                                          </td>

                                          <td className="py-3 px-3 text-center">
                                            <span
                                              className={`px-2 py-1 rounded-full text-xs ${
                                                payment.status === 'verified'
                                                  ? 'bg-green-100 text-green-700'
                                                  : payment.status === 'pending'
                                                  ? 'bg-yellow-100 text-yellow-700'
                                                  : 'bg-red-100 text-red-700'
                                              }`}
                                            >
                                              {payment.status || '—'}
                                            </span>
                                          </td>

                                          <td className="py-3 px-3 text-center">
                                            <button
                                              disabled={saving}
                                              onClick={() =>
                                                handleDeletePayment(
                                                  payment.id,
                                                  loan.id
                                                )
                                              }
                                              className="bg-red-500 hover:bg-red-600 disabled:opacity-50 text-white px-2 py-1 rounded"
                                              title="Delete payment"
                                            >
                                              🗑
                                            </button>
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>

                                  <tfoot>
                                    <tr className="bg-blue-100 font-bold">
                                      <td colSpan={2} className="py-3 px-3">
                                        Verified Total
                                      </td>

                                      <td className="py-3 px-3 text-right text-blue-700">
                                        {fmt(
                                          verified.reduce(
                                            (sum, payment) =>
                                              sum + Number(payment.amount || 0),
                                            0
                                          )
                                        )}
                                      </td>

                                      <td className="py-3 px-3 text-right text-orange-600">
                                        {fmt(
                                          verified.reduce(
                                            (sum, payment) =>
                                              sum + Number(payment.interest_portion || 0),
                                            0
                                          )
                                        )}
                                      </td>

                                      <td className="py-3 px-3 text-right text-green-700">
                                        {fmt(
                                          verified.reduce(
                                            (sum, payment) =>
                                              sum + Number(payment.interest_paid || 0),
                                            0
                                          )
                                        )}
                                      </td>

                                      <td colSpan={4}></td>
                                    </tr>
                                  </tfoot>

                                </table>
                              </div>
                            )}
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
    </div>
  );
}
