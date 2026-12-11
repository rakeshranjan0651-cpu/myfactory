import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const rootEl = document.getElementById('root');

function showBootFallback(err: unknown) {
  if (!rootEl || rootEl.childElementCount > 0) return;
  const msg = err instanceof Error ? err.message : String(err);
  rootEl.innerHTML = `<div style="padding:24px;font-family:system-ui,sans-serif;max-width:600px;margin:40px auto;border:1px solid #e2e8f0;border-radius:8px;background:#fff;color:#0f172a">
    <h2 style="margin:0 0 8px;font-size:16px;color:#b91c1c">Unable to start ForgeOps</h2>
    <p style="margin:0;font-size:13px;color:#475569">${msg.replace(/</g, '&lt;')}</p>
  </div>`;
}

window.addEventListener('error', (e) => showBootFallback(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => showBootFallback(e.reason));

if (rootEl) {
  try {
    createRoot(rootEl).render(
      <StrictMode>
        <App />
      </StrictMode>
    );
  } catch (err) {
    showBootFallback(err);
  }
}
