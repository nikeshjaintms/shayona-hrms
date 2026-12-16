import { Suspense, lazy } from 'react';
import { Loader2 } from 'lucide-react';
import { useSelector } from 'react-redux';
import shayonaLogo from '@/assets/shayona-logo.png';
import { useGetMeQuery } from '@/features/auth/authApi';

const LoginPage = lazy(() =>
  import('@/features/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);

function SessionFallback({ message = 'Verifying your HRMS session...' }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6">
      <div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 z-60 h-[3px]"
        style={{ background: 'var(--brand-prism-gradient)' }}
      />
      <img
        src={shayonaLogo}
        alt="Shayona Glass Decor"
        className="h-12 w-auto object-contain"
      />
      <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-primary" />
        <span>{message}</span>
      </div>
    </div>
  );
}

export function ProtectedRoute({ children }) {
  useGetMeQuery();
  const { isAuthenticated, isCheckingAuth } = useSelector((state) => state.auth);

  if (isCheckingAuth) {
    return <SessionFallback />;
  }

  if (!isAuthenticated) {
    return (
      <Suspense fallback={<SessionFallback message="Loading sign in..." />}>
        <LoginPage />
      </Suspense>
    );
  }

  return children;
}
