import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/**
 * Where a document came from. Both fields count towards the metadata score, so the
 * create forms offer them too (tracker #6), not only the edit forms.
 */
const SourceFields: React.FC<{
  sourceUrl: string;
  sourceProvenance: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  /** Wrapper class for each field, to match the form's grid. */
  className?: string;
}> = ({ sourceUrl, sourceProvenance, onChange, className = 'md:col-span-2' }) => (
  <>
    <div className={className}>
      <Label htmlFor="sourceUrl">Source URL</Label>
      <Input id="sourceUrl" name="sourceUrl" type="url" value={sourceUrl} onChange={onChange}
        placeholder="https://gazette.gov.ss/..." />
    </div>
    <div className={className}>
      <Label htmlFor="sourceProvenance">Source provenance</Label>
      <Input id="sourceProvenance" name="sourceProvenance" value={sourceProvenance} onChange={onChange}
        placeholder="e.g. Official Gazette of South Sudan, Vol. XV No. 23, 12 March 2019" />
    </div>
  </>
);

export default SourceFields;
