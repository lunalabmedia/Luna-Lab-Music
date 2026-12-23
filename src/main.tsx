import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

const rootEl = document.getElementById('root')!;

function showStartupError(err: unknown) {
  if (rootEl.childElementCount > 0) return;
  const msg = err instanceof Error ? err.message : String(err);
  const box = document.createElement('div');
  box.style.cssText =
    'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,sans-serif;background:#fff;color:#1d1d1f';
  const card = document.createElement('div');
  card.style.cssText =
    'max-width:440px;width:100%;border:1px solid rgba(0,0,0,0.1);border-radius:16px;padding:24px;box-shadow:0 4px 20px rgba(0,0,0,0.06)';
  const title = document.createElement('h1');
  title.textContent = 'Luna Lab Music failed to start';
  title.style.cssText = 'margin:0 0 8px;font-size:18px;font-weight:700;color:#fa243c';
  const detail = document.createElement('p');
  detail.textContent = msg;
  detail.style.cssText = 'margin:0;font-size:13px;line-height:1.5;color:#6e6e73;word-break:break-word';
  card.append(title, detail);
  box.append(card);
  rootEl.replaceChildren(box);
}

window.addEventListener('error', (event) => {
  showStartupError(event.error || event.message);
});

window.addEventListener('unhandledrejection', (event) => {
  showStartupError(event.reason);
});

createRoot(rootEl).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

// Register service worker after mount so any SW error cannot block rendering
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    registerSW({
      immediate: true,
      onRegisterError(error) {
        console.warn('Service worker registration skipped:', error);
      },
    });
  } catch (error) {
    console.warn('Service worker setup skipped:', error);
  }
}
