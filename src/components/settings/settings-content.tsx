import { AppearanceSettings } from "@/components/settings/appearance-settings";
import { ProfileSettings } from "@/components/settings/profile-settings";
import { SecuritySettings } from "@/components/settings/security-settings";
import type { CurrentUserProfile } from "@/types/user-profile";

export function SettingsContent({
  profile,
  signOut,
  readOnlyDemo = false,
}: {
  profile: CurrentUserProfile;
  signOut: () => Promise<void>;
  readOnlyDemo?: boolean;
}) {
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      {!readOnlyDemo ? (
        <ProfileSettings
          key={`${profile.displayName}-${profile.jobTitle}-${profile.avatarUrl}`}
          profile={profile}
        />
      ) : null}
      <AppearanceSettings
        preference={profile.themePreference}
        readOnly={readOnlyDemo}
      />
      {!readOnlyDemo ? (
        <div className="xl:col-span-2">
          <SecuritySettings email={profile.email} signOut={signOut} />
        </div>
      ) : null}
    </div>
  );
}
