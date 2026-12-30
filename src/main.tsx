import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Immediately check for new service worker updates & reload seamlessly once
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });
  navigator.serviceWorker.getRegistrations().then((regs) => {
    for (const reg of regs) {
      void reg.update();
    }
  }).catch(() => {});
}

createRoot(document.getElementById('root')!).render(<App />);
