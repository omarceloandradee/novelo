import { DashboardNavigation } from "@/components/layout/dashboard-navigation";
import { UserPanel } from "@/components/layout/user-panel";
import { Brand } from "@/components/shared/brand";
import type { CurrentUserProfile } from "@/types/user-profile";

type AppSidebarProps = {
  profile: CurrentUserProfile;
  signOut: () => Promise<void>;
};

export function AppSidebar({ profile, signOut }: AppSidebarProps) {
  return (
    <aside
      data-print="hide"
      className="fixed inset-y-0 left-0 z-50 hidden h-dvh w-[280px] flex-col overflow-hidden bg-sidebar dark:!bg-[#483EA2] lg:flex"
    >
      <div className="px-8 py-10">
        <Brand href="/dashboard" sidebar />
      </div>
      <div className="mt-4 flex-1 px-4">
        <DashboardNavigation />
      </div>
      <div className="border-t border-sidebar-border p-4">
        <UserPanel profile={profile} signOut={signOut} />
      </div>
    </aside>
  );
}
