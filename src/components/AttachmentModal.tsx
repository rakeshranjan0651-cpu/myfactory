import { useEffect, useState } from 'react';
import { Download, ExternalLink, FileText, X } from 'lucide-react';
import { getViewableAttachmentUrl, isImageAttachment } from '../utils/attachments';

export function AttachmentModal({
  url,
  fileName,
  onClose,
}: {
  url: string | null;
  fileName: string | null;
  onClose: () => void;
}) {
  const [viewHref, setViewHref] = useState<string | null>(null);

  useEffect(() => {
    if (!url) {
      setViewHref(null);
      return;
    }
    const { href, revokeLater } = getViewableAttachmentUrl(url);
    setViewHref(href);
    return () => {
      if (revokeLater) {
        URL.revokeObjectURL(href);
      }
    };
  }, [url]);

  if (!url || !viewHref) return null;

  const isImg = isImageAttachment(url, fileName);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4">
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
            <span className="text-sm font-semibold text-slate-900 truncate">
              {fileName || 'Document Attachment'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={viewHref}
              download={fileName || 'attachment'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download</span>
            </a>
            <a
              href={viewHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open Tab</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close attachment preview"
              className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-100 p-4 flex items-center justify-center min-h-[360px]">
          {isImg ? (
            <img
              src={viewHref}
              alt={fileName || 'Uploaded receipt'}
              className="max-w-full max-h-[75vh] rounded border border-slate-200 bg-white object-contain"
            />
          ) : (
            <iframe
              src={viewHref}
              title={fileName || 'Uploaded document'}
              className="w-full h-[72vh] rounded border border-slate-200 bg-white"
            />
          )}
        </div>
      </div>
    </div>
  );
}
