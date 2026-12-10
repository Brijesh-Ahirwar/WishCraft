import { Check, Copy, Download, ExternalLink, MessageCircle, X } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { buildWhatsAppShareUrl } from '../utils/wishcraftLogic';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipientName: string;
  slug: string;
}

export function ShareModal({ isOpen, onClose, recipientName, slug }: ShareModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const publicUrl = `${window.location.origin}/birthday/${slug}`;

  useEffect(() => {
    if (!isOpen || !slug) return;
    QRCode.toDataURL(publicUrl, {
      width: 320,
      margin: 2,
      color: {
        dark: '#080711',
        light: '#FFFFFF',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error('QR generation error:', err));
  }, [isOpen, slug, publicUrl]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `wishcraft-${slug}-qr.png`;
    link.click();
  };

  const whatsappUrl = buildWhatsAppShareUrl(recipientName, publicUrl);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#111025] border border-white/10 p-6 text-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="share-modal-title" className="font-display text-xl font-semibold">
              Share {recipientName}&rsquo;s Surprise
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Send the link directly or download the scannable QR card.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-white hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col items-center rounded-xl bg-white p-5 mb-5">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR code for ${recipientName}'s birthday website`}
              className="w-48 h-48 object-contain"
            />
          ) : (
            <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-500">
              Generating QR code...
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-[#080711] border border-white/10 px-3 py-2.5 mb-5">
          <span className="font-mono text-xs text-slate-300 truncate flex-1">{publicUrl}</span>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/15 text-xs font-medium text-white shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleDownloadQr}
            disabled={!qrDataUrl}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-sm font-medium transition-colors"
          >
            <Download className="w-4 h-4" />
            Download QR PNG
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            Share on WhatsApp
          </a>
        </div>

        <div className="mt-4 pt-4 border-t border-white/10 flex justify-end">
          <a
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 hover:text-white"
          >
            Open public birthday page
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
