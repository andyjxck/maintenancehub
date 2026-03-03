import React from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  trend?: { value: string; positive: boolean };
  accent?: string;
}

export function StatCard({ label, value, icon, trend, accent = 'text-brand-400' }: StatCardProps) {
  return (
    <div className="bg-surface-900/50 rounded-xl p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-surface-500 uppercase tracking-wide">{label}</span>
        {icon && <span className={`${accent}`}>{icon}</span>}
      </div>
      <div className="flex items-end gap-2">
        <span className="text-2xl font-semibold text-surface-100">{value}</span>
        {trend && (
          <span className={`text-xs mb-0.5 font-medium ${trend.positive ? 'text-green-400' : 'text-red-400'}`}>
            {trend.positive ? '↑' : '↓'} {trend.value}
          </span>
        )}
      </div>
    </div>
  );
}
