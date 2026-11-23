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
    primary: 'bg-primary/10 text-primary border-primary/20',
    secondary: 'bg-secondary/10 text-secondary border-secondary/20',
    success: 'bg-emerald/10 text-emerald-dark border-emerald/20',
    warning: 'bg-accent/20 text-charcoal border-accent/40',
    danger: 'bg-red-50 text-red-700 border-red-200',
    neutral: 'bg-gray-100 text-gray-700 border-gray-200',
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

export const VegIndicator: React.FC<{ isVegetarian: boolean }> = ({ isVegetarian }) => {
  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-xs font-semibold ${
        isVegetarian
          ? 'border-green-600 bg-green-50 text-green-700'
          : 'border-red-600 bg-red-50 text-red-700'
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
