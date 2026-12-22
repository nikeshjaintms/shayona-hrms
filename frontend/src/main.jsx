import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { Toaster } from 'sonner';
import { store } from '@/app/store';
import { ConfirmDialogHost } from '@/components/ui/confirm-dialog';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import './index.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <Provider store={store}>
        <App />
        <ConfirmDialogHost />
        <Toaster richColors position="top-right" closeButton />
      </Provider>
    </ErrorBoundary>
  </StrictMode>
);
