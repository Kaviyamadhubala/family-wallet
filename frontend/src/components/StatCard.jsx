import React from 'react';

export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  badgeText,
  badgeType = 'neutral', // 'success', 'warning', 'danger', 'info', 'neutral'
  colorClass = 'text-slate-900',
  onClick,
}) {
  const badgeStyles = {
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    warning: 'bg-amber-50 text-amber-700 border-amber-200',
    danger: 'bg-rose-50 text-rose-700 border-rose-200',
    info: 'bg-sky-50 text-sky-700 border-sky-200',
    neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <div
      onClick={onClick}
      className={`kite-card p-5 relative overflow-hidden flex flex-col justify-between ${
        onClick ? 'cursor-pointer hover:border-blue-400' : ''
      }`}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
            {title}
          </p>
          <div className={`text-2xl sm:text-3xl font-bold tracking-tight ${colorClass}`}>
            {value}
          </div>
        </div>
        {Icon && (
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-slate-600 shadow-xs">
            <Icon className="w-5 h-5 text-blue-600" />
          </div>
        )}
      </div>

      {(subtitle || badgeText) && (
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
          {subtitle && <span className="text-slate-500 font-medium">{subtitle}</span>}
          {badgeText && (
            <span
              className={`px-2.5 py-0.5 rounded-full font-medium border text-[11px] ${
                badgeStyles[badgeType] || badgeStyles.neutral
              }`}
            >
              {badgeText}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
