/** Shared decorative shopping-cart icon (`aria-hidden="true"`). */
export function CartIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="9" cy="20" r="1.5" />
      <circle cx="17" cy="20" r="1.5" />
      <path d="M3 4h2.2l2.2 10.5a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 7H6.2" />
    </svg>
  );
}
