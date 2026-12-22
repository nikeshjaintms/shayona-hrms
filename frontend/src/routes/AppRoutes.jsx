import { Suspense, lazy, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { useGetHealthQuery, useLogoutMutation } from "@/features/auth/authApi";
import { confirmDiscardChanges } from "@/utils/confirmUnsavedChanges";
import {
  ROUTES,
  getPathForRoute,
  getRouteFromLocation,
  getRouteLabel,
} from "./routeConfig";

const ShiftDashboardPage = lazy(() =>
  import("@/features/rosters/ShiftDashboardPage").then((m) => ({
    default: m.ShiftDashboardPage,
  })),
);

const EmployeesPage = lazy(() =>
  import("@/features/employees/EmployeesPage").then((m) => ({
    default: m.EmployeesPage,
  })),
);

const ContractorsPage = lazy(() =>
  import("@/features/contractors/ContractorsPage").then((m) => ({
    default: m.ContractorsPage,
  })),
);

const DepartmentsPage = lazy(() =>
  import("@/features/department/DepartmentsPage").then((m) => ({
    default: m.DepartmentsPage,
  })),
);

const DesignationsPage = lazy(() =>
  import("@/features/designation/DesignationPage").then((m) => ({
    default: m.DesignationsPage,
  })),
);

const AttendancePage = lazy(() =>
  import("@/features/attendance/AttendancePage").then((m) => ({
    default: m.AttendancePage,
  })),
);

const SalaryPage = lazy(() =>
  import("@/features/salary/SalaryPage").then((m) => ({
    default: m.SalaryPage,
  })),
);

const LockerPage = lazy(() =>
  import("@/features/locker/LockerPage").then((m) => ({
    default: m.LockerPage,
  })),
);

const ProfilePage = lazy(() =>
  import("@/features/profile/ProfilePage").then((m) => ({
    default: m.ProfilePage,
  })),
);

export function AppRoutes() {
  const user = useSelector((state) => state.auth.user);
  const canAccessAdminOrHr = ["admin", "hr"].includes(
    String(user?.role || "").toLowerCase(),
  );
  const { data: healthData, isLoading: isCheckingHealth } = useGetHealthQuery();
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();

  const [activeItem, setActiveItem] = useState(getRouteFromLocation);
  const [preselectedContractor, setPreselectedContractor] = useState(null);

  const [hasUnsavedEmployeeForm, setHasUnsavedEmployeeForm] = useState(false);
  const activeView =
    (activeItem === ROUTES.ATTENDANCE || activeItem === ROUTES.SALARY) &&
    user?.role &&
    !canAccessAdminOrHr
      ? ROUTES.OVERVIEW
      : activeItem;

  useEffect(() => {
    const handlePopState = () => {
      setPreselectedContractor(null);
      setActiveItem(getRouteFromLocation());
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const apiStatus = isCheckingHealth
    ? "checking"
    : healthData?.status === "connected"
      ? "connected"
      : "standby";

  const navigateTo = (nextRoute, { replace = false } = {}) => {
    const targetPath = getPathForRoute(nextRoute);
    if (window.location.pathname !== targetPath) {
      if (replace) window.history.replaceState(null, "", targetPath);
      else window.history.pushState(null, "", targetPath);
    }
    setActiveItem(nextRoute);
  };

  useEffect(() => {
    if (activeView !== activeItem) {
      window.history.replaceState(null, "", getPathForRoute(activeView));
    }
  }, [activeItem, activeView]);

  const handleSelectRoute = async (nextRoute) => {
    if (
      nextRoute !== activeItem &&
      activeItem === ROUTES.EMPLOYEES &&
      !(await confirmDiscardChanges(hasUnsavedEmployeeForm))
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
      activeItem={activeView}
      activeLabel={getRouteLabel(activeView)}
      onSelectItem={handleSelectRoute}
      apiStatus={apiStatus}
      user={user}
      onLogout={handleLogout}
      isLoggingOut={isLoggingOut}
    >
      <Suspense fallback={<PageSkeleton />}>
        {activeView === ROUTES.OVERVIEW && (
          <ShiftDashboardPage
            onOpenEmployees={() => handleSelectRoute(ROUTES.EMPLOYEES)}
            canAccessAttendance={canAccessAdminOrHr}
          />
        )}

        {activeView === ROUTES.EMPLOYEES && (
          <EmployeesPage
            key={preselectedContractor?.id || "employees-default"}
            initialContractor={preselectedContractor}
            onClearInitialContractor={() => setPreselectedContractor(null)}
            onOpenContractors={() => handleSelectRoute(ROUTES.CONTRACTORS)}
            onUnsavedChange={setHasUnsavedEmployeeForm}
          />
        )}

        {activeView === ROUTES.CONTRACTORS && (
          <ContractorsPage
            onAddEmployeeForContractor={handleAddEmployeeForContractor}
          />
        )}

        {activeView === ROUTES.DEPARTMENTS && <DepartmentsPage />}

        {activeView === ROUTES.DESIGNATIONS && <DesignationsPage />}
        {activeView === ROUTES.ATTENDANCE && canAccessAdminOrHr && (
          <AttendancePage />
        )}
        {activeView === ROUTES.SALARY && canAccessAdminOrHr && <SalaryPage />}
        {activeView === ROUTES.LOCKER && <LockerPage />}
        {activeView === ROUTES.PROFILE && <ProfilePage />}
      </Suspense>
    </AppLayout>
  );
}
