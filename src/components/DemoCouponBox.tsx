import { type KeyboardEvent, useState } from 'react';
import { applyDemoCoupon, DEMO_COUPON_CODE } from '../lib/demo-preview';

interface DemoCouponBoxProps {
  idPrefix: string;
  subtotalMinor: number;
  appliedCode: string | null;
  onChangeCode: (code: string | null) => void;
}

/**
 * Demo-only coupon input (`DEMO10`). Uses a `<div>` and explicit `type="button"` controls
 * so it can live safely inside `CheckoutPage`'s `<form>` without triggering order submission.
 */
export function DemoCouponBox({
  idPrefix,
  subtotalMinor,
  appliedCode,
  onChangeCode,
}: DemoCouponBoxProps) {
  const [draft, setDraft] = useState(appliedCode ?? '');
  const [error, setError] = useState<string | null>(null);
  const inputId = `${idPrefix}-demo-coupon`;

  function apply() {
    const result = applyDemoCoupon(draft, subtotalMinor);
    if (!result.ok) {
      setError(result.message);
      onChangeCode(null);
      return;
    }
    setError(null);
    setDraft(result.code);
    onChangeCode(result.code);
  }

  function remove() {
    setError(null);
    setDraft('');
    onChangeCode(null);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      apply();
    }
  }

  return (
    <div>
      <label htmlFor={inputId} className="block text-xs font-medium text-stone-700">
        Have a coupon? (Demo — try <code className="font-mono">{DEMO_COUPON_CODE}</code>)
      </label>
      <div className="mt-1 flex flex-wrap gap-2">
        <input
          id={inputId}
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={DEMO_COUPON_CODE}
          className="input min-w-0 flex-1"
        />
        <button type="button" onClick={apply} className="btn shrink-0">
          Apply coupon
        </button>
        {appliedCode && (
          <button type="button" onClick={remove} className="btn shrink-0">
            Remove coupon
          </button>
        )}
      </div>
      {error && (
        <p role="status" className="mt-1 text-xs text-amber-800">
          {error}
        </p>
      )}
    </div>
  );
}
