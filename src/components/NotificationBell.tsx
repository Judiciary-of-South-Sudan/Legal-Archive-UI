import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import NotificationItem from '@/components/NotificationItem';
import { useMarkAllRead, useNotificationList, useUnreadCount } from '@/hooks/useNotifications';

const Badge: React.FC<{ count: number }> = ({ count }) =>
  count > 0 ? (
    <span className="absolute -top-0.5 -end-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white">
      {count > 9 ? '9+' : count}
    </span>
  ) : null;

/**
 * Header bell for editors and admins. On phones it links to the full page; on wider
 * screens it opens a short list of the latest notifications.
 */
const NotificationBell: React.FC<{ variant: 'mobile' | 'desktop' }> = ({ variant }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { data: unread = 0 } = useUnreadCount(true);
  const label = unread > 0
    ? `${t('notifications.bell_label')} (${t('notifications.unread_count', { count: unread })})`
    : t('notifications.bell_label');

  if (variant === 'mobile') {
    return (
      <Button variant="ghost" size="icon" className="relative" asChild>
        <Link to="/notifications" aria-label={label}>
          <Bell className="h-4 w-4" />
          <Badge count={unread} />
        </Link>
      </Button>
    );
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="relative" aria-label={label}>
          <Bell className="h-4 w-4" />
          <Badge count={unread} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        {open && <BellPanel onNavigate={() => setOpen(false)} />}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

/** Only mounted while the dropdown is open, so the list is fetched on demand. */
const BellPanel: React.FC<{ onNavigate: () => void }> = ({ onNavigate }) => {
  const { t } = useTranslation();
  const { data: items = [], isLoading, isError } = useNotificationList(10);
  const markAll = useMarkAllRead();
  const hasUnread = items.some(n => !n.readAt);

  return (
    <div>
      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
        <p className="text-sm font-semibold">{t('notifications.title')}</p>
        {hasUnread && (
          <button
            type="button"
            className="text-xs font-medium text-primary hover:underline disabled:opacity-50"
            onClick={() => markAll.mutate()}
            disabled={markAll.isPending}
          >
            {t('notifications.mark_all_read')}
          </button>
        )}
      </div>
      <DropdownMenuSeparator className="my-0" />
      <div className="max-h-[60vh] overflow-y-auto p-1">
        {isLoading && <p className="p-4 text-sm text-muted-foreground">…</p>}
        {isError && <p className="p-4 text-sm text-red-600">{t('notifications.load_error')}</p>}
        {!isLoading && !isError && items.length === 0 && (
          <p className="p-4 text-center text-sm text-muted-foreground">{t('notifications.empty')}</p>
        )}
        {items.map(n => <NotificationItem key={n.id} n={n} compact onNavigate={onNavigate} />)}
      </div>
      <DropdownMenuSeparator className="my-0" />
      <Link
        to="/notifications"
        onClick={onNavigate}
        className="block px-3 py-2.5 text-center text-sm font-medium text-primary hover:bg-muted/70"
      >
        {t('notifications.see_all')}
      </Link>
    </div>
  );
};

export default NotificationBell;
