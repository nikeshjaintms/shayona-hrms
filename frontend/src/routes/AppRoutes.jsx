import { Suspense, lazy, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import {
  useGetHealthQuery,
  useLogoutMutation,
} from '@/features/auth/authApi';
import { confirmDiscardChanges } from '@/utils/confirmUnsavedChanges';
import {
  ROUTES,
  getPathForRoute,
  getRouteFromLocation,
  getRouteLabel,
} from './routeConfig';

const ShiftDashboardPage = lazy(() =>
  import('@/features/rosters/ShiftDashboardPage').then((m) => ({
    default: m.ShiftDashboardPage,
  }))
);

const EmployeesPage = lazy(() =>
  import('@/features/employees/EmployeesPage').then((m) => ({
    default: m.EmployeesPage,
  }))
);

const ContractorsPage = lazy(() =>
  import('@/features/contractors/ContractorsPage').then((m) => ({
    default: m.ContractorsPage,
  }))
);

const DepartmentsPage = lazy(() =>
  import('@/features/department/DepartmentsPage').then((m) => ({
    default: m.DepartmentsPage,
  }))
);

const DesignationsPage = lazy(() =>
  import('@/features/designation/DesignationPage').then((m) => ({
    default: m.DesignationsPage,
  }))
);

export function AppRoutes() {
  const user = useSelector((state) => state.auth.user);
  const { data: healthData, isLoading: isCheckingHealth } = useGetHealthQuery();
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();

  const [activeItem, setActiveItem] = useState(getRouteFromLocation);
  const [preselectedContractor, setPreselectedContractor] = useState(null);

  const [hasUnsavedEmployeeForm, setHasUnsavedEmployeeForm] = useState(false);

  useEffect(() => {
    const handlePopState = () => {
      setPreselectedContractor(null);
      setActiveItem(getRouteFromLocation());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const apiStatus = isCheckingHealth
    ? 'checking'
    : healthData?.status === 'connected'
      ? 'connected'
      : 'standby';

  const navigateTo = (nextRoute, { replace = false } = {}) => {
    const targetPath = getPathForRoute(nextRoute);
    if (window.location.pathname !== targetPath) {
      if (replace) window.history.replaceState(null, '', targetPath);
      else window.history.pushState(null, '', targetPath);
    }
    setActiveItem(nextRoute);
  };

  const handleSelectRoute = (nextRoute) => {
    if (
      nextRoute !== activeItem &&
      activeItem === ROUTES.EMPLOYEES &&
      !confirmDiscardChanges(hasUnsavedEmployeeForm)
    ) {
      return;
    }
    if (nextRoute !== ROUTES.EMPLOYEES) {
      setPreselectedContractor(null);
    }
    navigateTo(nextRoute);
  };

  const handleLogout = async () => {
    await logout();
    setPreselectedContractor(null);
    navigateTo(ROUTES.OVERVIEW, { replace: true });
  };

  const handleAddEmployeeForContractor = (contractor) => {
    setPreselectedContractor(contractor);
    navigateTo(ROUTES.EMPLOYEES);
  };

  return (
    <AppLayout
      activeItem={activeItem}
      activeLabel={getRouteLabel(activeItem)}
      onSelectItem={handleSelectRoute}
      apiStatus={apiStatus}
      user={user}
      onLogout={handleLogout}
      isLoggingOut={isLoggingOut}
    >
      <Suspense fallback={<PageSkeleton />}>
        {activeItem === ROUTES.OVERVIEW && (
          <ShiftDashboardPage
            onOpenEmployees={() => handleSelectRoute(ROUTES.EMPLOYEES)}
          />
        )}

        {activeItem === ROUTES.EMPLOYEES && (
          <EmployeesPage
            key={preselectedContractor?.id || 'employees-default'}
            initialContractor={preselectedContractor}
            onClearInitialContractor={() => setPreselectedContractor(null)}
            onOpenContractors={() => handleSelectRoute(ROUTES.CONTRACTORS)}
            onUnsavedChange={setHasUnsavedEmployeeForm}
          />
        )}

        {activeItem === ROUTES.CONTRACTORS && (
          <ContractorsPage
            onAddEmployeeForContractor={handleAddEmployeeForContractor}
          />
        )}

          {activeItem === ROUTES.DEPARTMENTS && (
            <DepartmentsPage />
        )}

          {activeItem === ROUTES.DESIGNATIONS && <DesignationsPage />}
      </Suspense>
    </AppLayout>
  );
}
