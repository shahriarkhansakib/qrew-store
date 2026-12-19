import { Link } from 'react-router';

export interface BreadcrumbItem {
  label: string;
  to: string;
}

/** Semantic breadcrumb trail (`<nav>` + `<ol>`) with CSS-generated decorative slash dividers. */
export function Breadcrumbs({
  items,
  className = 'mb-4',
  tone = 'light',
}: {
  items: readonly BreadcrumbItem[];
  className?: string;
  tone?: 'light' | 'dark';
}) {
  if (items.length === 0) return null;
  const isDark = tone === 'dark';
  return (
    <nav
      aria-label="Breadcrumbs"
      className={`breadcrumb text-sm ${isDark ? 'text-stone-300' : 'text-stone-600'} ${className}`.trim()}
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
                    ? `font-medium wrap-break-word ${isDark ? 'text-white' : 'text-stone-900'}`
                    : `underline wrap-break-word ${isDark ? 'text-stone-300 hover:text-white' : 'hover:text-stone-900'}`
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
