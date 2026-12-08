import React from 'react';
import { AlertTriangle, Lock } from 'lucide-react';
import type { EditGuard } from '@/lib/reviewEditing';

/** Banner on an edit page for a record that is under review or published. */
const ReviewEditNotice: React.FC<{ guard: EditGuard }> = ({ guard }) => {
  if (!guard.notice) return null;
  const Icon = guard.locked ? Lock : AlertTriangle;
  return (
    <div role="status"
      className="mb-6 flex gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
      <Icon className="h-4 w-4 shrink-0 mt-0.5" aria-hidden />
      <p>{guard.notice}</p>
    </div>
  );
};

export default ReviewEditNotice;
