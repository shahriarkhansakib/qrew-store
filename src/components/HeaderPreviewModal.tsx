import { useEffect, useRef } from 'react';
import type { HeaderPreviewKind } from '../lib/demo-preview';
import { DemoApiNotice } from './DemoApiNotice';

interface HeaderPreviewModalProps {
  kind: HeaderPreviewKind | null;
  onClose: () => void;
}

const SAMPLE_WISHLIST_ITEMS = [
  { id: 'demo-1', name: 'Handloom Cotton Panjabi (Demo)', price: 'BDT 1,450.00' },
  { id: 'demo-2', name: 'Jute Everyday Tote (Demo)', price: 'BDT 480.00' },
] as const;

/**
 * Native `<dialog>` preview for header Sign In and Wishlist buttons.
 * Collects zero passwords, emails, or OTPs and explains required backend APIs.
 */
export function HeaderPreviewModal({ kind, onClose }: HeaderPreviewModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (kind) {
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
      }
    } else if (dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }, [kind]);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: native modal <dialog> handles Escape via showModal()
    <dialog
      ref={dialogRef}
      aria-labelledby="header-preview-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      className="m-auto w-full max-w-md rounded-lg bg-white p-0 text-stone-900 shadow-xl backdrop:bg-stone-900/45"
    >
      {kind === 'signin' && (
        <div className="space-y-4 p-4">
          <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-3">
            <h2 id="header-preview-title" className="text-lg font-bold">
              Customer sign-in preview
            </h2>
            <button type="button" onClick={onClose} className="btn">
              Close
            </button>
          </div>

          <DemoApiNotice>
            Qrew&apos;s Storefront API currently supports guest Cash-on-Delivery checkout only.
            Customer authentication, sessions, and account order history APIs are not available yet.
          </DemoApiNotice>

          <div className="space-y-2 text-sm text-stone-700">
            <p className="font-medium text-stone-900">What customer accounts will enable:</p>
            <ul className="list-disc space-y-1 pl-5 text-xs">
              <li>Verified mobile or email login backed by Qrew customer sessions.</li>
              <li>Saved delivery addresses synced across devices.</li>
              <li>Full order history and live delivery status updates.</li>
            </ul>
          </div>

          <div className="flex justify-end border-t border-stone-200 pt-3">
            <button type="button" onClick={onClose} className="btn btn-primary">
              Continue as guest
            </button>
          </div>
        </div>
      )}

      {kind === 'wishlist' && (
        <div className="space-y-4 p-4">
          <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-3">
            <h2 id="header-preview-title" className="text-lg font-bold">
              Saved wishlist preview
            </h2>
            <button type="button" onClick={onClose} className="btn">
              Close
            </button>
          </div>

          <DemoApiNotice>
            Persistent cross-device wishlists require customer account and wishlist API endpoints in
            Qrew. The items shown below are fictional sample data.
          </DemoApiNotice>

          <ul className="divide-y divide-stone-200 rounded-md border border-dashed border-stone-300 bg-stone-50 text-sm">
            {SAMPLE_WISHLIST_ITEMS.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-2 p-3">
                <span className="font-medium text-stone-900">{item.name}</span>
                <span className="shrink-0 text-xs text-stone-600">{item.price}</span>
              </li>
            ))}
          </ul>

          <div className="flex justify-end border-t border-stone-200 pt-3">
            <button type="button" onClick={onClose} className="btn btn-primary">
              Close preview
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
