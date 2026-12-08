// The API sends LocalDateTime values in UTC without a zone (e.g. "2026-12-08T13:11:41.490919").
// `new Date()` would read those as local time, so mark them as UTC first.
// Date-only values (YYYY-MM-DD) and strings that already carry an offset are left alone.
export const parseApiTimestamp = (iso: string): Date => {
  const hasTime = /T\d{2}:\d{2}/.test(iso);
  const hasZone = /(Z|[+-]\d{2}(:?\d{2})?)$/i.test(iso);
  return new Date(hasTime && !hasZone ? `${iso}Z` : iso);
};
