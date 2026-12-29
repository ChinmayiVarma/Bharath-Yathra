import { Plus, LogOut, Home } from 'lucide-react';
import type { RoleCategory, UserAccount } from '../types/rbac';
import { getUnlockedRoleList } from '../data/rbacSeed';

interface RoleDashboardHeaderProps {
  user: UserAccount;
  activeRole: RoleCategory;
  onSwitchRole: (role: RoleCategory) => void;
  onOpenRoleHub: () => void;
  onGoHome: () => void;
  onLogout: () => void;
}

export function RoleDashboardHeader({
  user,
  activeRole,
  onSwitchRole,
  onOpenRoleHub,
  onGoHome,
  onLogout,
}: RoleDashboardHeaderProps) {
  const unlockedRoles = getUnlockedRoleList(user);
  const currentMeta = unlockedRoles.find((r) => r.id === activeRole);

  return (
    <div className="border-b border-[#E6E0D5] bg-[#F2EFE9]/75">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-3.5 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="font-medium text-[#1C1917]">{user.name}</span>
          <span aria-hidden="true" className="text-[#A8A29E]">·</span>
          <span className="font-mono text-[#1E3A5F]">
            {currentMeta?.badge ?? 'Active Member'}
          </span>
          {user.isDemo && (
            <>
              <span aria-hidden="true" className="text-[#A8A29E]">·</span>
              <span className="text-[#8A5A18]">Prototype Account</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Role Switcher */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#E6E0D5]/70 p-1">
            {unlockedRoles.map((role) => (
              <button
                key={role.id}
                type="button"
                onClick={() => onSwitchRole(role.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeRole === role.id
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {role.id.charAt(0).toUpperCase() + role.id.slice(1)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-1 rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:bg-white whitespace-nowrap shrink-0"
          >
            <Home className="h-3.5 w-3.5" />
            Home
          </button>

          <button
            type="button"
            onClick={onOpenRoleHub}
            className="inline-flex items-center gap-1 rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:bg-white whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Explore More Roles
          </button>

          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:text-[#8C2D2D] whitespace-nowrap shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
