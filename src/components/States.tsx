import type { ReactNode } from 'react';
import { describeError } from '../lib/errors';

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <p role="status" className="py-12 text-center text-stone-600">
      {label}
    </p>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="py-12 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <div className="mt-2 text-stone-600">{children}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="py-12 text-center">
      <p className="text-red-700">{describeError(error).message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn mt-4">
          Try again
        </button>
      )}
    </div>
  );
}
