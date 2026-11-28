import React from 'react';
import { useTranslation } from 'react-i18next';
import { BellOff } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Button } from '@/components/ui/button';
import NotificationItem from '@/components/NotificationItem';
import ListCardSkeleton from '@/components/ListCardSkeleton';
import { useMarkAllRead, useNotificationList } from '@/hooks/useNotifications';

const Notifications: React.FC = () => {
  const { t } = useTranslation();
  const { data: items = [], isLoading, isError, refetch } = useNotificationList(50);
  const markAll = useMarkAllRead();
  const hasUnread = items.some(n => !n.readAt);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-6 sm:py-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold sm:text-2xl">{t('notifications.title')}</h1>
          {hasUnread && (
            <Button variant="outline" size="sm" onClick={() => markAll.mutate()} disabled={markAll.isPending}>
              {t('notifications.mark_all_read')}
            </Button>
          )}
        </div>

        {isLoading && <ListCardSkeleton count={3} />}

        {isError && (
          <div className="rounded-lg border p-6 text-center">
            <p className="text-sm text-red-600 dark:text-red-400">{t('notifications.load_error')}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
              {t('notifications.retry')}
            </Button>
          </div>
        )}

        {!isLoading && !isError && items.length === 0 && (
          <div className="rounded-lg border border-dashed p-10 text-center">
            <BellOff className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
            <p className="mt-3 font-medium">{t('notifications.empty')}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t('notifications.empty_hint')}</p>
          </div>
        )}

        {items.length > 0 && (
          <ul className="divide-y rounded-lg border">
            {items.map(n => (
              <li key={n.id}><NotificationItem n={n} /></li>
            ))}
          </ul>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default Notifications;
