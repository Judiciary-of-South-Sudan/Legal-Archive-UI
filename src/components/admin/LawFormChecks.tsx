import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { snapToCategory, type TitleMatch } from '@/lib/lawEditorChecks';
import { verificationLabel } from '@/lib/documentLabels';

/** Category field: free text with suggestions from the categories in use; snaps to a listed spelling on blur. */
export const CategoryInput: React.FC<{
  id: string;
  value: string;
  categories: string[];
  onChange: (value: string) => void;
  placeholder?: string;
}> = ({ id, value, categories, onChange, placeholder }) => (
  <>
    <Input
      id={id}
      name="category"
      list="law-category-options"
      autoComplete="off"
      value={value}
      placeholder={placeholder}
      onChange={e => onChange(e.target.value)}
      onBlur={e => onChange(snapToCategory(e.target.value, categories))}
    />
    <datalist id="law-category-options">
      {categories.map(c => <option key={c} value={c} />)}
    </datalist>
  </>
);

/** Warning under the title when other records already use it. */
export const DuplicateTitleWarning: React.FC<{ matches: TitleMatch[] }> = ({ matches }) => {
  if (matches.length === 0) return null;
  return (
    <div role="status" className="mt-2 flex gap-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden />
      <div>
        <p className="font-medium">
          {matches.length === 1 ? 'A law with this title already exists:' : 'Laws with this title already exist:'}
        </p>
        <ul className="mt-1 space-y-0.5">
          {matches.map(m => (
            <li key={m.id}>
              <Link to={`/admin/edit-law/${m.id}`} className="underline" target="_blank" rel="noreferrer">
                {m.title}{m.year ? ` (${m.year})` : ''}
              </Link>{' '}
              — {verificationLabel(m.verificationStatus)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
