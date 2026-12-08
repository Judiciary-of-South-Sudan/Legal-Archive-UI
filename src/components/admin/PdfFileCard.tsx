import React, { useMemo, useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { ExternalLink, FileText, Loader2 } from 'lucide-react';
import { resolveFileUrl } from '@/lib/apiClient';
import { pdfNameFromUrl } from '@/lib/documentLabels';

// Same CDN worker as PdfViewer; set here too because the admin forms load without it.
pdfjs.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

type Props = {
  /** A stored PDF's path or URL, or a file just attached in the form. */
  source: string | File;
  /** Shown above the card, e.g. "Current PDF" or "Attached PDF". */
  label: string;
};

/**
 * Name, size, page count and a first-page preview of a PDF, so editors can see what is
 * stored on a record and catch a wrong file before saving.
 */
const PdfFileCard: React.FC<Props> = ({ source, label }) => {
  const [pages, setPages] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  const isFile = typeof source !== 'string';
  const href = isFile ? undefined : resolveFileUrl(source);
  const name = isFile ? source.name : pdfNameFromUrl(source);
  // react-pdf compares `file` by identity, so keep it stable across renders.
  const file = useMemo(() => (isFile ? source : href), [isFile, source, href]);

  return (
    <div className="mt-2 rounded-md border p-3" aria-label={label}>
      <p className="text-xs font-medium text-muted-foreground mb-2">{label}</p>
      <div className="flex gap-3 items-start">
        <div className="w-20 shrink-0 overflow-hidden rounded border bg-white">
          {failed ? (
            <div className="flex h-24 items-center justify-center">
              <FileText className="h-6 w-6 text-muted-foreground" aria-hidden />
            </div>
          ) : (
            <Document
              file={file}
              suspense={false}
              onLoadSuccess={({ numPages }) => setPages(numPages)}
              onLoadError={() => setFailed(true)}
              loading={
                <div className="flex h-24 items-center justify-center">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden />
                </div>
              }
              error={null}
            >
              <Page pageNumber={1} width={80} suspense={false} renderTextLayer={false} renderAnnotationLayer={false} />
            </Document>
          )}
        </div>
        <div className="min-w-0 text-sm">
          <p className="font-medium break-all">{name}</p>
          <p className="text-muted-foreground">
            {[
              isFile ? `${(source.size / 1024 / 1024).toFixed(2)} MB` : null,
              pages !== null ? `${pages} ${pages === 1 ? 'page' : 'pages'}` : null,
              failed ? 'Preview unavailable' : null,
            ].filter(Boolean).join(' · ')}
          </p>
          {href && (
            <a href={href} target="_blank" rel="noreferrer"
              className="inline-flex items-center gap-1 text-primary hover:underline mt-1">
              Open PDF <ExternalLink className="h-3 w-3" aria-hidden />
            </a>
          )}
        </div>
      </div>
    </div>
  );
};

export default PdfFileCard;
