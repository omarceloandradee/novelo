import { MobileNavigation } from "@/components/layout/mobile-navigation";
import type { CurrentUserProfile } from "@/types/user-profile";

type AppHeaderProps = {
  profile: CurrentUserProfile;
};

export function AppHeader({ profile }: AppHeaderProps) {
  return (
    <header
      data-print="hide"
      className="fixed inset-x-0 top-0 z-40 flex h-20 items-center bg-background px-4 sm:px-6 lg:hidden"
    >
      <MobileNavigation profile={profile} />
    </header>
  );
}
