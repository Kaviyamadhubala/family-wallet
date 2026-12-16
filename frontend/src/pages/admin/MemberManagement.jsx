
import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  UserPlus,
  Edit,
  KeyRound,
  FileSpreadsheet,
  Eye,
  X,
  Trash2,
} from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

const formatMoney = (value) =>
  Number(value || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  });

function getOutstandingPrincipal(member) {
  const financial = member.financial || {};

  // Never use total_balance here because it may include interest.
  if (financial.outstanding_principal !== undefined &&
      financial.outstanding_principal !== null) {
    return Number(financial.outstanding_principal) || 0;
  }

  // If the API provides individual loan records, calculate
  // outstanding principal from those records.
  if (Array.isArray(member.loans)) {
    return member.loans.reduce((total, loan) => {
      if (loan.status !== 'active') return total;
      return total + Number(loan.outstanding_principal || 0);
    }, 0);
  }

  return 0;
}

export default function MemberManagement() {
  const { lang, t } = useLanguage();

  const [members, setMembers] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  // Modals
  const [addModal, setAddModal] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [dossierModal, setDossierModal] = useState(null);
  const [resetModal, setResetModal] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  // Form states
  const [newMemberData, setNewMemberData] = useState({
    username: '',
    mobile_number: '',
    full_name: '',
    relation_name: '',
    address: '',
    original_principal: 50000,
    monthly_installment: 5000,
    interest_rate_percent: 1.5,
  });

  const [editData, setEditData] = useState(null);

  const fetchMembers = async () => {
    setLoading(true);

    try {
      const params = {};

      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;

      const res = await api.get('/api/admin/members', { params });
      setMembers(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to load members:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMembers();
  }, [search, statusFilter]);

  const handleApprove = async (userId) => {
    const confirmMsg = lang === 'ta'
      ? 'இந்த உறுப்பினரை அங்கீகரிக்க விரும்புகிறீர்களா?'
      : 'Approve this member?';

    if (!window.confirm(confirmMsg)) return;

    try {
      await api.post(`/api/admin/members/approve/${userId}`);
      fetchMembers();
    } catch (err) {
      alert(err.response?.data?.detail || 'Approval failed');
    }
  };

  const handleReject = async (userId) => {
    const confirmMsg = lang === 'ta'
      ? 'இந்த பதிவை நிராகரிக்க விரும்புகிறீர்களா?'
      : 'Reject this registration?';

    if (!window.confirm(confirmMsg)) return;

    try {
      await api.post(`/api/admin/members/reject/${userId}`);
      fetchMembers();
    } catch (err) {
      alert(err.response?.data?.detail || 'Rejection failed');
    }
  };

  const handleDeleteMember = async (memberId, memberName) => {
    const confirmMsg = lang === 'ta'
      ? `'${memberName}' உறுப்பினரை செயலிழக்கச் செய்ய விரும்புகிறீர்களா? அவர்களின் சேமிப்பு மற்றும் கடன் வரலாறு பாதுகாக்கப்படும்.`
      : `Deactivate '${memberName}'? Their savings and loan history will be preserved.`;

    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await api.put(
        `/api/admin/members/${memberId}`,
        { is_active: false }
      );

      alert(
        res.data.message ||
        (lang === 'ta'
          ? 'உறுப்பினர் செயலிழக்கப்பட்டார்'
          : 'Member deactivated')
      );

      fetchMembers();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to deactivate member');
    }
  };

  const handleClearDemoMembers = async () => {
    const confirmMsg = lang === 'ta'
      ? 'மாதிரி உறுப்பினர்களை நீக்க விரும்புகிறீர்களா?'
      : 'Are you sure you want to delete all demo members?';

    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await api.post('/api/admin/members/clear-demo');
      alert(res.data.message);
      fetchMembers();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to clear demo members');
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();

    try {
      await api.post('/api/admin/members/create', newMemberData);

      setAddModal(false);

      setNewMemberData({
        username: '',
        mobile_number: '',
        full_name: '',
        relation_name: '',
        address: '',
        original_principal: 50000,
        monthly_installment: 5000,
        interest_rate_percent: 1.5,
      });

      fetchMembers();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to create member');
    }
  };

  const handleEditMember = async (e) => {
    e.preventDefault();

    try {
      await api.put(`/api/admin/members/${editData.id}`, {
        full_name: editData.full_name,
        relation_name: editData.relation_name,
        address: editData.address,
        mobile_number: editData.mobile_number,
        is_active: editData.is_active,
      });

      if (editData.financial) {
        await api.put(
          `/api/admin/members/${editData.id}/financial-account`,
          {
            original_principal: editData.financial.original_principal,
            monthly_installment: editData.financial.monthly_installment,
            interest_rate_percent:
              editData.financial.interest_rate_percent,
          }
        );
      }

      setEditModal(false);
      setEditData(null);
      fetchMembers();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update member');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();

    if (!newPassword || newPassword.length < 6) {
      alert('Password must be at least 6 characters');
      return;
    }

    try {
      await api.post('/api/admin/members/reset-password', {
        user_id: resetModal.user_id,
        new_password: newPassword,
      });

      alert(
        lang === 'ta'
          ? 'கடவுச்சொல் மாற்றப்பட்டது!'
          : 'Password reset successfully!'
      );

      setResetModal(null);
      setNewPassword('');
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to reset password');
    }
  };

  const viewDossier = async (memberId) => {
    try {
      const res = await api.get(`/api/admin/members/${memberId}`);
      setDossierModal(res.data);
    } catch (err) {
      console.error('Failed to load member details:', err);
      alert(err.response?.data?.detail || 'Unable to load member details');
    }
  };

  const exportExcel = () => {
    window.open(
      'http://localhost:8000/api/admin/export/members-excel',
      '_blank'
    );
  };

  return (
    <div className="space-y-6">

      {/* TITLE AND ACTIONS */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <Users className="w-6 h-6 text-teal-600" />
            <span>{t('admin.memberList')}</span>
          </h1>

          <p className="text-xs text-slate-500 mt-1">
            {lang === 'ta'
              ? 'உறுப்பினர்கள் ஒப்புதல், புதிய சேர்க்கை, கடன் விவரங்கள் மற்றும் நிர்வகிப்பு'
              : 'Approve registrations, edit member profiles, adjust loans, and reset passwords'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleClearDemoMembers}
            className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold flex items-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" />
            {lang === 'ta' ? 'மாதிரி உறுப்பினர்களை நீக்கு' : 'Clear Demo'}
          </button>

          <button
            onClick={exportExcel}
            className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {t('admin.exportExcel')}
          </button>

          <button
            onClick={() => setAddModal(true)}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
          >
            <UserPlus className="w-4 h-4" />
            {t('admin.addMember')}
          </button>
        </div>
      </div>

      {/* SEARCH AND FILTERS */}
      <div className="kite-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 max-w-lg">
          <div className="relative flex-1 min-w-[200px]">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                lang === 'ta'
                  ? 'பெயர் அல்லது கைபேசி மூலம் தேடுக...'
                  : 'Search by name or mobile...'
              }
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:border-blue-600 outline-none"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>

          <div className="flex items-center gap-1">
            {[
              { value: '', en: 'All', ta: 'அனைத்தும்' },
              { value: 'active', en: 'Active', ta: 'செயலில் உள்ளோர்' },
              { value: 'pending', en: 'Pending', ta: 'ஒப்புதல் நிலுவை' },
            ].map((filter) => (
              <button
                key={filter.value}
                onClick={() => setStatusFilter(filter.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  statusFilter === filter.value
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {lang === 'ta' ? filter.ta : filter.en}
              </button>
            ))}
          </div>
        </div>

        <span className="text-xs text-slate-500 font-semibold">
          {members.length} {lang === 'ta' ? 'உறுப்பினர்கள்' : 'members'}
        </span>
      </div>

      {/* MEMBERS TABLE */}
      <div className="kite-card overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-slate-500 font-semibold text-xs">
            {lang === 'ta'
              ? 'உறுப்பினர்கள் விவரங்கள் பெறப்படுகின்றன...'
              : 'Loading members...'}
          </div>
        ) : members.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Users className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="text-sm font-semibold text-slate-600">
              {lang === 'ta'
                ? 'உறுப்பினர்கள் யாரும் கிடைக்கவில்லை'
                : 'No members found'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                  <th className="py-3 px-4">{t('dashboard.memberName')}</th>
                  <th className="py-3 px-4">{t('auth.mobileNumber')}</th>

                  {/* UPDATED COLUMN LABEL */}
                  <th className="py-3 px-4 text-right">
                    {lang === 'ta' ? 'கடன்' : 'Loan'}
                  </th>

                  <th className="py-3 px-4 text-right">
                    {t('financial.monthlyDue')}
                  </th>

                  <th className="py-3 px-4 text-right">
                    {lang === 'ta'
                      ? 'நிலுவை அசல் தொகை'
                      : 'Outstanding Principal'}
                  </th>

                  <th className="py-3 px-4 text-center">
                    {t('history.status')}
                  </th>

                  <th className="py-3 px-4 text-right">
                    {lang === 'ta' ? 'செயல்பாடுகள்' : 'Actions'}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {members.map((m) => (
                  <tr
                    key={m.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900">
                        {m.full_name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        @{m.username}
                        {m.relation_name ? ` • ${m.relation_name}` : ''}
                      </p>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-slate-700">
                      {m.mobile_number}
                    </td>

                    <td className="py-3.5 px-4 text-right font-semibold text-slate-800">
                      ₹ {formatMoney(m.financial?.original_principal)}
                    </td>

                    <td className="py-3.5 px-4 text-right font-semibold text-blue-700">
                      ₹ {formatMoney(m.financial?.monthly_installment)}
                    </td>

                    {/* PRINCIPAL ONLY — EXCLUDES INTEREST */}
                    <td className="py-3.5 px-4 text-right font-bold text-rose-700">
                      ₹ {formatMoney(getOutstandingPrincipal(m))}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      {m.status === 'active' ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {lang === 'ta' ? 'செயலில்' : 'Active'}
                        </span>
                      ) : m.status === 'pending' ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          {lang === 'ta' ? 'ஒப்புதல் நிலுவை' : 'Pending'}
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600">
                          {m.status}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {m.status === 'pending' && (
                          <>
                            <button
                              onClick={() => handleApprove(m.user_id)}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs"
                            >
                              {t('admin.approve')}
                            </button>

                            <button
                              onClick={() => handleReject(m.user_id)}
                              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold text-xs"
                            >
                              {t('admin.reject')}
                            </button>
                          </>
                        )}

                        <button
                          onClick={() => viewDossier(m.id)}
                          className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg"
                          title="View Financial Dossier"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => {
                            setEditData(JSON.parse(JSON.stringify(m)));
                            setEditModal(true);
                          }}
                          className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-lg"
                          title={t('admin.editMember')}
                        >
                          <Edit className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => setResetModal(m)}
                          className="p-1.5 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-lg"
                          title="Reset Password"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => handleDeleteMember(m.id, m.full_name)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                          title={
                            lang === 'ta'
                              ? 'உறுப்பினரை செயலிழக்கச் செய்'
                              : 'Deactivate Member'
                          }
                        >
                          <Trash2 className="w-4 h-4" />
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

      {/* ADD MEMBER MODAL */}
      {addModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-slate-200 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-4">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-blue-600" />
                {t('admin.addMember')}
              </h3>

              <button
                onClick={() => setAddModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddMember} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {t('auth.fullName')} *
                </label>
                <input
                  type="text"
                  value={newMemberData.full_name}
                  onChange={(e) =>
                    setNewMemberData({
                      ...newMemberData,
                      full_name: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {t('auth.username')} *
                  </label>
                  <input
                    type="text"
                    value={newMemberData.username}
                    onChange={(e) =>
                      setNewMemberData({
                        ...newMemberData,
                        username: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {t('auth.mobileNumber')} *
                  </label>
                  <input
                    type="tel"
                    value={newMemberData.mobile_number}
                    onChange={(e) =>
                      setNewMemberData({
                        ...newMemberData,
                        mobile_number: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {t('auth.relationName')}
                </label>
                <input
                  type="text"
                  value={newMemberData.relation_name}
                  onChange={(e) =>
                    setNewMemberData({
                      ...newMemberData,
                      relation_name: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {lang === 'ta' ? 'கடன் (₹)' : 'Loan (₹)'}
                  </label>
                  <input
                    type="number"
                    value={newMemberData.original_principal}
                    onChange={(e) =>
                      setNewMemberData({
                        ...newMemberData,
                        original_principal: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {lang === 'ta' ? 'மாத தவணை (₹)' : 'Monthly Due'}
                  </label>
                  <input
                    type="number"
                    value={newMemberData.monthly_installment}
                    onChange={(e) =>
                      setNewMemberData({
                        ...newMemberData,
                        monthly_installment: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {lang === 'ta' ? 'வட்டி %' : 'Rate %'}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={newMemberData.interest_rate_percent}
                    onChange={(e) =>
                      setNewMemberData({
                        ...newMemberData,
                        interest_rate_percent:
                          parseFloat(e.target.value) || 1.5,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                    required
                  />
                </div>
              </div>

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
                  {t('admin.addMember')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT MEMBER MODAL */}
      {editModal && editData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-slate-200 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-4">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Edit className="w-5 h-5 text-teal-600" />
                {t('admin.editMember')}: {editData.full_name}
              </h3>

              <button
                onClick={() => setEditModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditMember} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {t('auth.fullName')}
                </label>
                <input
                  type="text"
                  value={editData.full_name}
                  onChange={(e) =>
                    setEditData({
                      ...editData,
                      full_name: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {t('auth.mobileNumber')}
                </label>
                <input
                  type="tel"
                  value={editData.mobile_number}
                  onChange={(e) =>
                    setEditData({
                      ...editData,
                      mobile_number: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {t('auth.relationName')}
                </label>
                <input
                  type="text"
                  value={editData.relation_name || ''}
                  onChange={(e) =>
                    setEditData({
                      ...editData,
                      relation_name: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
              </div>

              {editData.financial && (
                <div className="grid grid-cols-3 gap-3 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {lang === 'ta' ? 'கடன் (₹)' : 'Loan (₹)'}
                    </label>
                    <input
                      type="number"
                      value={editData.financial.original_principal ?? 0}
                      onChange={(e) =>
                        setEditData({
                          ...editData,
                          financial: {
                            ...editData.financial,
                            original_principal:
                              parseFloat(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {lang === 'ta' ? 'மாத தவணை (₹)' : 'Monthly Due'}
                    </label>
                    <input
                      type="number"
                      value={editData.financial.monthly_installment ?? 0}
                      onChange={(e) =>
                        setEditData({
                          ...editData,
                          financial: {
                            ...editData.financial,
                            monthly_installment:
                              parseFloat(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {lang === 'ta' ? 'வட்டி %' : 'Rate %'}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={editData.financial.interest_rate_percent ?? 1.5}
                      onChange={(e) =>
                        setEditData({
                          ...editData,
                          financial: {
                            ...editData.financial,
                            interest_rate_percent:
                              parseFloat(e.target.value) || 1.5,
                          },
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setEditModal(false)}
                  className="flex-1 py-2.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-xl"
                >
                  {lang === 'ta' ? 'ரத்து' : 'Cancel'}
                </button>

                <button
                  type="submit"
                  className="flex-1 py-2.5 text-xs font-bold text-white bg-teal-600 rounded-xl hover:bg-teal-700"
                >
                  {lang === 'ta' ? 'புதுப்பிக்கவும்' : 'Update Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MEMBER DOSSIER MODAL */}
      {dossierModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl border border-slate-200 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-lg">
                  {dossierModal.member?.full_name}
                </h3>
                <p className="text-xs text-slate-500">
                  @{dossierModal.member?.username} • {dossierModal.member?.mobile_number}
                </p>
              </div>

              <button
                onClick={() => setDossierModal(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* FINANCIAL SNAPSHOT */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              <div className="p-3 bg-slate-50 border rounded-xl text-center">
                <span className="text-[10px] text-slate-500 uppercase font-semibold">
                  {lang === 'ta' ? 'கடன்' : 'Loan'}
                </span>
                <p className="text-sm font-bold text-slate-900 mt-1">
                  ₹ {formatMoney(dossierModal.financial_account?.original_principal)}
                </p>
              </div>

              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
                <span className="text-[10px] text-emerald-700 uppercase font-semibold">
                  {t('dashboard.totalPaid')}
                </span>
                <p className="text-sm font-bold text-emerald-900 mt-1">
                  ₹ {formatMoney(
                    Number(dossierModal.financial_account?.total_paid_principal || 0) +
                    Number(dossierModal.financial_account?.total_paid_interest || 0)
                  )}
                </p>
              </div>

              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-center">
                <span className="text-[10px] text-rose-700 uppercase font-semibold">
                  {lang === 'ta' ? 'நிலுவை அசல்' : 'Outstanding Principal'}
                </span>
                <p className="text-sm font-bold text-rose-900 mt-1">
                  ₹ {formatMoney(
                    dossierModal.financial_account?.outstanding_principal
                  )}
                </p>
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-center">
                <span className="text-[10px] text-blue-700 uppercase font-semibold">
                  {t('dashboard.monthlyInstallment')}
                </span>
                <p className="text-sm font-bold text-blue-900 mt-1">
                  ₹ {formatMoney(dossierModal.financial_account?.monthly_installment)}
                </p>
              </div>
            </div>

            {/* SAVINGS PAYMENT HISTORY */}
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              {t('nav.paymentHistory')} ({dossierModal.payments?.length || 0})
            </h4>

            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-56 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 px-3">{t('history.receiptNo')}</th>
                    <th className="py-2 px-3">{t('history.month')}</th>
                    <th className="py-2 px-3">{t('history.date')}</th>
                    <th className="py-2 px-3 text-right">{t('history.amount')}</th>
                    <th className="py-2 px-3 text-center">{t('history.status')}</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {(dossierModal.payments || []).map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 px-3 font-mono font-bold text-blue-700">
                        {p.receipt_no}
                      </td>
                      <td className="py-2 px-3 font-medium">
                        {p.for_month_year}
                      </td>
                      <td className="py-2 px-3 text-slate-500">
                        {p.payment_date}
                      </td>
                      <td className="py-2 px-3 text-right font-bold">
                        ₹ {formatMoney(p.amount)}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* LOAN DETAILS */}
            <div className="mt-6">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                {lang === 'ta' ? 'கடன் விவரங்கள்' : 'Loan Details'} ({dossierModal.loans?.length || 0})
              </h4>

              {!dossierModal.loans?.length ? (
                <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                  {lang === 'ta' ? 'கடன் பதிவுகள் இல்லை' : 'No loan records for this member.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {dossierModal.loans.map((loan) => (
                    <div
                      key={loan.id}
                      className="rounded-xl border border-blue-100 bg-blue-50/50 p-4"
                    >
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                        <div>
                          <p className="text-slate-500">{t('loans.loanAmount')}</p>
                          <p className="font-bold">
                            ₹ {formatMoney(loan.loan_amount)}
                          </p>
                        </div>

                        <div>
                          <p className="text-slate-500">{t('loans.reason')}</p>
                          <p className="font-semibold">{loan.reason || '—'}</p>
                        </div>

                        <div>
                          <p className="text-slate-500">{t('loans.interestRate')}</p>
                          <p className="font-bold">{loan.interest_rate_percent}%</p>
                        </div>

                        <div>
                          <p className="text-slate-500">{t('loans.outstandingPrincipal')}</p>
                          <p className="font-bold">
                            ₹ {formatMoney(loan.outstanding_principal)}
                          </p>
                        </div>

                        <div>
                          <p className="text-slate-500">{t('loans.outstandingInterest')}</p>
                          <p className="font-bold">
                            ₹ {formatMoney(loan.outstanding_interest)}
                          </p>
                        </div>

                        <div>
                          <p className="text-slate-500">{t('loans.totalOutstanding')}</p>
                          <p className="font-black text-rose-700">
                            ₹ {formatMoney(loan.total_outstanding)}
                          </p>
                        </div>
                      </div>

                      <p className="mt-3 text-[11px] font-bold text-slate-600">
                        {lang === 'ta'
                          ? 'கடன் திருப்பிச் செலுத்திய விவரம்'
                          : 'Loan Repayment History'}
                      </p>

                      {loan.payments?.length ? (
                        <div className="mt-2 overflow-x-auto">
                          <table className="w-full min-w-[480px] text-left text-[11px]">
                            <thead>
                              <tr className="text-slate-500">
                                <th className="py-1">{t('history.receiptNo')}</th>
                                <th>{t('history.date')}</th>
                                <th className="text-right">{t('history.amount')}</th>
                              </tr>
                            </thead>

                            <tbody>
                              {loan.payments.map((lp) => (
                                <tr key={lp.id} className="border-t border-blue-100">
                                  <td className="py-1 font-mono">{lp.receipt_no}</td>
                                  <td>{lp.payment_date || '—'}</td>
                                  <td className="text-right font-semibold">
                                    ₹ {formatMoney(lp.amount)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="mt-1 text-xs text-slate-400">
                          {lang === 'ta'
                            ? 'திருப்பிச் செலுத்திய பதிவுகள் இல்லை'
                            : 'No repayments recorded yet.'}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* RESET PASSWORD MODAL */}
      {resetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-slate-200">
            <div className="flex items-center gap-2 text-amber-700 font-bold mb-3">
              <KeyRound className="w-5 h-5" />
              {lang === 'ta' ? 'கடவுச்சொல் மீட்டமைப்பு' : 'Reset Member Password'}
            </div>

            <p className="text-xs text-slate-600 mb-3">
              {lang === 'ta'
                ? `${resetModal.full_name} கணக்கிற்கு புதிய கடவுச்சொல் அமைக்கவும்:`
                : `Set a new secure password for ${resetModal.full_name}:`}
            </p>

            <form onSubmit={handleResetPassword} className="space-y-3">
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 6 chars)"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                required
              />

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setResetModal(null);
                    setNewPassword('');
                  }}
                  className="flex-1 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg"
                >
                  {lang === 'ta' ? 'ரத்து' : 'Cancel'}
                </button>

                <button
                  type="submit"
                  className="flex-1 py-2 text-xs font-bold text-white bg-amber-600 rounded-lg"
                >
                  {lang === 'ta' ? 'மாற்றுக' : 'Reset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
