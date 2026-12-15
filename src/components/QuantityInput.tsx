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
 * A number box that can be cleared while typing. It only reports valid quantities; on blur it shows the
 * real value again, so an empty box never deletes a cart line or snaps back mid-edit.
 */
export function QuantityInput({ id, label, value, onCommit, className = 'input w-20' }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <>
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
    </>
  );
}
