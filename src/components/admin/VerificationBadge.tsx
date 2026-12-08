import React from 'react';
import { cn } from '@/lib/utils';
import { VERIFICATION_STATUS, verificationLabel } from '@/lib/documentLabels';

const VerificationBadge: React.FC<{ status?: string | null; className?: string }> = ({ status, className }) => {
  const cfg = VERIFICATION_STATUS[status ?? 'DRAFT'];
  return (
    <span
      className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        cfg?.cls ?? 'bg-gray-100 text-gray-700', className)}
    >
      <span className="sr-only">Review status: </span>
      {verificationLabel(status)}
    </span>
  );
};

export default VerificationBadge;
