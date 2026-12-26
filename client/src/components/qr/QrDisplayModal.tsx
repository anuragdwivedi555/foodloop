import { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, Check, RefreshCw, ShieldCheck, Clock } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';

interface QrDisplayModalProps {
  open: boolean;
  onClose: () => void;
  requestId: string | null;
  donationTitle?: string;
}

interface TokenData {
  tokenId: string;
  requestId: string;
  qrPayload: string;
  manualCode: string;
  codeHint: string;
  expiresAt: string;
  ttlMinutes: number;
}

export function QrDisplayModal({ open, onClose, requestId, donationTitle }: QrDisplayModalProps) {
  const { showToast } = useToast();
  const [tokenData, setTokenData] = useState<TokenData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [remainingSec, setRemainingSec] = useState(0);

  const generate = async () => {
    if (!requestId) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.post<TokenData>(`/handovers/${requestId}/token`);
      setTokenData(res.data);
      showToast('Single-use QR handover code ready.', 'success');
    } catch (err: any) {
      setError(err?.message || 'Unable to generate handover token.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && requestId) {
      generate();
    } else if (!open) {
      setTokenData(null);
      setError('');
      setCopied(false);
    }
  }, [open, requestId]);

  useEffect(() => {
    if (!tokenData?.expiresAt) return;
    const tick = () => {
      const secs = Math.max(0, Math.floor((new Date(tokenData.expiresAt).getTime() - Date.now()) / 1000));
      setRemainingSec(secs);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [tokenData?.expiresAt]);

  const handleCopy = async () => {
    if (!tokenData?.manualCode) return;
    await navigator.clipboard.writeText(tokenData.manualCode).catch(() => {});
    setCopied(true);
    showToast('Manual handover code copied.', 'info');
    setTimeout(() => setCopied(false), 2000);
  };

  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="QR Handover Pass"
      subtitle={donationTitle ? `Single-use code for "${donationTitle}"` : 'Show this code at physical handover'}
      maxWidthClass="max-w-md"
    >
      {loading && (
        <div className="py-12 text-center space-y-3">
          <div className="mx-auto h-10 w-10 rounded-full border-4 border-cream-200 border-t-forest-900 animate-spin" />
          <p className="text-sm text-stone-500">Generating secure single-use token...</p>
        </div>
      )}

      {!loading && error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 space-y-3">
          <p>{error}</p>
          <button
            type="button"
            onClick={generate}
            className="rounded-lg bg-forest-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-800"
          >
            Try Again
          </button>
        </div>
      )}

      {!loading && tokenData && (
        <div className="space-y-5 text-center">
          <div className="mx-auto inline-flex flex-col items-center rounded-2xl border border-cream-200 bg-white p-5 shadow-sm">
            <QRCodeSVG
              value={tokenData.qrPayload}
              size={210}
              bgColor="#FFFFFF"
              fgColor="#143A2A"
              level="M"
            />
          </div>

          <div className="flex items-center justify-center gap-2 text-xs font-semibold text-forest-800">
            <Clock className="w-4 h-4" />
            {remainingSec > 0 ? (
              <span>
                Expires in {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </span>
            ) : (
              <span className="text-rose-700">Expired — regenerate a fresh code</span>
            )}
          </div>

          <div className="rounded-xl border border-cream-200 bg-cream-50 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Manual Fallback Code
            </p>
            <div className="mt-2 flex items-center justify-center gap-2">
              <code className="font-mono text-xl font-bold tracking-widest text-forest-900">
                {tokenData.manualCode}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy manual code"
                className="rounded-lg border border-cream-200 bg-white p-2 text-stone-600 hover:text-forest-900 transition"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-forest-50 border border-forest-100 p-3 text-left text-xs text-forest-900">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-forest-800" />
            <span>
              <strong>Zero personal data inside QR.</strong> This random single-use token is stored only as a SHA-256 hash on the server and becomes invalid immediately after handover confirmation.
            </span>
          </div>

          <button
            type="button"
            onClick={generate}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-cream-200 px-4 py-2.5 text-sm font-semibold text-forest-900 hover:bg-cream-100 transition"
          >
            <RefreshCw className="w-4 h-4" />
            Regenerate Fresh Code (revokes previous)
          </button>
        </div>
      )}
    </Modal>
  );
}
