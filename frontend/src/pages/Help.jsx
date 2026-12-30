
import React from 'react';
import {
  HelpCircle,
  Phone,
  MessageSquare,
  LogIn,
  Receipt,
  PieChart,
  ShieldCheck,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function Help({ setTab }) {
  const { lang, t } = useLanguage();

  const adminName = 'Muthesshwari';
  const adminPhone = '9976651592';

  const guides = [
    {
      title: t('help.step1Title'),
      desc: t('help.step1Desc'),
      icon: LogIn,
      color: 'bg-blue-50 text-blue-700 border-blue-200',
    },
    {
      title: t('help.step2Title'),
      desc: t('help.step2Desc'),
      icon: Receipt,
      color: 'bg-teal-50 text-teal-700 border-teal-200',
    },
    {
      title: t('help.step3Title'),
      desc: t('help.step3Desc'),
      icon: ShieldCheck,
      color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    {
      title: t('help.step4Title'),
      desc: t('help.step4Desc'),
      icon: PieChart,
      color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
    {
      title: t('help.step5Title'),
      desc: t('help.step5Desc'),
      icon: Phone,
      color: 'bg-amber-50 text-amber-700 border-amber-200',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
          <HelpCircle className="w-6 h-6 text-amber-600" />
          <span>{t('help.title')}</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {t('help.subtitle')}
        </p>
      </div>

      {/* Admin Contact Hotline Banner */}
      <div className="kite-card p-6 bg-gradient-to-r from-blue-700 to-teal-700 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-wider font-bold text-teal-200">
            {lang === 'ta'
              ? 'நேரடி நிர்வாகி உதவி'
              : 'Direct Administrator Assistance'}
          </span>

          <h2 className="text-xl font-black mt-1">
            {lang === 'ta'
              ? 'ஏதேனும் சந்தேகம் உள்ளதா? நிர்வாகியை நேரடியாக அழைக்கவும்'
              : 'Need help with payments? Call your admin directly'}
          </h2>

          <p className="text-xs text-blue-100 mt-1">
            {lang === 'ta'
              ? `${adminName} (நிர்வாகி) - கைபேசி: ${adminPhone}`
              : `${adminName} (Admin) - Mobile: ${adminPhone}`}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <a
            href={`tel:${adminPhone}`}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-blue-700 rounded-xl font-bold text-xs shadow-md hover:bg-blue-50 transition-colors"
          >
            <Phone className="w-4 h-4 text-blue-600" />
            <span>{t('help.callAdmin')}</span>
          </a>

          <button
            onClick={() => setTab('messages')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-teal-500 hover:bg-teal-400 text-white rounded-xl font-bold text-xs shadow-md transition-colors"
          >
            <MessageSquare className="w-4 h-4" />
            <span>{t('help.chatWithAdmin')}</span>
          </button>
        </div>
      </div>

      {/* Step by Step Visual Guides */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
          {lang === 'ta'
            ? 'படிப்படியான எளிய விளக்கங்கள்'
            : 'Step-by-Step Instructions'}
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {guides.map((g, idx) => {
            const Icon = g.icon;

            return (
              <div
                key={idx}
                className="kite-card p-5 flex gap-4 items-start"
              >
                <div className={`p-3 rounded-2xl border ${g.color} shrink-0`}>
                  <Icon className="w-6 h-6" />
                </div>

                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    {g.title}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {g.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
