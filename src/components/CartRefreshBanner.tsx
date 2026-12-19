interface CartRefreshBannerProps {
  checking: boolean;
  unchecked: boolean;
  onRetry: () => void;
  className?: string;
}

/** Shared `aria-live` status banner for cart price/availability re-checks. */
export function CartRefreshBanner({
  checking,
  unchecked,
  onRetry,
  className = 'text-sm text-stone-600',
}: CartRefreshBannerProps) {
  return (
    <div aria-live="polite" className={className}>
      {checking && <p>Checking prices and availability…</p>}
      {!checking && unchecked && (
        <p>
          We could not check some items.{' '}
          <button type="button" onClick={onRetry} className="underline">
            Try again
          </button>
        </p>
      )}
    </div>
  );
}
