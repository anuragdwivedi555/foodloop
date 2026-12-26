import { useState, useEffect, useRef, useId } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, Keyboard, CheckCircle2, AlertCircle } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  requestId?: string;
  donationTitle?: string;
  onVerified: () => void;
}

export function QrScannerModal({
  open,
  onClose,
  requestId,
  donationTitle,
  onVerified,
}: QrScannerModalProps) {
  const { showToast } = useToast();
  const [mode, setMode] = useState<'camera' | 'manual'>('manual');
  const [manualCode, setManualCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successInfo, setSuccessInfo] = useState<{
    donationTitle: string;
    quantity: number;
    unit: string;
    verifiedBy: string;
    verifiedMethod: string;
  } | null>(null);
  const [cameraError, setCameraError] = useState('');
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const readerId = useId().replace(/:/g, '');

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // ignore cleanup errors
      }
      scannerRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      setError('');
      setCameraError('');
      setManualCode('');
      setSuccessInfo(null);
      setMode('manual');
    }
    return () => {
      stopCamera();
    };
  }, [open]);

  const submitVerification = async (payload: { token?: string; code?: string }) => {
    setSubmitting(true);
    setError('');
    try {
      const res = await api.post('/handovers/verify', {
        ...payload,
        ...(requestId ? { requestId } : {}),
      });
      await stopCamera();
      setSuccessInfo(res.data);
      showToast('Handover verified and completed!', 'success');
      onVerified();
    } catch (err: any) {
      setError(err?.message || 'Verification failed. Check the code and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!open || mode !== 'camera' || successInfo) {
      stopCamera();
      return;
    }

    let cancelled = false;
    setCameraError('');

    const start = async () => {
      await new Promise((r) => setTimeout(r, 150));
      if (cancelled) return;
      try {
        const scanner = new Html5Qrcode(`qr-reader-${readerId}`);
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            if (!cancelled) {
              stopCamera();
              submitVerification({ token: decodedText });
            }
          },
          () => {
            // frame scan errors are expected continuously
          }
        );
      } catch (err: any) {
        if (!cancelled) {
          setCameraError(
            'Camera access was unavailable or denied. Use the Manual Code tab below to complete handover verification.'
          );
        }
      }
    };

    start();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, mode, successInfo]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Verify Food Handover"
      subtitle={donationTitle ? `Confirm handover for "${donationTitle}"` : 'Scan QR pass or enter manual fallback code'}
      maxWidthClass="max-w-md"
    >
      {successInfo ? (
        <div className="py-6 text-center space-y-4 animate-fade-in">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <h3 className="font-display text-xl font-bold text-forest-900">Handover Confirmed</h3>
            <p className="mt-1 text-sm text-stone-600">
              {successInfo.quantity} {successInfo.unit} of <strong>{successInfo.donationTitle}</strong> verified via{' '}
              {successInfo.verifiedMethod === 'qr' ? 'QR scan' : 'manual code'}.
            </p>
            <p className="mt-1 text-xs text-stone-500">Verified by {successInfo.verifiedBy}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-forest-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-800 transition"
          >
            Done
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-cream-100 p-1">
            <button
              type="button"
              onClick={() => {
                setError('');
                setMode('camera');
              }}
              className={`inline-flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'camera' ? 'bg-white text-forest-900 shadow-sm' : 'text-stone-600 hover:text-forest-900'
              }`}
            >
              <Camera className="w-4 h-4" />
              Scan Camera QR
            </button>
            <button
              type="button"
              onClick={() => {
                setError('');
                setMode('manual');
              }}
              className={`inline-flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'manual' ? 'bg-white text-forest-900 shadow-sm' : 'text-stone-600 hover:text-forest-900'
              }`}
            >
              <Keyboard className="w-4 h-4" />
              Manual Code
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'camera' ? (
            <div className="space-y-3">
              {cameraError ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                  {cameraError}
                </div>
              ) : (
                <div
                  id={`qr-reader-${readerId}`}
                  className="overflow-hidden rounded-xl border border-cream-200 bg-forest-950/5 min-h-[240px]"
                />
              )}
              <p className="text-center text-xs text-stone-500">
                Point your camera at the single-use FoodLoop QR code shown by the receiving NGO or donor.
              </p>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!manualCode.trim()) return;
                submitVerification({ code: manualCode.trim() });
              }}
              className="space-y-4"
            >
              <div>
                <label htmlFor="manual-handover-code" className="block text-sm font-semibold text-forest-900 mb-1.5">
                  Handover Verification Code
                </label>
                <input
                  id="manual-handover-code"
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                  placeholder="FL-XXXX-XXXX"
                  autoComplete="off"
                  className="w-full rounded-xl border border-cream-200 bg-cream-50 px-4 py-3 text-center font-mono text-lg font-bold tracking-widest text-forest-900 placeholder:text-stone-400 focus:border-forest-800 focus:bg-white focus:outline-none"
                />
                <p className="mt-1.5 text-xs text-stone-500">
                  Ask the donor or NGO to open their QR Handover Pass and share the 8-character fallback code.
                </p>
              </div>
              <button
                type="submit"
                disabled={submitting || manualCode.trim().length < 6}
                className="w-full rounded-xl bg-forest-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-800 disabled:opacity-50 transition"
              >
                {submitting ? 'Verifying on server...' : 'Verify & Complete Handover'}
              </button>
            </form>
          )}
        </div>
      )}
    </Modal>
  );
}
