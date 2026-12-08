import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatDistanceToNow } from 'date-fns';
import { ar as arLocale, enGB } from 'date-fns/locale';
import { ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { editPath, viewPath, type AppNotification, type DeclineReason } from '@/lib/notifications';
import { parseApiTimestamp } from '@/lib/dates';
import { useMarkRead } from '@/hooks/useNotifications';

/** Reason labels as small chips; shared by notifications and the draft-card banner. */
export const ReasonChips: React.FC<{ reasons?: DeclineReason[] }> = ({ reasons }) => {
  const { t } = useTranslation();
  if (!reasons || reasons.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {reasons.map(code => (
        <li
          key={code}
          className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-800 dark:bg-red-950/50 dark:text-red-300"
        >
          {t(`notifications.reasons.${code}`, code)}
        </li>
      ))}
    </ul>
  );
};

interface Props {
  n: AppNotification;
  /** Dropdown version: tighter, comment clamped. */
  compact?: boolean;
  onNavigate?: () => void;
}

const NotificationItem: React.FC<Props> = ({ n, compact = false, onNavigate }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const markRead = useMarkRead();
  const declined = n.type === 'DOCUMENT_DECLINED';
  const unread = !n.readAt;
  const title = n.documentTitle || t('notifications.untitled');
  const target = declined ? editPath(n.documentCollection, n.documentId) : viewPath(n.documentCollection, n.documentId);

  let when = '';
  try {
    when = formatDistanceToNow(parseApiTimestamp(n.createdAt), {
      addSuffix: true,
      locale: i18n.language === 'ar' ? arLocale : enGB,
    });
  } catch { /* leave blank on a bad date */ }

  const open = () => {
    if (unread) markRead.mutate(n.id);
    onNavigate?.();
    navigate(target);
  };

  return (
    <button
      type="button"
      onClick={open}
      className={cn(
        'flex w-full gap-3 rounded-md text-start transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        compact ? 'p-2.5' : 'p-4',
        unread && 'bg-primary/5',
      )}
    >
      <span className="mt-0.5 shrink-0">
        {declined
          ? <XCircle className="h-5 w-5 text-red-600 dark:text-red-400" aria-hidden />
          : <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" aria-hidden />}
      </span>
      <span className="min-w-0 flex-1 space-y-1.5">
        <span className="flex items-start justify-between gap-2">
          <span className={cn('text-sm leading-snug wrap-break-word', unread ? 'font-semibold' : 'font-medium')}>
            {declined ? t('notifications.declined_title', { title }) : t('notifications.approved_title', { title })}
          </span>
          {unread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="unread" />}
        </span>
        <span className="block text-xs text-muted-foreground">{when}</span>

        {declined ? (
          <>
            <ReasonChips reasons={n.reasons} />
            {n.comment && (
              <span className={cn('block text-sm text-foreground/90 wrap-break-word', compact && 'line-clamp-2')}>
                <span className="sr-only">{t('notifications.reviewer_comment')}: </span>
                <bdi dir="auto">“{n.comment}”</bdi>
              </span>
            )}
            {!compact && <span className="block text-xs text-muted-foreground">{t('notifications.what_to_do')}</span>}
            <span className="inline-block text-xs font-semibold text-primary">{t('notifications.edit_document')} <ArrowRight className="inline h-3 w-3 rtl:rotate-180" aria-hidden /></span>
          </>
        ) : (
          <>
            {!compact && <span className="block text-sm text-muted-foreground">{t('notifications.approved_body')}</span>}
            <span className="inline-block text-xs font-semibold text-primary">{t('notifications.view_document')} <ArrowRight className="inline h-3 w-3 rtl:rotate-180" aria-hidden /></span>
          </>
        )}
      </span>
    </button>
  );
};

export default NotificationItem;
