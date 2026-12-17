import { useState } from 'react';
import { MAX_QUANTITY } from '../lib/cart-store';

interface Props {
  id: string;
  label: string;
  value: number;
  /** Called with a whole number from 1 to 20 whenever the box holds one. */
  onCommit: (quantity: number) => void;
  className?: string;
}

/**
 * A quantity control with `-` / `+` stepper buttons and a number box that can be cleared while
 * typing. It only reports valid quantities (1 to 20); on blur it shows the real value again, so an
 * empty box never deletes a cart line or snaps back mid-edit.
 */
export function QuantityInput({
  id,
  label,
  value,
  onCommit,
  className = 'input w-16 text-center',
}: Props) {
  const [draft, setDraft] = useState<string | null>(null);

  function step(delta: number) {
    const next = Math.min(MAX_QUANTITY, Math.max(1, value + delta));
    setDraft(null);
    if (next !== value) onCommit(next);
  }

  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={() => step(-1)}
        disabled={value <= 1}
        aria-label={`Decrease ${label}`}
        className="btn min-h-11 min-w-11 px-0"
      >
        −
      </button>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_QUANTITY}
        value={draft ?? String(value)}
        onChange={(event) => {
          const raw = event.target.value;
          const next = Math.floor(Number(raw));
          if (raw !== '' && Number.isFinite(next) && next >= 1) {
            setDraft(null);
            onCommit(Math.min(MAX_QUANTITY, next));
          } else {
            setDraft(raw);
          }
        }}
        onBlur={() => setDraft(null)}
        className={className}
      />
      <button
        type="button"
        onClick={() => step(1)}
        disabled={value >= MAX_QUANTITY}
        aria-label={`Increase ${label}`}
        className="btn min-h-11 min-w-11 px-0"
      >
        +
      </button>
    </div>
  );
}
