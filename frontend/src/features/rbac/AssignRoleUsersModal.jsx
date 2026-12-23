import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';

export function AssignRoleUsersModal({
  open,
  role,
  allUsers = [],
  assignedUsers = [],
  isAssigning,
  onAssign,
  onClose,
}) {
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);

  const assignedSet = useMemo(
    () => new Set(assignedUsers.map((u) => String(u.id))),
    [assignedUsers]
  );

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return allUsers;
    return allUsers.filter(
      (u) =>
        String(u.name || '').toLowerCase().includes(term) ||
        String(u.email || '').toLowerCase().includes(term) ||
        String(u.department || '').toLowerCase().includes(term)
    );
  }, [allUsers, search]);

  const toggleId = (id) => {
    const strId = String(id);
    if (assignedSet.has(strId)) return;
    setSelectedIds((prev) =>
      prev.includes(strId)
        ? prev.filter((item) => item !== strId)
        : [...prev, strId]
    );
  };

  const handleClose = () => {
    if (isAssigning) return;
    setSelectedIds([]);
    setSearch('');
    onClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (selectedIds.length === 0) return;
    onAssign(selectedIds.map((id) => Number(id)));
  };

  return (
    <Modal
      open={open && Boolean(role)}
      onClose={handleClose}
      title={`Assign Users to ${role?.displayName || role?.name || ''}`}
      subtitle="Selected users will inherit this role's active CASL permissions."
      titleId="assign-role-users-title"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="assign-role-users-form"
            size="sm"
            disabled={isAssigning || selectedIds.length === 0}
          >
            {isAssigning
              ? 'Assigning...'
              : `Assign Selected (${selectedIds.length})`}
          </Button>
        </>
      }
    >
      <form id="assign-role-users-form" onSubmit={handleSubmit} className="p-5">
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search user name, email, or department..."
            aria-label="Search users"
            className="pl-9"
          />
        </div>

        <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-border bg-[#f8fcfe] p-2">
          {filteredUsers.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No users found.
            </div>
          ) : (
            filteredUsers.map((user) => {
              const idStr = String(user.id);
              const isAssigned = assignedSet.has(idStr);
              const isChecked = isAssigned || selectedIds.includes(idStr);

              return (
                <label
                  key={idStr}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border bg-card px-3 py-2.5 text-sm transition-colors ${
                    isAssigned
                      ? 'cursor-not-allowed border-border/60 opacity-70'
                      : isChecked
                        ? 'border-primary/50 bg-primary/5'
                        : 'border-border hover:border-primary/30'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={isAssigned}
                      onChange={() => toggleId(idStr)}
                      className="h-4 w-4 accent-primary"
                    />
                    <div className="min-w-0">
                      <div className="font-semibold text-foreground">
                        {user.name}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {user.email}
                        {user.department ? ` · ${user.department}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge variant="outline">{user.role}</Badge>
                    {isAssigned && <Badge variant="secondary">Assigned</Badge>}
                  </div>
                </label>
              );
            })
          )}
        </div>
      </form>
    </Modal>
  );
}
