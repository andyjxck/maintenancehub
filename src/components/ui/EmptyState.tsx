import React from 'react';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      {icon && (
        <div className="mb-4 text-surface-600">
          {icon}
        </div>
      )}
      <h3 className="text-sm font-medium text-surface-300 mb-1">{title}</h3>
      {description && <p className="text-xs text-surface-500 mb-4 max-w-xs">{description}</p>}
      {action}
    </div>
  );
}
