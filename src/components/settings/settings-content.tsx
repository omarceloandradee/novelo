import { AppearanceSettings } from "@/components/settings/appearance-settings";
import { ProfileSettings } from "@/components/settings/profile-settings";
import { SecuritySettings } from "@/components/settings/security-settings";
import type { CurrentUserProfile } from "@/types/user-profile";

export function SettingsContent({
  profile,
  signOut,
}: {
  profile: CurrentUserProfile;
  signOut: () => Promise<void>;
}) {
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <ProfileSettings
        key={`${profile.displayName}-${profile.jobTitle}-${profile.avatarUrl}`}
        profile={profile}
      />
      <AppearanceSettings preference={profile.themePreference} />
      <div className="xl:col-span-2">
        <SecuritySettings email={profile.email} signOut={signOut} />
      </div>
    </div>
  );
}
