import { Link } from 'react-router';

export interface BreadcrumbItem {
  label: string;
  to: string;
}

/** Semantic breadcrumb trail (`<nav>` + `<ol>`) with CSS-generated decorative slash dividers. */
export function Breadcrumbs({
  items,
  className = 'mb-4',
}: {
  items: readonly BreadcrumbItem[];
  className?: string;
}) {
  if (items.length === 0) return null;
  return (
    <nav
      aria-label="Breadcrumbs"
      className={`breadcrumb text-sm text-stone-600 ${className}`.trim()}
    >
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, index) => {
          const isCurrent = index === items.length - 1;
          return (
            <li key={`${item.to}-${item.label}`} className="inline-flex items-center gap-1.5">
              <Link
                to={item.to}
                aria-current={isCurrent ? 'page' : undefined}
                className={
                  isCurrent
                    ? 'font-medium text-stone-900 wrap-break-word'
                    : 'underline hover:text-stone-900 wrap-break-word'
                }
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
