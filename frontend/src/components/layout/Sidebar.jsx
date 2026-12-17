import { ChevronLeft, Loader2, LogOut } from 'lucide-react';
import shayonaLogo from '@/assets/shayona-logo.png';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/utils/cn';
import { SIDEBAR_GROUPS } from '@/routes/routeConfig';

function SidebarInner({
  activeItem,
  user,
  onSelectItem,
  isCollapsed,
  onToggleCollapse,
  showCollapseToggle = true,
  onLogout,
  isLoggingOut = false,
}) {
  return (
    <div className="flex h-full flex-col bg-sidebar">
      <div
        className={cn(
          'flex h-20 items-center justify-center border-b border-sidebar-border bg-gradient-to-b from-white to-[#f7fcff]',
          isCollapsed ? 'px-2' : 'px-4'
        )}
      >
        <button
          type="button"
          onClick={() => onSelectItem('overview')}
          title="Shayona Glass Decor HRMS"
          className="flex w-full cursor-pointer items-center justify-center rounded-lg p-1 transition-transform hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <img
            src={shayonaLogo}
            alt="Shayona Glass Decor"
            className={cn(
              'h-auto w-auto object-contain transition-all duration-200',
              isCollapsed ? 'max-h-9 max-w-[58px]' : 'max-h-[54px] max-w-[176px]'
            )}
          />
        </button>
      </div>

      <nav
        className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4"
        aria-label="Primary Sidebar Navigation"
      >
        {SIDEBAR_GROUPS.map((group) => (
          <div key={group.label}>
            {!isCollapsed && (
              <div className="px-3 pb-2 text-[11px] font-bold tracking-wider text-secondary uppercase">
                {group.label}
              </div>
            )}

            <ul className="flex flex-col gap-1">
              {group.items
                .filter(
                  (item) =>
                    !item.allowedRoles ||
                    item.allowedRoles.includes(String(user?.role || '').toLowerCase())
                )
                .map((item) => {
                const Icon = item.icon;
                const isActive = activeItem === item.id;

                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onSelectItem(item.id)}
                      title={isCollapsed ? item.label : undefined}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'group relative flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-all',
                        isCollapsed && 'justify-center px-0',
                        isActive
                          ? 'border-primary/30 bg-gradient-to-r from-primary/14 to-secondary/7 font-semibold text-brand-cyan-dark shadow-xs'
                          : 'border-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                      )}
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute top-2 bottom-2 -left-3 w-1 rounded-r bg-primary"
                        />
                      )}

                      <Icon
                        className={cn(
                          'h-[18px] w-[18px] shrink-0 transition-colors',
                          isActive
                            ? 'text-primary'
                            : 'text-muted-foreground group-hover:text-primary'
                        )}
                      />

                      {!isCollapsed && (
                        <span className="flex-1 truncate">{item.label}</span>
                      )}

                      {isActive && !isCollapsed && (
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 shrink-0 rounded-full bg-secondary"
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <Separator />
      <div className="flex flex-col gap-2 bg-[#f8fcfe] p-3">
        {onLogout && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onLogout}
            disabled={isLoggingOut}
            aria-label="Sign out"
            title="Sign out"
            className="h-9 w-full justify-center gap-2 border-brand-magenta/25 text-xs font-semibold text-brand-magenta hover:border-brand-magenta/50 hover:bg-brand-magenta/10 hover:text-brand-magenta"
          >
            {isLoggingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            {!isCollapsed && (
              <span>{isLoggingOut ? 'Signing out...' : 'Sign Out'}</span>
            )}
          </Button>
        )}

        {showCollapseToggle && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="h-9 w-full justify-center gap-2 text-xs font-semibold text-muted-foreground"
          >
            <ChevronLeft
              className={cn(
                'h-4 w-4 transition-transform duration-200',
                isCollapsed && 'rotate-180'
              )}
            />
            {!isCollapsed && <span>Collapse Menu</span>}
          </Button>
        )}
      </div>
    </div>
  );
}

export function Sidebar({
  activeItem,
  user,
  onSelectItem,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
  onLogout,
  isLoggingOut,
}) {
  const handleMobileSelect = (id) => {
    onSelectItem(id);
    onCloseMobile();
  };

  const handleMobileLogout = () => {
    onCloseMobile();
    onLogout?.();
  };

  return (
    <>
      <aside
        className={cn(
          'fixed top-[3px] bottom-0 left-0 z-40 hidden border-r border-sidebar-border bg-sidebar shadow-sm transition-all duration-200 lg:block',
          isCollapsed ? 'w-[82px]' : 'w-[264px]'
        )}
      >
        <SidebarInner
          activeItem={activeItem}
          user={user}
          onSelectItem={onSelectItem}
          isCollapsed={isCollapsed}
          onToggleCollapse={onToggleCollapse}
          onLogout={onLogout}
          isLoggingOut={isLoggingOut}
        />
      </aside>

      <Sheet
        open={isMobileOpen}
        onOpenChange={(open) => {
          if (!open) onCloseMobile();
        }}
      >
        <SheetContent side="left" className="p-0 lg:hidden">
          <SheetTitle className="sr-only">Shayona HRMS Navigation</SheetTitle>
          <SheetDescription className="sr-only">
            Primary sidebar menu for Shayona Glass Decor HRMS
          </SheetDescription>
          <SidebarInner
            activeItem={activeItem}
            user={user}
            onSelectItem={handleMobileSelect}
            isCollapsed={false}
            showCollapseToggle={false}
            onLogout={handleMobileLogout}
            isLoggingOut={isLoggingOut}
          />
        </SheetContent>
      </Sheet>
    </>
  );
}
