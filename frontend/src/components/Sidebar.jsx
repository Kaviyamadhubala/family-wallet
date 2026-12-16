import React from 'react';
import {
  Home,
  Receipt,
  PieChart,
  MessageSquare,
  Bell,
  User,
  HelpCircle,
  LogOut,
  Users,
  CreditCard,
  BarChart3,
  Settings,
  ShieldAlert,
  X,
  Shield,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function Sidebar({ currentTab, setTab, isOpen, onClose }) {
  const { isAdmin, logout, user } = useAuth();
  const { lang, t } = useLanguage();

  const userMenuItems = [
    { id: 'home', label: t('nav.home'), icon: Home },
    { id: 'savings', label: t('nav.savings'), icon: CreditCard },
    { id: 'loans', label: t('nav.loans'), icon: ShieldAlert },
    { id: 'history', label: t('nav.paymentHistory'), icon: Receipt },
    { id: 'financial', label: t('nav.financialDetails'), icon: PieChart },
    { id: 'messages', label: t('nav.messages'), icon: MessageSquare },
    { id: 'profile', label: t('nav.myProfile'), icon: User },
    { id: 'help', label: t('nav.help'), icon: HelpCircle },
  ];

  const adminControls = [
    { id: 'admin-dashboard', label: t('nav.adminDashboard'), icon: Home },
    { id: 'admin-members', label: t('nav.adminMembers'), icon: Users },
    { id: 'admin-savings', label: t('nav.savings'), icon: CreditCard },
    { id: 'admin-loans', label: t('nav.adminLoans'), icon: ShieldAlert },
    { id: 'admin-payments', label: t('nav.adminPayments'), icon: CreditCard },
    { id: 'admin-reports', label: t('nav.adminReports'), icon: BarChart3 },
    { id: 'admin-settings', label: t('nav.adminSettings'), icon: Settings },
  ];

  const adminMemberViews = [
    { id: 'home', label: lang === 'ta' ? 'எனது முகப்பு (தவணை)' : 'My Dashboard', icon: UserCheck },
    { id: 'history', label: lang === 'ta' ? 'எனது ரசீதுகள்' : 'My Receipts', icon: Receipt },
    { id: 'financial', label: lang === 'ta' ? 'எனது நிலுவை' : 'My Balance Details', icon: PieChart },
    { id: 'messages', label: t('nav.messages'), icon: MessageSquare },
    { id: 'profile', label: t('nav.myProfile'), icon: User },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs md:hidden"
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed md:sticky top-0 md:top-16 z-50 md:z-20 h-full md:h-[calc(100vh-4rem)] w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="p-4 flex flex-col h-full">
          {/* Mobile close button */}
          <div className="flex md:hidden items-center justify-between pb-3 border-b border-slate-100 mb-2">
            <span className="font-bold text-slate-800 text-sm">{t('appName')}</span>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 space-y-4 overflow-y-auto pt-2">
            {isAdmin ? (
              <>
                {/* Admin Management Section */}
                <div>
                  <p className="px-3 text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1">
                    <Shield className="w-3 h-3 text-blue-600" />
                    <span>{lang === 'ta' ? 'நிர்வாக மேலாண்மை' : 'Admin Controls'}</span>
                  </p>
                  <div className="space-y-1">
                    {adminControls.map((item) => {
                      const Icon = item.icon;
                      const isActive = currentTab === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            setTab(item.id);
                            if (onClose) onClose();
                          }}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                            isActive
                              ? 'bg-blue-600 text-white shadow-xs'
                              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                          }`}
                        >
                          <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Personal Member Account Section for Mutheeshwari */}
                <div className="pt-2 border-t border-slate-100">
                  <p className="px-3 text-[10px] font-black uppercase tracking-wider text-teal-700 mb-1.5 flex items-center gap-1">
                    <User className="w-3 h-3 text-teal-600" />
                    <span>{lang === 'ta' ? 'எனது உறுப்பினர் கணக்கு' : 'My Member Account'}</span>
                  </p>
                  <div className="space-y-1">
                    {adminMemberViews.map((item) => {
                      const Icon = item.icon;
                      const isActive = currentTab === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            setTab(item.id);
                            if (onClose) onClose();
                          }}
                          className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                            isActive
                              ? 'bg-teal-600 text-white shadow-xs font-bold'
                              : 'text-slate-600 hover:bg-teal-50/60 hover:text-teal-900'
                          }`}
                        >
                          <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-1.5">
                {userMenuItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setTab(item.id);
                        if (onClose) onClose();
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-all ${
                        isActive
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                      }`}
                    >
                      <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </nav>

          {/* Bottom user profile & Logout */}
          <div className="pt-4 border-t border-slate-200 space-y-2">
            <div className="px-3 py-2 bg-slate-50 rounded-xl border border-slate-200">
              <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">
                {lang === 'ta' ? 'உள்நுழைந்துள்ள கணக்கு' : 'Logged in as'}
              </p>
              <p className="text-xs font-bold text-slate-900 truncate mt-0.5">
                {user?.full_name || user?.username}
              </p>
              <p className="text-[10px] text-teal-700 font-bold mt-0.5">
                {isAdmin
                  ? lang === 'ta'
                    ? 'நிர்வாகி & உறுப்பினர்'
                    : 'Admin & Member'
                  : lang === 'ta'
                  ? 'குடும்ப உறுப்பினர்'
                  : 'Family Member'}
              </p>
            </div>

            <button
              onClick={logout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <LogOut className="w-4 h-4 text-rose-500" />
              <span>{t('nav.logout')}</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
