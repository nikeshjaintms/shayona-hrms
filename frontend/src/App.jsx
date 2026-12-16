import { AppRoutes } from '@/routes/AppRoutes';
import { ProtectedRoute } from '@/routes/ProtectedRoute';

function App() {
  return (
    <ProtectedRoute>
      <AppRoutes />
    </ProtectedRoute>
  );
}

export default App;
