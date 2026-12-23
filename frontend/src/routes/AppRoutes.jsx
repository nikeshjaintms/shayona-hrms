import { Suspense, lazy, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { ACTIONS, SUBJECTS, useAbility } from "@/ability";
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

const MyAttendancePage = lazy(() =>
  import("@/features/attendance/MyAttendancePage").then((m) => ({
    default: m.MyAttendancePage,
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

const RolesPermissionsPage = lazy(() =>
  import("@/features/rbac/RolesPermissionsPage").then((m) => ({
    default: m.RolesPermissionsPage,
  })),
);

const PermissionsPage = lazy(() =>
  import("@/features/rbac/PermissionsPage").then((m) => ({
    default: m.PermissionsPage,
  })),
);

const UsersPage = lazy(() =>
  import("@/features/users/UsersPage").then((m) => ({
    default: m.UsersPage,
  })),
);

const ProfilePage = lazy(() =>
  import("@/features/profile/ProfilePage").then((m) => ({
    default: m.ProfilePage,
  })),
);

export function AppRoutes() {
  const user = useSelector((state) => state.auth.user);
  const ability = useAbility();
  const canReadDepartments = ability.can(ACTIONS.READ, SUBJECTS.DEPARTMENT);
  const canReadDesignations = ability.can(ACTIONS.READ, SUBJECTS.DESIGNATION);
  const canReadContractors = ability.can(ACTIONS.READ, SUBJECTS.CONTRACTOR);
  const canReadEmployees = ability.can(ACTIONS.READ, SUBJECTS.EMPLOYEE);
  const canReadRoster = ability.can(ACTIONS.READ, SUBJECTS.ROSTER);
  const canReadAttendance = ability.can(ACTIONS.READ, SUBJECTS.ATTENDANCE);
  const canReadSalary = ability.can(ACTIONS.READ, SUBJECTS.SALARY);
  const canReadLocker = ability.can(ACTIONS.READ, SUBJECTS.LOCKER);
  const canReadUsers = ability.can(ACTIONS.READ, SUBJECTS.USER);
  const isAdmin = String(user?.role || "").toLowerCase() === "admin";
  const { data: healthData, isLoading: isCheckingHealth } = useGetHealthQuery();
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();

  const [activeItem, setActiveItem] = useState(getRouteFromLocation);
  const [preselectedContractor, setPreselectedContractor] = useState(null);

  const [hasUnsavedEmployeeForm, setHasUnsavedEmployeeForm] = useState(false);
  const activeView =
    (activeItem === ROUTES.ATTENDANCE && !canReadAttendance) ||
    (activeItem === ROUTES.SALARY && !canReadSalary) ||
    (activeItem === ROUTES.ROLES_PERMISSIONS && user?.role && !isAdmin) ||
    (activeItem === ROUTES.PERMISSIONS && user?.role && !isAdmin) ||
    (activeItem === ROUTES.USERS && !canReadUsers) ||
    (activeItem === ROUTES.LOCKER && !canReadLocker) ||
    (activeItem === ROUTES.DEPARTMENTS && !canReadDepartments) ||
    (activeItem === ROUTES.DESIGNATIONS && !canReadDesignations) ||
    (activeItem === ROUTES.CONTRACTORS && !canReadContractors) ||
    (activeItem === ROUTES.EMPLOYEES && !canReadEmployees)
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
            user={user}
            onNavigate={handleSelectRoute}
            onOpenEmployees={
              canReadEmployees
                ? () => handleSelectRoute(ROUTES.EMPLOYEES)
                : undefined
            }
            canAccessAttendance={canReadAttendance}
            canAccessRoster={canReadRoster}
          />
        )}

        {activeView === ROUTES.EMPLOYEES && canReadEmployees && (
          <EmployeesPage
            key={preselectedContractor?.id || "employees-default"}
            initialContractor={preselectedContractor}
            onClearInitialContractor={() => setPreselectedContractor(null)}
            onOpenContractors={() => handleSelectRoute(ROUTES.CONTRACTORS)}
            onUnsavedChange={setHasUnsavedEmployeeForm}
          />
        )}

        {activeView === ROUTES.CONTRACTORS && canReadContractors && (
          <ContractorsPage
            onAddEmployeeForContractor={handleAddEmployeeForContractor}
          />
        )}

        {activeView === ROUTES.DEPARTMENTS && canReadDepartments && (
          <DepartmentsPage />
        )}

        {activeView === ROUTES.DESIGNATIONS && canReadDesignations && (
          <DesignationsPage />
        )}
        {activeView === ROUTES.ATTENDANCE && canReadAttendance && (
          <AttendancePage />
        )}
        {activeView === ROUTES.MY_ATTENDANCE && (
          <MyAttendancePage
            onOpenAttendance={
              canReadAttendance
                ? () => handleSelectRoute(ROUTES.ATTENDANCE)
                : undefined
            }
          />
        )}
        {activeView === ROUTES.SALARY && canReadSalary && <SalaryPage />}
        {activeView === ROUTES.LOCKER && canReadLocker && <LockerPage />}
        {activeView === ROUTES.USERS && canReadUsers && <UsersPage />}
        {activeView === ROUTES.ROLES_PERMISSIONS && isAdmin && (
          <RolesPermissionsPage />
        )}
        {activeView === ROUTES.PERMISSIONS && isAdmin && <PermissionsPage />}
        {activeView === ROUTES.PROFILE && <ProfilePage />}
      </Suspense>
    </AppLayout>
  );
}
