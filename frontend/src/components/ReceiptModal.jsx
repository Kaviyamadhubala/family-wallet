import React, { useState, useEffect } from 'react';
import { X, Printer, CheckCircle, ShieldCheck } from 'lucide-react';
import api from '../services/api';
import { useLanguage } from '../context/LanguageContext';

export default function ReceiptModal({ receiptNo, onClose }) {
  const { lang, t } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!receiptNo) return;
    setLoading(true);
    api
      .get(`/api/payments/receipt/${receiptNo}`)
      .then((res) => {
        setData(res.data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.response?.data?.detail || 'Failed to load receipt');
        setLoading(false);
      });
  }, [receiptNo]);

  const handlePrint = () => {
    window.print();
  };

  if (!receiptNo) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-8">
        {/* Modal Controls (No print) */}
        <div className="no-print flex items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200">
          <div className="flex items-center gap-2 text-slate-800 font-semibold text-base">
            <ShieldCheck className="w-5 h-5 text-teal-600" />
            <span>{t('receipt.officialReceipt')}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors shadow-xs"
            >
              <Printer className="w-4 h-4" />
              <span>{t('receipt.print')}</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Content */}
        <div id="printable-receipt" className="p-8 sm:p-10 bg-white">
          {loading ? (
            <div className="text-center py-16 text-slate-500">
              {lang === 'ta' ? 'ரசீது விவரங்கள் பெறப்படுகின்றன...' : 'Loading receipt details...'}
            </div>
          ) : error ? (
            <div className="text-center py-12 text-rose-600 font-medium">{error}</div>
          ) : data ? (
            <div className="border-2 border-slate-800 rounded-xl p-6 sm:p-8 relative bg-white">
              {/* Header */}
              <div className="text-center pb-6 border-b-2 border-slate-800">
                <span className="text-xs uppercase tracking-widest font-bold text-teal-700 bg-teal-50 px-3 py-1 rounded-full border border-teal-200">
                  {lang === 'ta' ? data.organization.name_ta : data.organization.name_en}
                </span>
                <h1 className="text-2xl font-black text-slate-900 mt-2">
                  {lang === 'ta' ? data.organization.name_ta : data.organization.name_en}
                </h1>
                <p className="text-xs text-slate-600 italic mt-0.5">
                  {lang === 'ta' ? data.organization.tagline_ta : data.organization.tagline_en}
                </p>
                <div className="text-xs text-slate-500 mt-1">
                  {lang === 'ta' ? 'நிர்வாக தொடர்புக்கு' : 'Admin Contact'}: {data.organization.admin_contact} ({data.organization.admin_name})
                </div>
              </div>

              {/* Receipt Metadata Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 py-4 border-b border-slate-200 text-sm">
                <div>
                  <span className="text-slate-500 text-xs block">{t('receipt.receiptNumber')}</span>
                  <span className="font-mono font-bold text-blue-900 text-base">{data.receipt_no}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-xs block">{t('receipt.date')}</span>
                  <span className="font-semibold text-slate-800">{data.payment_date}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-xs block">{lang === 'ta' ? 'மாதம்' : 'For Month'}</span>
                  <span className="font-semibold text-slate-800">{data.for_month_year}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-xs block">{t('history.status')}</span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                    <CheckCircle className="w-3.5 h-3.5" />
                    {data.status === 'verified' ? t('history.verified') : data.status}
                  </span>
                </div>
              </div>

              {/* Member Details */}
              <div className="py-4 border-b border-slate-200 text-sm space-y-1.5">
                <div className="flex flex-col sm:flex-row sm:justify-between">
                  <span className="text-slate-500 text-xs">{t('receipt.receivedFrom')}:</span>
                  <span className="font-bold text-slate-900 text-base">{data.member.full_name}</span>
                </div>
                {data.member.relation_name && (
                  <div className="flex flex-col sm:flex-row sm:justify-between text-xs text-slate-600">
                    <span>{lang === 'ta' ? 'த/பெ அல்லது க/பெ' : 'Father / Spouse'}:</span>
                    <span>{data.member.relation_name}</span>
                  </div>
                )}
                <div className="flex flex-col sm:flex-row sm:justify-between text-xs text-slate-600">
                  <span>{lang === 'ta' ? 'கைபேசி எண்' : 'Mobile'}:</span>
                  <span>{data.member.mobile_number}</span>
                </div>
                {data.member.address && (
                  <div className="flex flex-col sm:flex-row sm:justify-between text-xs text-slate-600">
                    <span>{lang === 'ta' ? 'முகவரி' : 'Address'}:</span>
                    <span>{data.member.address}</span>
                  </div>
                )}
              </div>

              {/* Amount Breakdown Table */}
              <div className="py-4">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 text-xs uppercase tracking-wider">
                      <th className="py-2.5 px-3 border border-slate-300">{lang === 'ta' ? 'விளக்கம்' : 'Description'}</th>
                      <th className="py-2.5 px-3 border border-slate-300 text-right">{lang === 'ta' ? 'தொகை (₹)' : 'Amount (₹)'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="py-2.5 px-3 border border-slate-200 text-slate-700">
                        {t('receipt.principalShare')}
                      </td>
                      <td className="py-2.5 px-3 border border-slate-200 text-right font-medium text-slate-800">
                        ₹ {data.principal_portion.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 border border-slate-200 text-slate-700">
                        {t('receipt.interestShare')}
                      </td>
                      <td className="py-2.5 px-3 border border-slate-200 text-right font-medium text-slate-800">
                        ₹ {data.interest_portion.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                    <tr className="bg-slate-50 font-bold text-slate-900">
                      <td className="py-3 px-3 border border-slate-300 text-base">
                        {lang === 'ta' ? 'மொத்த கட்டணத் தொகை' : 'Total Amount Paid'}
                      </td>
                      <td className="py-3 px-3 border border-slate-300 text-right text-lg text-blue-700">
                        ₹ {data.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Payment Info & Footer */}
              <div className="pt-2 text-xs text-slate-600 flex flex-wrap justify-between items-center gap-2">
                <div>
                  <span className="font-semibold">{t('receipt.paymentMode')}: </span>
                  <span className="uppercase font-mono">{data.payment_mode}</span>
                </div>
                {data.remarks && (
                  <div>
                    <span className="font-semibold">{t('receipt.remarks')}: </span>
                    <span>{data.remarks}</span>
                  </div>
                )}
              </div>

              {/* Official Seal and Signature */}
              <div className="mt-8 pt-6 border-t border-dashed border-slate-300 flex justify-between items-end">
                {/* Visual Seal Stamp */}
                <div className="w-24 h-24 rounded-full border-2 border-dashed border-teal-600 text-teal-700 flex flex-col items-center justify-center p-1 text-center rotate-[-8deg] opacity-85 select-none">
                  <ShieldCheck className="w-6 h-6 text-teal-600 mb-0.5" />
                  <span className="text-[9px] font-black uppercase tracking-tighter">
                    {lang === 'ta' ? 'சரிபார்க்கப்பட்டது' : 'VERIFIED'}
                  </span>
                  <span className="text-[8px] font-mono leading-tight">OFFICIAL SHG</span>
                </div>

                {/* Signature box */}
                <div className="text-center">
                  <div className="h-10 border-b border-slate-400 w-44"></div>
                  <p className="text-xs font-semibold text-slate-800 mt-1">
                    {lang === 'ta' ? 'அங்கீகரிக்கப்பட்ட கையொப்பம்' : 'Authorized Signatory'}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {lang === 'ta' ? 'நிர்வாகி / தலைவர்' : 'Treasurer / Admin'}
                  </p>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
