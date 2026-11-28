// How much optional reference metadata (gazette details, source, dates, summary…)
// a document has. Scored by DocumentQualityService on the API: each document type
// has 8 optional fields, so each one is worth 12.5%. Advisory only — it never
// blocks approval.

const FIELD_LABELS: Record<string, string> = {
  summary: 'Summary',
  gazetteVolume: 'Gazette volume',
  gazetteIssue: 'Gazette issue',
  gazetteDate: 'Gazette date',
  sourceUrl: 'Source URL',
  sourceProvenance: 'Source provenance',
  enactmentDate: 'Enactment date',
  commencementDate: 'Commencement date',
  coram: 'Coram',
  headnotes: 'Headnotes',
  legalPrinciples: 'Legal principles',
  judges: 'Judges',
  parties: 'Parties',
  issuingAuthority: 'Issuing authority',
  effectiveDate: 'Effective date',
  issuedBy: 'Issued by',
  personnel: 'Personnel',
};

export const COMPLETENESS_HELP =
  'Metadata % = how many of the 8 optional reference fields (gazette details, source, dates, summary) are filled in. It is a guide for the reviewer and does not block approval.';

const fieldLabel = (key: string) => FIELD_LABELS[key] ?? key;

const barColour = (value: number) =>
  value >= 75 ? 'bg-green-500' : value >= 40 ? 'bg-amber-500' : 'bg-red-500';

/** "Metadata ▬▬ 75%" — the bar colour flags low scores. */
export const CompletenessBadge = ({ value }: { value: number }) => (
  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
    Metadata
    <span className="h-1.5 w-12 rounded-full bg-muted overflow-hidden" aria-hidden="true">
      <span className={`h-full block rounded-full ${barColour(value)}`} style={{ width: `${value}%` }} />
    </span>
    {value}%
  </span>
);

/**
 * Names the empty fields in plain text, so the reason for the score is visible on
 * phones too (a hover tooltip is not).
 */
export const MissingFieldsNote = ({ fields, className = '' }: { fields?: string[]; className?: string }) => {
  // Older API builds don't send missingFields; show nothing rather than a wrong claim.
  if (!fields) return null;
  if (fields.length === 0) {
    return <p className={`text-xs text-muted-foreground ${className}`}>All optional metadata filled in.</p>;
  }
  return (
    <p className={`text-xs text-muted-foreground ${className}`}>
      <span className="font-medium text-foreground/80">Missing:</span> {fields.map(fieldLabel).join(', ')}
    </p>
  );
};
