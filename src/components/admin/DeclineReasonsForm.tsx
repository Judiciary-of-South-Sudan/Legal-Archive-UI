import React, { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { COMMENT_MAX, DECLINE_REASONS, declineError, type DeclineReason } from '@/lib/notifications';

interface Props {
  submitting: boolean;
  /** Pre-fills the comment box, e.g. with what the reviewer already typed. */
  initialComment?: string;
  onConfirm: (reasons: DeclineReason[], comment: string) => void;
  onCancel: () => void;
}

/** Checklist of decline reasons plus a comment for the uploader. */
const DeclineReasonsForm: React.FC<Props> = ({ submitting, initialComment = '', onConfirm, onCancel }) => {
  const { t } = useTranslation();
  const baseId = useId();
  const [reasons, setReasons] = useState<DeclineReason[]>([]);
  const [comment, setComment] = useState(initialComment);
  const [touched, setTouched] = useState(false);

  const error = declineError(reasons, comment);
  const otherTicked = reasons.includes('OTHER');

  const toggle = (code: DeclineReason, checked: boolean) => {
    setTouched(true);
    setReasons(prev => (checked ? [...prev, code] : prev.filter(r => r !== code)));
  };

  return (
    <div className="space-y-4" role="group" aria-labelledby={`${baseId}-heading`}>
      <div>
        <p id={`${baseId}-heading`} className="text-sm font-semibold">{t('notifications.decline.heading')}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{t('notifications.decline.hint')}</p>
      </div>

      <ul className="grid gap-2 sm:grid-cols-2">
        {DECLINE_REASONS.map(code => {
          const id = `${baseId}-${code}`;
          return (
            <li key={code} className="flex items-start gap-2 rounded-md border p-2.5 has-[button[data-state=checked]]:border-red-300 has-[button[data-state=checked]]:bg-red-50/60 dark:has-[button[data-state=checked]]:bg-red-950/30">
              <Checkbox
                id={id}
                checked={reasons.includes(code)}
                onCheckedChange={v => toggle(code, v === true)}
                disabled={submitting}
                className="mt-0.5"
              />
              <label htmlFor={id} className="text-sm leading-snug cursor-pointer">
                {t(`notifications.reasons.${code}`)}
              </label>
            </li>
          );
        })}
      </ul>

      <div className="space-y-1.5">
        <label htmlFor={`${baseId}-comment`} className="text-xs font-semibold text-muted-foreground">
          {t('notifications.decline.comment_label')}{' '}
          <span className="font-normal">
            {otherTicked ? t('notifications.decline.comment_required_label') : t('notifications.decline.comment_optional')}
          </span>
        </label>
        <Textarea
          id={`${baseId}-comment`}
          value={comment}
          maxLength={COMMENT_MAX}
          onChange={e => { setComment(e.target.value); setTouched(true); }}
          placeholder={t('notifications.decline.comment_placeholder')}
          rows={3}
          disabled={submitting}
          className="resize-none text-sm"
        />
        <div className="flex justify-between gap-3 text-xs">
          <span className="text-red-600 dark:text-red-400" aria-live="polite">
            {touched && error ? t(`notifications.errors.${error}`) : ''}
          </span>
          <span className="text-muted-foreground tabular-nums shrink-0">{comment.length}/{COMMENT_MAX}</span>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onCancel} disabled={submitting}>
          {t('notifications.decline.cancel')}
        </Button>
        <Button
          onClick={() => onConfirm(reasons, comment.trim())}
          disabled={submitting || error !== null}
          className="bg-red-600 hover:bg-red-700 text-white"
        >
          <XCircle className="h-3.5 w-3.5 me-1.5" />
          {submitting ? t('notifications.decline.confirming') : t('notifications.decline.confirm')}
        </Button>
      </div>
    </div>
  );
};

export default DeclineReasonsForm;
