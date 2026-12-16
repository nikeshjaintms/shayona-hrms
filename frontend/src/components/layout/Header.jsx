import { Bell, Loader2, LogOut, Menu, Search } from 'lucide-react';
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
  user,
  onLogout,
  isLoggingOut = false,
}) {
  const initials = getUserInitials(user?.name);
  const displayName = user?.name || 'HR Admin';
  const roleLabel = user?.department
    ? `${formatRoleLabel(user.role)} · ${user.department}`
    : formatRoleLabel(user?.role);

  return (
    <header className="sticky top-[3px] z-25 flex h-[68px] items-center justify-between gap-4 border-b border-border bg-card/90 px-4 backdrop-blur-md lg:px-6">
      <div className="flex min-w-0 items-center gap-3.5">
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

      <div className="flex items-center gap-2.5 sm:gap-3">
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

        <div className="flex items-center gap-2.5 rounded-full border border-border bg-card p-1 sm:pr-3">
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
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onLogout}
          disabled={isLoggingOut}
          aria-label="Logout"
          title="Sign out of Shayona HRMS"
          className="h-9 rounded-full border-brand-magenta/25 px-3 text-xs font-semibold text-brand-magenta hover:border-brand-magenta/50 hover:bg-brand-magenta/10 hover:text-brand-magenta"
        >
          {isLoggingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LogOut className="h-4 w-4" />
          )}
          <span className="hidden sm:inline">
            {isLoggingOut ? 'Signing out...' : 'Logout'}
          </span>
        </Button>
      </div>
    </header>
  );
}
