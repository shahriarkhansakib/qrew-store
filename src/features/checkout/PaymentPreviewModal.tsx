import { useEffect, useRef } from 'react';
import { DemoApiNotice } from '../../components/DemoApiNotice';
import type { OnlinePaymentMethod } from '../../lib/demo-preview';

const METHOD_DETAILS: Record<OnlinePaymentMethod, { label: string; providerNote: string }> = {
  bkash: {
    label: 'bKash',
    providerNote: 'Tokenized bKash Checkout redirect and server-side execute/webhook callback.',
  },
  nagad: {
    label: 'Nagad',
    providerNote: 'Signed Nagad merchant payment session redirect and payment verification API.',
  },
  card: {
    label: 'Debit / Credit Card',
    providerNote:
      'Hosted payment gateway session (such as SSLCommerz or Stripe) with signed IPN/webhook verification.',
  },
};

interface PaymentPreviewModalProps {
  method: OnlinePaymentMethod | null;
  onClose: () => void;
}

/**
 * Native `<dialog>` preview explaining how online payment methods will connect once backend
 * gateway endpoints exist. Collects zero payment credentials and never submits an order.
 */
export function PaymentPreviewModal({ method, onClose }: PaymentPreviewModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (method) {
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
      }
    } else if (dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }, [method]);

  const info = method ? METHOD_DETAILS[method] : null;

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: native modal <dialog> handles Escape via showModal()
    <dialog
      ref={dialogRef}
      aria-labelledby="payment-preview-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      className="m-auto w-full max-w-md rounded-lg bg-white p-0 text-stone-900 shadow-xl backdrop:bg-stone-900/45"
    >
      {info && (
        <div className="space-y-4 p-4">
          <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-3">
            <h2 id="payment-preview-title" className="text-lg font-bold">
              {info.label} payment preview
            </h2>
            <button type="button" onClick={onClose} className="btn">
              Close
            </button>
          </div>

          <DemoApiNotice>
            Qrew&apos;s <code className="font-mono">POST /checkout</code> currently creates Cash on
            Delivery orders only. Online payment with {info.label} is not active yet.
          </DemoApiNotice>

          <div className="space-y-2 text-sm text-stone-700">
            <p className="font-medium text-stone-900">What backend integration will handle:</p>
            <ol className="list-decimal space-y-1 pl-5 text-xs">
              <li>{info.providerNote}</li>
              <li>
                Qrew creates a pending payment session on the server using private merchant
                credentials (never exposed in browser code).
              </li>
              <li>
                After payment, a verified gateway webhook marks the Qrew order as paid before
                confirming checkout.
              </li>
            </ol>
          </div>

          <div className="flex justify-end border-t border-stone-200 pt-3">
            <button type="button" onClick={onClose} className="btn btn-primary">
              Continue with Cash on Delivery
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
