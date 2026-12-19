interface TotalsBreakdownProps {
  formattedTotal: string;
  variant?: 'card' | 'embedded';
}

/**
 * Shared 3-row order totals breakdown (`Subtotal`, `Delivery fee: Charged on delivery`,
 * `Total (items)`) used on `/cart` (standalone card) and `/checkout` (inside `<details>`).
 */
export function TotalsBreakdown({ formattedTotal, variant = 'card' }: TotalsBreakdownProps) {
  const containerClass =
    variant === 'card'
      ? 'mt-4 space-y-1.5 rounded-lg border border-stone-200 bg-white p-3 text-sm'
      : 'space-y-1.5 border-t border-stone-200 p-3 text-sm';
  const totalRowClass =
    variant === 'card'
      ? 'flex flex-wrap justify-between gap-2 border-t border-stone-200 pt-2 text-base font-bold'
      : 'flex flex-wrap justify-between gap-2 border-t border-stone-200 pt-2 font-bold';

  return (
    <dl className={containerClass}>
      <div className="flex flex-wrap justify-between gap-2">
        <dt className="text-stone-600">Subtotal</dt>
        <dd>{formattedTotal}</dd>
      </div>
      <div className="flex flex-wrap justify-between gap-2">
        <dt className="text-stone-600">Delivery fee</dt>
        <dd className="text-stone-600">Charged on delivery</dd>
      </div>
      <div className={totalRowClass}>
        <dt>Total (items)</dt>
        <dd>{formattedTotal}</dd>
      </div>
    </dl>
  );
}
