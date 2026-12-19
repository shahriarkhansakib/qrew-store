import { type ReactNode, useEffect, useRef } from 'react';

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  className: string;
  children: ReactNode;
}

/**
 * Shared native modal `<dialog>` wrapper using `showModal()` for top-layer rendering,
 * focus containment, `Esc` dismissal, and backdrop click-to-close (with jsdom fallback).
 */
export function ModalDialog({ open, onClose, labelledBy, className, children }: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
      }
    } else if (dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }, [open]);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: native modal <dialog> handles Escape via showModal()
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      onClose={onClose}
      onClick={(event) => {
        // Clicking the ::backdrop targets the <dialog> element itself.
        if (event.target === dialogRef.current) onClose();
      }}
      className={className}
    >
      {children}
    </dialog>
  );
}
