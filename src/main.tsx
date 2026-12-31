import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthGate } from './context/AuthContext';
import { ConfirmProvider } from './context/ConfirmContext';
import { ToastProvider } from './context/ToastContext';
import { registerWorker } from './lib/notify';
import './index.css';

registerWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <ConfirmProvider>
        <AuthGate />
      </ConfirmProvider>
    </ToastProvider>
  </StrictMode>,
);
