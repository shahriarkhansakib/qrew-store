import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './App';
import { createApi } from './lib/api';
import { AppContext, type AppServices } from './lib/app-context';
import { createCartStore, defaultStorage } from './lib/cart-store';
import { createCatalogStore } from './lib/catalog-store';
import { ConfigError, readConfig } from './lib/config';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element in index.html');

function createServices(): AppServices {
  const config = readConfig();
  const api = createApi(config);
  return {
    config,
    api,
    cart: createCartStore(defaultStorage()),
    catalog: createCatalogStore(api),
  };
}

try {
  const services = createServices();
  createRoot(root).render(
    <StrictMode>
      <AppContext value={services}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AppContext>
    </StrictMode>,
  );
} catch (error) {
  if (!(error instanceof ConfigError)) throw error;
  createRoot(root).render(
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-xl font-bold">This site is not configured</h1>
      <ul className="mt-3 list-disc pl-5">
        {error.problems.map((problem) => (
          <li key={problem}>{problem}</li>
        ))}
      </ul>
      <p className="mt-3">Copy .env.example to .env.local and fill in the values.</p>
    </main>,
  );
}
