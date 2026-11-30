import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register offline Service Worker for full offline play & Play Store TWA/PWA compliance
registerSW({ immediate: true });

// Request persistent offline storage so Workbox caches & local saves stay intact within 1GB device budget
if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
  navigator.storage.persist().catch(() => {});
}

createRoot(document.getElementById('root')!).render(<App />);
