import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Document, Page, Thumbnail, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import { ChevronLeft, ChevronRight, Loader2, Maximize2, Minimize2, MoveHorizontal, ZoomIn, ZoomOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';

// CDN worker — avoids the new URL() Vite trick that fails on mobile Safari
pdfjs.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

// Only render pages within ±WINDOW of the current page; rest are white placeholders
const WINDOW = 5;

// Zoom steps relative to "fit width" (1).
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2];

// Height of the sticky toolbar (h-11); the thumbnail column sits below it.
const TOOLBAR_PX = 44;

type Props = {
  url: string;
  fullHeight?: boolean;
  showThumbnails?: boolean;
};

const PdfViewer: React.FC<Props> = ({ url, fullHeight = false, showThumbnails = true }) => {
  const { t, i18n } = useTranslation();
  const isRtl = i18n.dir() === 'rtl';
  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [isFull, setIsFull] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const pagesAreaRef = useRef<HTMLDivElement>(null);
  // Safe initial value prevents react-pdf <Page> from rendering at its natural PDF width
  // (~595px) before the container is measured, which caused horizontal scroll on mobile.
  const [containerWidth, setContainerWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth - 32 : 300
  );
  const thumbnailRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});

  // Pages scroll inside the viewer (not the window) on /document pages and in full screen.
  const ownScroll = fullHeight || isFull;

  // Set up ResizeObserver after the PDF loads (numPages > 0).
  // react-pdf's Document does not render children while loading, so pagesAreaRef.current
  // is null on first mount — the effect must re-run once children are in the DOM.
  useEffect(() => {
    const el = pagesAreaRef.current;
    if (!el) return;
    const measured = el.getBoundingClientRect().width;
    if (measured > 0) setContainerWidth(measured);
    const observer = new ResizeObserver(([entry]) => {
      setContainerWidth(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [numPages, isFull]);

  // IntersectionObserver: update active page as user scrolls
  useEffect(() => {
    if (numPages === 0) return;
    const observers: IntersectionObserver[] = [];
    for (let n = 1; n <= numPages; n++) {
      const el = pageRefs.current[n];
      if (!el) continue;
      const obs = new IntersectionObserver(
        ([entry]) => { if (entry.isIntersecting) setPageNumber(n); },
        { threshold: 0.4 }
      );
      obs.observe(el);
      observers.push(obs);
    }
    return () => observers.forEach(obs => obs.disconnect());
  }, [numPages, isFull]);

  // Keep active thumbnail scrolled into view in the sidebar
  useEffect(() => {
    thumbnailRefs.current[pageNumber]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [pageNumber]);

  const goToPage = useCallback((n: number) => {
    const clamped = Math.max(1, Math.min(n, numPages));
    setPageNumber(clamped);
    pageRefs.current[clamped]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [numPages]);

  // ── Full screen ────────────────────────────────────────────────────────────
  // The viewer always becomes a fixed full-window overlay; where the Fullscreen API
  // exists (not iPhone Safari) it also hides the browser UI.
  const exitFull = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    setIsFull(false);
  }, []);

  const enterFull = useCallback(() => {
    setIsFull(true);
    const el = rootRef.current;
    if (el?.requestFullscreen) void el.requestFullscreen().catch(() => {});
  }, []);

  useEffect(() => {
    if (!isFull) return;
    const onFsChange = () => { if (!document.fullscreenElement) setIsFull(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') exitFull(); };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKey);
    };
  }, [isFull, exitFull]);

  // ── Toolbar ────────────────────────────────────────────────────────────────
  const zoomIndex = ZOOMS.indexOf(zoom);
  const btn =
    'flex h-8 w-8 items-center justify-center rounded-md text-foreground/80 transition-colors hover:bg-muted disabled:opacity-40 disabled:hover:bg-transparent';

  const toolbar = (
    <div
      className={`z-30 flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-background/95 px-2 backdrop-blur ${
        ownScroll ? '' : 'sticky transition-[top] duration-300 ease-out motion-reduce:transition-none'
      }`}
      style={ownScroll ? undefined : { top: 'var(--app-header-offset, 0px)' }}
    >
      <div className="flex items-center gap-1">
        <button className={btn} onClick={() => goToPage(pageNumber - 1)} disabled={pageNumber <= 1} aria-label={t('pdf_viewer.prev_page')} title={t('pdf_viewer.prev_page')}>
          {isRtl ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
        <span className="min-w-[3.5rem] text-center text-xs font-medium tabular-nums" aria-live="polite">
          {numPages > 0 ? `${pageNumber} / ${numPages}` : '–'}
        </span>
        <button className={btn} onClick={() => goToPage(pageNumber + 1)} disabled={pageNumber >= numPages} aria-label={t('pdf_viewer.next_page')} title={t('pdf_viewer.next_page')}>
          {isRtl ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
      </div>

      <div className="flex items-center gap-1">
        <button className={btn} onClick={() => setZoom(ZOOMS[zoomIndex - 1])} disabled={zoomIndex <= 0} aria-label={t('pdf_viewer.zoom_out')} title={t('pdf_viewer.zoom_out')}>
          <ZoomOut className="h-4 w-4" />
        </button>
        <span className="hidden w-11 text-center text-xs tabular-nums text-muted-foreground sm:inline">{Math.round(zoom * 100)}%</span>
        <button className={btn} onClick={() => setZoom(ZOOMS[zoomIndex + 1])} disabled={zoomIndex >= ZOOMS.length - 1} aria-label={t('pdf_viewer.zoom_in')} title={t('pdf_viewer.zoom_in')}>
          <ZoomIn className="h-4 w-4" />
        </button>
        <button className={btn} onClick={() => setZoom(1)} disabled={zoom === 1} aria-label={t('pdf_viewer.fit_width')} title={t('pdf_viewer.fit_width')}>
          <MoveHorizontal className="h-4 w-4" />
        </button>
        <span className="mx-1 h-5 w-px bg-border" aria-hidden />
        <button
          className={btn}
          onClick={isFull ? exitFull : enterFull}
          aria-label={isFull ? t('pdf_viewer.exit_fullscreen') : t('pdf_viewer.fullscreen')}
          title={isFull ? t('pdf_viewer.exit_fullscreen') : t('pdf_viewer.fullscreen')}
        >
          {isFull ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );

  // ── Pages ──────────────────────────────────────────────────────────────────
  const fitRatio = ownScroll ? 0.92 : 0.97;
  const pageWidth = Math.floor(containerWidth * fitRatio * zoom);
  const pageShadow = 'shadow-[0_2px_8px_rgba(0,0,0,0.15)]';
  // Keep a page jumped to from the toolbar clear of the sticky header + toolbar.
  const scrollMargin = ownScroll ? undefined : `calc(var(--app-header-offset, 0px) + ${TOOLBAR_PX + 8}px)`;

  const thumbnails = showThumbnails && numPages > 0 && (
    <div
      className={`hidden w-40 shrink-0 flex-col items-center gap-2 overflow-y-auto border-r border-border bg-muted/40 py-4 md:flex ${
        ownScroll ? '' : 'sticky transition-[top] duration-300 ease-out motion-reduce:transition-none'
      }`}
      style={ownScroll ? undefined : {
        top: `calc(var(--app-header-offset, 0px) + ${TOOLBAR_PX}px)`,
        height: `calc(100vh - var(--app-header-offset, 0px) - ${TOOLBAR_PX}px)`,
      }}
    >
      {Array.from({ length: numPages }, (_, i) => {
        const n = i + 1;
        return (
          <button key={n} ref={el => { thumbnailRefs.current[n] = el; }} onClick={() => goToPage(n)}
            className={`flex w-full flex-col items-center gap-1 rounded-md px-2 py-1.5 transition-all ${
              pageNumber === n ? 'bg-primary/10 ring-1 ring-primary/40' : 'hover:bg-muted'
            }`}>
            <Thumbnail pageNumber={n} width={112} suspense={false} />
            <span className="text-[11px] tabular-nums text-muted-foreground">{n}</span>
          </button>
        );
      })}
    </div>
  );

  const pages = (
    <div
      ref={pagesAreaRef}
      className={`flex flex-1 flex-col gap-5 overflow-x-auto bg-[#e8e8e8] py-6 dark:bg-neutral-800 ${ownScroll ? 'overflow-y-auto' : ''}`}
    >
      {numPages > 0 && Array.from({ length: numPages }, (_, i) => {
        const n = i + 1;
        const inWindow = Math.abs(n - pageNumber) <= WINDOW;
        return (
          // w-max + min-w-full: centred at fit width, scrollable (not clipped) when zoomed in
          <div key={n} ref={el => { pageRefs.current[n] = el; }} className="flex w-max min-w-full justify-center px-2"
            style={{ scrollMarginTop: scrollMargin }}>
            {inWindow
              ? <Page pageNumber={n} width={pageWidth} suspense={false} renderTextLayer renderAnnotationLayer className={pageShadow} />
              : <div style={{ width: pageWidth, height: Math.floor(pageWidth * 1.414) }} className={`bg-white ${pageShadow}`} />
            }
          </div>
        );
      })}
      <div className="h-8 shrink-0" />
    </div>
  );

  const rootClass = isFull
    ? 'fixed inset-0 z-[70] flex flex-col bg-background'
    : fullHeight
      ? 'flex h-full flex-col overflow-hidden'
      : 'flex w-full flex-col';

  return (
    <div ref={rootRef} className={rootClass}>
      {toolbar}
      {/* suspense={false}: a broken PDF shows the error message instead of crashing the page. */}
      <Document
        file={url}
        suspense={false}
        onLoadSuccess={({ numPages: n }) => { setNumPages(n); setPageNumber(1); }}
        loading={<div className="flex w-full items-center justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}
        error={<div className="flex w-full items-center justify-center py-24 text-sm text-destructive">{t('pdf_viewer.load_error')}</div>}
        className={`flex w-full ${ownScroll ? 'min-h-0 flex-1 overflow-hidden' : 'items-start'}`}
      >
        {thumbnails}
        {pages}
      </Document>
    </div>
  );
};

export default PdfViewer;
