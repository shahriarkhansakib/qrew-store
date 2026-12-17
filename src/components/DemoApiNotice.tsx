import type { ReactNode } from 'react';

/**
 * Shared red notice banner marking client-walkthrough demo UI that displays
 * sample data and requires Qrew backend API integration before production use.
 */
export function DemoApiNotice({ children }: { children?: ReactNode }) {
  return (
    <div
      role="note"
      className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800"
    >
      <p className="font-semibold">Demo preview only — backend API integration required.</p>
      {children && <p className="mt-1 text-xs text-red-700">{children}</p>}
    </div>
  );
}
