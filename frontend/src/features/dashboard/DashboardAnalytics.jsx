import { useState } from 'react';
import { AlertBanner } from '@/components/ui/alert-banner';
import { AdminDashboard } from './AdminDashboard';
import { EmployeeDashboard } from './EmployeeDashboard';
import { HrDashboard } from './HrDashboard';
import { useGetDashboardSummaryQuery } from './dashboardApi';
import { DashboardSkeleton } from './DashboardPrimitives';

export function DashboardAnalytics({ user, onNavigate }) {
  const [days, setDays] = useState(14);

  const {
    data: summary,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useGetDashboardSummaryQuery({ days });

  if (error) {
    return (
      <AlertBanner
        variant="error"
        title="Unable to load dashboard analytics"
        message={error?.data?.message || 'Please try refreshing.'}
      />
    );
  }

  if (isLoading && !summary) {
    return <DashboardSkeleton />;
  }

  if (!summary) {
    return null;
  }

  const sharedProps = {
    user,
    summary,
    days,
    onDaysChange: setDays,
    onRefresh: () => refetch(),
    isFetching,
    onNavigate,
  };

  if (summary.dashboardVariant === 'admin') {
    return <AdminDashboard {...sharedProps} />;
  }
  if (summary.dashboardVariant === 'hr') {
    return <HrDashboard {...sharedProps} />;
  }
  return <EmployeeDashboard {...sharedProps} />;
}
