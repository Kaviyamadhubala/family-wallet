import React from 'react';
import { Menu, Globe, User as UserIcon, Shield, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import NotificationBell from './NotificationBell';

export default function Navbar({ onToggleSidebar }) {
  const { user, logout, isAdmin } = useAuth();
  const { lang, toggleLanguage, t } = useLanguage();

  const formattedDate = new Intl.DateTimeFormat(lang === 'ta' ? 'ta-IN' : 'en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date());

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Left: Mobile hamburger & Brand */}
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleSidebar}
            className="md:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
            aria-label="Toggle Menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-700 via-blue-600 to-teal-500 flex items-center justify-center text-white shadow-sm font-black text-lg">
              ₹
            </div>
            <div>
              <span className="font-extrabold text-slate-900 tracking-tight text-base sm:text-lg block leading-tight">
                {t('appName')}
              </span>
              <span className="text-[10px] sm:text-xs font-medium text-teal-700 block">
                {t('orgSubtitle')}
              </span>
            </div>
          </div>
        </div>

        {/* Center: Current Date for easy readability */}
        <div className="hidden lg:flex items-center text-xs font-medium text-slate-500 bg-slate-100/70 px-3 py-1.5 rounded-full border border-slate-200">
          <span className="text-slate-400 mr-1.5">{t('dashboard.today')}:</span>
          <span className="text-slate-700 font-semibold">{formattedDate}</span>
        </div>

        {/* Right: Language switch, Notification bell, User info & Logout */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Language Toggle Button */}
          <button
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border border-blue-200 bg-blue-50/80 text-blue-700 hover:bg-blue-100 transition-all shadow-2xs"
            title="Switch Language / மொழியை மாற்ற"
          >
            <Globe className="w-3.5 h-3.5 text-blue-600" />
            <span>{lang === 'ta' ? 'English' : 'தமிழ்'}</span>
          </button>

          {/* Notifications */}
          <NotificationBell />

          {/* User Profile Pill */}
          <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200">
            <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-300 flex items-center justify-center text-slate-700 font-bold text-xs">
              {user?.full_name ? user.full_name.charAt(0).toUpperCase() : <UserIcon className="w-4 h-4" />}
            </div>
            <div className="text-left">
              <span className="text-xs font-semibold text-slate-800 block leading-tight max-w-[120px] truncate">
                {user?.full_name || user?.username}
              </span>
              <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full inline-block ${
                isAdmin ? 'bg-amber-100 text-amber-800' : 'bg-teal-100 text-teal-800'
              }`}>
                {isAdmin ? (lang === 'ta' ? 'நிர்வாகி & உறுப்பினர்' : 'Admin & Member') : (lang === 'ta' ? 'உறுப்பினர்' : 'Member')}
              </span>
            </div>
          </div>

          {/* Logout Button */}
          <button
            onClick={logout}
            className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
            title={t('nav.logout')}
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
