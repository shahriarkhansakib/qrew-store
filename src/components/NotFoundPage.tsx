import { Link } from 'react-router';
import { useCatalog } from '../lib/app-context';
import { useDocumentTitle } from '../lib/use-document-title';

export function NotFoundPage() {
  useDocumentTitle('Page not found');
  const catalog = useCatalog();
  const categories = catalog.state.status === 'ready' ? catalog.state.data.categories : [];

  return (
    <section className="mx-auto max-w-lg py-12 text-center">
      <h1 className="text-2xl font-bold text-stone-900">Page not found</h1>
      <p className="mt-2 text-sm text-stone-600">
        The page you are looking for does not exist or may have moved.
      </p>
      <Link to="/" className="btn btn-primary mt-6">
        Back to shop
      </Link>

      {categories.length > 0 && (
        <div className="mt-8 border-t border-stone-200 pt-6">
          <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
            Browse categories
          </p>
          <nav
            aria-label="Not found categories"
            className="mt-3 flex flex-wrap justify-center gap-2"
          >
            {categories.map((name) => (
              <Link key={name} to={`/?category=${encodeURIComponent(name)}`} className="btn">
                {name}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </section>
  );
}
