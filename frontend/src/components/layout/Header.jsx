import { Bell, Menu, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import shayonaLogo from '@/assets/shayona-logo.png';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

function getUserInitials(name) {
  const parts = String(name || 'SG')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'SG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatRoleLabel(role) {
  if (!role) return 'Shayona Portal';
  if (role === 'hr') return 'HR Manager';
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export function Header({
  activeLabel,
  onOpenMobileMenu,
  isSidebarCollapsed = false,
  onToggleSidebarCollapse,
  onOpenProfile,
  user,
}) {
  const initials = getUserInitials(user?.name);
  const displayName = user?.name || 'HR Admin';
  const roleLabel = user?.department
    ? `${formatRoleLabel(user.role)} · ${user.department}`
    : formatRoleLabel(user?.role);

  return (
    <header className="sticky top-[3px] z-25 flex h-[64px] items-center justify-between gap-2 border-b border-border bg-card/90 px-3 backdrop-blur-md sm:h-[68px] sm:gap-4 sm:px-4 lg:px-6">
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </Button>

        {onToggleSidebarCollapse && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onToggleSidebarCollapse}
            aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden h-9 w-9 shrink-0 rounded-lg text-muted-foreground hover:text-foreground lg:inline-flex"
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </Button>
        )}

        <img
          src={shayonaLogo}
          alt="Shayona Glass Decor"
          className="block h-8 w-auto shrink-0 object-contain lg:hidden"
        />

        <div className="hidden min-w-0 flex-col lg:flex">
          <span className="text-[11px] font-bold tracking-wider text-secondary uppercase leading-tight">
            Shayona Glass Decor HRMS
          </span>
          <h1 className="truncate text-lg font-bold text-foreground leading-snug">
            {activeLabel}
          </h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <div className="relative hidden md:block">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-primary" />
          <Input
            type="search"
            placeholder="Quick search..."
            aria-label="Search HRMS"
            className="h-9 w-48 rounded-full bg-[#f8fcfe] pl-9 text-[13.5px] focus:bg-card"
          />
        </div>

        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Notifications"
          title="Notifications"
          className="relative rounded-full"
        >
          <Bell className="h-[18px] w-[18px] text-muted-foreground" />
          <span
            aria-hidden="true"
            className="absolute top-2 right-2 h-2 w-2 rounded-full border-2 border-card bg-brand-magenta"
          />
        </Button>

        <button
          type="button"
          onClick={onOpenProfile}
          title="View and edit my profile"
          aria-label="Open my profile"
          className="flex cursor-pointer items-center gap-2.5 rounded-full border border-border bg-card p-1 text-left transition-colors hover:border-primary/40 hover:bg-[#f8fcfe] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:pr-3"
        >
          <div
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary text-xs font-bold tracking-wide text-white"
          >
            {initials}
          </div>
          <div className="hidden flex-col leading-tight sm:flex">
            <span className="text-[13px] font-semibold text-foreground">
              {displayName}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {roleLabel}
            </span>
          </div>
        </button>
      </div>
    </header>
  );
}
