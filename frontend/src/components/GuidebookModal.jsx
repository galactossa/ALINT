import { useEffect, useRef } from "react";
import { BookOpen, Download, ExternalLink, X } from "lucide-react";

const guidebookUrl = "/assets/Buku Panduan ALINT.pdf";

export default function GuidebookModal({ onClose }) {
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previousActiveElement = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const dialog = dialogRef.current;

    const getFocusableElements = () => [...(
      dialog?.querySelectorAll(
        'a[href], button:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])',
      ) || []
    )].filter((element) => element.getClientRects().length > 0);

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;

      const focusableElements = getFocusableElements();
      if (!focusableElements.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (
        event.shiftKey
        && (document.activeElement === firstElement || !dialog.contains(document.activeElement))
      ) {
        event.preventDefault();
        lastElement.focus();
      } else if (
        !event.shiftKey
        && (document.activeElement === lastElement || !dialog.contains(document.activeElement))
      ) {
        event.preventDefault();
        firstElement.focus();
      }
    }

    function keepFocusInside(event) {
      if (dialog && !dialog.contains(event.target)) {
        dialog.focus();
      }
    }

    document.body.style.overflow = "hidden";
    dialog?.focus();
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("focusin", keepFocusInside);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("focusin", keepFocusInside);
      if (
        previousActiveElement instanceof HTMLElement
        && previousActiveElement.isConnected
      ) {
        previousActiveElement.focus();
      }
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 backdrop-blur-sm sm:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guidebook-modal-title"
        tabIndex={-1}
        className="flex max-h-[calc(100dvh-1rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:max-h-[calc(100vh-3rem)]"
      >
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 p-3 dark:border-slate-700 sm:items-center sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            <BookOpen
              aria-hidden="true"
              className="h-8 w-8 shrink-0 text-[#1D4ED8]"
            />
            <div className="min-w-0">
              <h2
                id="guidebook-modal-title"
                className="text-sm font-bold text-slate-900 dark:text-white sm:text-base"
              >
                Buku Panduan Penggunaan ALINT
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
                25 Halaman - Panduan Fitur, Materi, Mini Quiz, dan Final Exam
              </p>
            </div>
          </div>

          <div className="flex w-full shrink-0 items-center justify-end gap-1.5 sm:w-auto sm:gap-2">
            <a
              href={guidebookUrl}
              download="Buku Panduan ALINT.pdf"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#1D4ED8] px-3 text-xs font-semibold text-white transition hover:bg-blue-800 sm:h-10 sm:px-4 sm:text-sm"
            >
              <Download aria-hidden="true" size={16} />
              <span className="sm:hidden">Unduh</span>
              <span className="hidden sm:inline">Download Buku Panduan</span>
            </a>
            <a
              href={guidebookUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="Buka buku panduan di tab baru"
              title="Buka di tab baru"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-300 text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800 sm:h-10 sm:w-10"
            >
              <ExternalLink aria-hidden="true" size={17} />
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup preview buku panduan"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 sm:h-10 sm:w-10"
            >
              <X aria-hidden="true" size={19} />
            </button>
          </div>
        </header>

        <div className="h-[68dvh] w-full min-h-0 bg-slate-100 dark:bg-slate-800 sm:h-[78vh]">
          <iframe
            src={`${guidebookUrl}#view=FitH`}
            title="Preview Buku Panduan ALINT"
            className="h-full w-full border-0"
          >
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-slate-700 dark:text-slate-200">
              <p>
                Browser Anda tidak mendukung preview PDF. Unduh buku panduan
                untuk membacanya.
              </p>
              <a
                href={guidebookUrl}
                download="Buku Panduan ALINT.pdf"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#1D4ED8] px-4 text-sm font-semibold text-white hover:bg-blue-800"
              >
                <Download aria-hidden="true" size={16} />
                Download Buku Panduan
              </a>
            </div>
          </iframe>
        </div>
      </section>
    </div>
  );
}
