import { describe, expect, it } from 'vitest';
import { mergeCategories, snapToCategory } from './lawEditorChecks';
import { pdfNameFromUrl, verificationLabel } from './documentLabels';

describe('mergeCategories', () => {
  it('drops blanks and case-insensitive repeats, keeping the first spelling, sorted', () => {
    expect(mergeCategories(['Judicial', ' criminal ', ''], ['judicial', 'Civil', 'Criminal']))
      .toEqual(['Civil', 'criminal', 'Judicial']);
  });
  it('accepts a missing list', () => {
    expect(mergeCategories(undefined, ['Land'])).toEqual(['Land']);
  });
});

describe('snapToCategory', () => {
  it('uses the listed spelling when the value matches ignoring case', () => {
    expect(snapToCategory('  constitutional ', ['Constitutional', 'Criminal'])).toBe('Constitutional');
  });
  it('keeps a new category, trimmed', () => {
    expect(snapToCategory(' Judicial / Courts ', ['Judicial'])).toBe('Judicial / Courts');
  });
});

describe('verificationLabel', () => {
  it('names each review status', () => {
    expect(verificationLabel('DRAFT')).toBe('Draft');
    expect(verificationLabel('UNDER_REVIEW')).toBe('Under review');
    expect(verificationLabel('PUBLISHED')).toBe('Published');
  });
  it('treats a missing status as Draft', () => {
    expect(verificationLabel(undefined)).toBe('Draft');
  });
});

describe('pdfNameFromUrl', () => {
  it('takes the decoded last path segment without the query', () => {
    expect(pdfNameFromUrl('https://files.example/laws/Penal%20Code%202008.pdf?sig=abc')).toBe('Penal Code 2008.pdf');
    expect(pdfNameFromUrl('/api/files/laws/judiciary-act.pdf')).toBe('judiciary-act.pdf');
  });
});
