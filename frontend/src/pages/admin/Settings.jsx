import React, { useState, useEffect } from 'react';
import {
  Settings as SettingsIcon,
  Save,
  Download,
  ShieldAlert,
  History,
  CheckCircle2,
  AlertCircle,
  Building2,
  Megaphone,
} from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

export default function Settings() {
  const { lang, t } = useLanguage();

  const [settings, setSettings] = useState({
    org_name_en: '',
    org_name_ta: '',
    tagline_en: '',
    tagline_ta: '',
    default_interest_rate: 1.5,
    default_monthly_due: 5000,
    due_day_of_month: 10,
    admin_contact_number: '',
    admin_contact_name: '',
    announcement_en: '',
    announcement_ta: '',
  });

  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const fetchSettingsAndLogs = async () => {
    try {
      const [resSet, resLogs] = await Promise.all([
        api.get('/api/settings/org-info'),
        api.get('/api/settings/audit-logs'),
      ]);
      setSettings(resSet.data);
      setAuditLogs(resLogs.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettingsAndLogs();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const res = await api.put('/api/settings/org-info', settings);
      setMessage(res.data.message);
      fetchSettingsAndLogs();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadBackup = () => {
    window.open('http://localhost:8000/api/settings/backup', '_blank');
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-500 font-semibold text-xs">
        {lang === 'ta' ? 'அமைப்புகள் பெறப்படுகின்றன...' : 'Loading settings...'}
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <SettingsIcon className="w-6 h-6 text-slate-700" />
            <span>{t('admin.settings')}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'ta'
              ? 'அமைப்பின் விதிமுறைகள், வட்டி விகிதம், அறிவிப்புகள் மற்றும் தரவு காப்புப்பிரதி'
              : 'Configure organization rules, interest rates, announcements, and data backup'}
          </p>
        </div>

        <button
          onClick={handleDownloadBackup}
          className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors"
        >
          <Download className="w-4 h-4" />
          <span>{t('admin.backupData')}</span>
        </button>
      </div>

      {message && (
        <div className="p-3 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-teal-600" />
          <span>{message}</span>
        </div>
      )}

      {/* Settings Form */}
      <div className="kite-card p-6 sm:p-8">
        <form onSubmit={handleSave} className="space-y-6">
          {/* Org Identity */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-blue-600" />
              <span>{lang === 'ta' ? 'அமைப்பின் பெயர் & விபரம்' : 'Organization Identity'}</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {lang === 'ta' ? 'பெயர் (தமிழ்)' : 'Name (Tamil)'} *
                </label>
                <input
                  type="text"
                  value={settings.org_name_ta}
                  onChange={(e) => setSettings({ ...settings, org_name_ta: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {lang === 'ta' ? 'பெயர் (ஆங்கிலம்)' : 'Name (English)'} *
                </label>
                <input
                  type="text"
                  value={settings.org_name_en}
                  onChange={(e) => setSettings({ ...settings, org_name_en: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold"
                  required
                />
              </div>
            </div>
          </div>

          {/* Financial Rules */}
          <div className="pt-4 border-t border-slate-200">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-teal-600" />
              <span>{lang === 'ta' ? 'இயல்புநிலை நிதி அமைப்புகள்' : 'Default Financial Rules'}</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {lang === 'ta' ? 'இயல்பு வட்டி விகிதம் (% per month)' : 'Default Interest Rate (%/mo)'}
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={settings.default_interest_rate}
                  onChange={(e) => setSettings({ ...settings, default_interest_rate: parseFloat(e.target.value) || 0 })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {lang === 'ta' ? 'இயல்பு தவணைத் தொகை (₹)' : 'Default Monthly Due (₹)'}
                </label>
                <input
                  type="number"
                  value={settings.default_monthly_due}
                  onChange={(e) => setSettings({ ...settings, default_monthly_due: parseFloat(e.target.value) || 0 })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {lang === 'ta' ? 'மாத தவணை நாள் (தேதி)' : 'Due Day of Month'}
                </label>
                <input
                  type="number"
                  min="1"
                  max="28"
                  value={settings.due_day_of_month}
                  onChange={(e) => setSettings({ ...settings, due_day_of_month: parseInt(e.target.value) || 10 })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                  required
                />
              </div>
            </div>
          </div>

          {/* Admin Contact Info */}
          <div className="pt-4 border-t border-slate-200">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {lang === 'ta' ? 'நிர்வாகி பெயர்' : 'Admin Name'}
                </label>
                <input
                  type="text"
                  value={settings.admin_contact_name}
                  onChange={(e) => setSettings({ ...settings, admin_contact_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {lang === 'ta' ? 'நிர்வாகி கைபேசி எண்' : 'Admin Contact Number'}
                </label>
                <input
                  type="tel"
                  value={settings.admin_contact_number}
                  onChange={(e) => setSettings({ ...settings, admin_contact_number: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
              </div>
            </div>
          </div>

          {/* Public Announcement Banners */}
          <div className="pt-4 border-t border-slate-200">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3 flex items-center gap-1.5">
              <Megaphone className="w-4 h-4 text-amber-600" />
              <span>{lang === 'ta' ? 'பொது அறிவிப்பு பதாகை' : 'Public Announcement Banner'}</span>
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {lang === 'ta' ? 'அறிவிப்பு (தமிழ்)' : 'Announcement (Tamil)'}
                </label>
                <textarea
                  rows={2}
                  value={settings.announcement_ta}
                  onChange={(e) => setSettings({ ...settings, announcement_ta: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {lang === 'ta' ? 'அறிவிப்பு (English)' : 'Announcement (English)'}
                </label>
                <textarea
                  rows={2}
                  value={settings.announcement_en}
                  onChange={(e) => setSettings({ ...settings, announcement_en: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
              </div>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? (lang === 'ta' ? 'சேமிக்கப்படுகிறது...' : 'Saving...') : (lang === 'ta' ? 'அமைப்புகளை சேமிக்க' : 'Save Settings')}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Audit Logs Trail */}
      <div className="kite-card p-6">
        <h3 className="text-sm font-bold text-slate-900 mb-1 flex items-center gap-2">
          <History className="w-4 h-4 text-slate-600" />
          <span>{lang === 'ta' ? 'நிர்வாக தணிக்கைப் பதிவு (Audit Trail)' : 'Admin Audit Trail'}</span>
        </h3>
        <p className="text-xs text-slate-500 mb-3">
          {lang === 'ta' ? 'பரிவர்த்தனைகள் மற்றும் அமைப்புகள் மாற்றங்களின் நிரந்தர பதிவு' : 'Permanent record of all modifications and payment updates'}
        </p>

        <div className="border border-slate-200 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 px-3">{lang === 'ta' ? 'தேதி/நேரம்' : 'Timestamp'}</th>
                <th className="py-2.5 px-3">{lang === 'ta' ? 'செயல்பாடு' : 'Action'}</th>
                <th className="py-2.5 px-3">{lang === 'ta' ? 'விவரம்' : 'Details'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="py-2 px-3 text-slate-500 font-mono text-[11px]">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="py-2 px-3 font-bold text-slate-800">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 border text-[10px] font-mono">
                      {log.action}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-slate-600 text-[11px] font-mono max-w-xs truncate">
                    {log.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
