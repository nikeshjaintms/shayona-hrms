import { useState } from 'react';
import { cn } from '@/utils/cn';
import { Footer } from './Footer';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

export function AppLayout({
  activeItem,
  activeLabel,
  onSelectItem,
  apiStatus,
  user,
  onLogout,
  isLoggingOut,
  children,
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 z-60 h-[3px]"
        style={{ background: 'var(--brand-prism-gradient)' }}
      />

      <Sidebar
        activeItem={activeItem}
        user={user}
        onSelectItem={onSelectItem}
        isCollapsed={isCollapsed}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        onLogout={onLogout}
        isLoggingOut={isLoggingOut}
      />

      <div
        className={cn(
          'flex min-h-screen min-w-0 flex-1 flex-col pt-[3px] transition-[margin-left] duration-200',
          isCollapsed ? 'lg:ml-[82px]' : 'lg:ml-[264px]'
        )}
      >
        <Header
          activeLabel={activeLabel}
          onOpenMobileMenu={() => setIsMobileOpen(true)}
          isSidebarCollapsed={isCollapsed}
          onToggleSidebarCollapse={() => setIsCollapsed((prev) => !prev)}
          onOpenProfile={() => onSelectItem('profile')}
          user={user}
          onLogout={onLogout}
          isLoggingOut={isLoggingOut}
        />

        <main className="flex w-full min-w-0 flex-1 flex-col p-3.5 sm:p-6 lg:p-7">
          {children}
        </main>

        <Footer apiStatus={apiStatus} />
      </div>
    </div>
  );
}
