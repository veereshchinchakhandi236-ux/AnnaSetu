import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'neutral';
  size?: 'sm' | 'md';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'md',
  className = '',
}) => {
  const variantStyles = {
    primary: 'bg-primary/10 dark:bg-primary/30 text-primary dark:text-blue-300 border-primary/20 dark:border-primary/40',
    secondary: 'bg-secondary/10 dark:bg-secondary/20 text-secondary dark:text-secondary-light border-secondary/20 dark:border-secondary/40',
    success: 'bg-emerald/10 dark:bg-emerald/20 text-emerald-dark dark:text-emerald-light border-emerald/20 dark:border-emerald/40',
    warning: 'bg-accent/20 dark:bg-accent/15 text-charcoal dark:text-accent border-accent/40 dark:border-accent/30',
    danger: 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-900/40',
    neutral: 'bg-gray-100 dark:bg-dark-elevated text-gray-700 dark:text-dark-text border-gray-200 dark:border-dark-border',
  };

  const sizeStyles = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-xs px-2.5 py-1',
  };

  return (
    <span
      className={`inline-flex items-center font-medium rounded-full border ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
    >
      {children}
    </span>
  );
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  switch (status.toLowerCase()) {
    case 'available':
      return <Badge variant="success">Available for Rescue</Badge>;
    case 'matched':
      return <Badge variant="primary">NGO Matched</Badge>;
    case 'accepted':
      return <Badge variant="secondary">Accepted by NGO</Badge>;
    case 'in_transit':
    case 'heading_to_pickup':
    case 'picked_up':
    case 'heading_to_delivery':
      return <Badge variant="warning">In Transit / Pickup</Badge>;
    case 'delivered':
    case 'completed':
      return <Badge variant="success">Delivered & Verified</Badge>;
    case 'expired':
      return <Badge variant="neutral">Expired (Closed)</Badge>;
    case 'cancelled':
    case 'rejected':
      return <Badge variant="danger">Cancelled</Badge>;
    case 'verified':
      return <Badge variant="success">Verified Organization</Badge>;
    case 'pending':
      return <Badge variant="warning">Pending Verification</Badge>;
    default:
      return <Badge>{status.replace('_', ' ')}</Badge>;
  }
};

export const UrgencyBadge: React.FC<{ urgency?: string; remainingMinutes?: number }> = ({
  urgency = 'normal',
  remainingMinutes,
}) => {
  const minsLabel =
    typeof remainingMinutes === 'number' && remainingMinutes > 0
      ? remainingMinutes >= 60
        ? ` (${Math.round(remainingMinutes / 60)}h left)`
        : ` (${remainingMinutes}m left)`
      : '';

  switch (urgency) {
    case 'expired':
      return <Badge variant="neutral" size="sm">Expired</Badge>;
    case 'urgent':
      return <Badge variant="danger" size="sm">Urgent{minsLabel}</Badge>;
    case 'attention_required':
      return <Badge variant="warning" size="sm">Attention Required{minsLabel}</Badge>;
    default:
      return <Badge variant="success" size="sm">Normal{minsLabel}</Badge>;
  }
};

export const VegIndicator: React.FC<{ isVegetarian: boolean }> = ({ isVegetarian }) => {
  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-xs font-semibold ${
        isVegetarian
          ? 'border-green-600/50 dark:border-emerald/40 bg-green-50 dark:bg-emerald/15 text-green-700 dark:text-emerald-light'
          : 'border-red-600/50 dark:border-red-900/40 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300'
      }`}
      title={isVegetarian ? '100% Vegetarian' : 'Non-Vegetarian'}
    >
      <span
        className={`w-2 h-2 rounded-full ${
          isVegetarian ? 'bg-green-600' : 'bg-red-600'
        }`}
      />
      {isVegetarian ? 'VEG' : 'NON-VEG'}
    </div>
  );
};
