import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { DemoSource } from './data/demoSource';
import { SupabaseSource } from './data/supabaseSource';
import type { DataSource } from './data/source';
import './styles.css';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const demo = import.meta.env.VITE_DEMO === 'true' || !url || !key;

const source: DataSource = demo ? new DemoSource() : new SupabaseSource(url!, key!);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App source={source} />
  </StrictMode>,
);

// Lets the app open from the home screen, and load when the connection is poor.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}
