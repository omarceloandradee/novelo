import { MobileNavigation } from "@/components/layout/mobile-navigation";
import type { CurrentUserProfile } from "@/types/user-profile";

type AppHeaderProps = {
  profile: CurrentUserProfile;
  signOut: () => Promise<void>;
};

export function AppHeader({ profile, signOut }: AppHeaderProps) {
  return (
    <header
      data-print="hide"
      className="fixed inset-x-0 top-0 z-40 flex h-20 items-center bg-surface/85 px-4 backdrop-blur-md sm:px-6 lg:hidden"
    >
      <MobileNavigation profile={profile} signOut={signOut} />
    </header>
  );
}
