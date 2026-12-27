import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { CurrentUserProfile } from "@/types/user-profile";

type UserPanelProps = {
  profile: CurrentUserProfile;
};

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();
}

export function UserPanel({ profile }: UserPanelProps) {
  return (
    <div className="flex items-center gap-3">
      <Avatar className="client-logo-frame size-11 rounded-full bg-card">
        {profile.avatarUrl ? <AvatarImage src={profile.avatarUrl} alt="" /> : null}
        <AvatarFallback className="rounded-full bg-icon-neutral text-xs font-semibold text-icon-neutral-foreground">
          {getInitials(profile.displayName)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-sidebar-foreground">{profile.displayName}</p>
        <p className="text-xs text-sidebar-foreground/70">
          {profile.jobTitle ?? "Administrador"}
        </p>
      </div>
    </div>
  );
}
