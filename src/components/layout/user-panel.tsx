import { LogOut } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import type { CurrentUserProfile } from "@/types/user-profile";

type UserPanelProps = {
  profile: CurrentUserProfile;
  signOut: () => Promise<void>;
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

export function UserPanel({ profile, signOut }: UserPanelProps) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <Avatar className="size-11 border-2 border-white/15">
          {profile.avatarUrl ? <AvatarImage src={profile.avatarUrl} alt="" /> : null}
          <AvatarFallback className="bg-sidebar-accent text-xs font-semibold text-white">
            {getInitials(profile.displayName)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{profile.displayName}</p>
          <p className="text-xs text-sidebar-foreground/70">
            {profile.jobTitle ?? "Administrador"}
          </p>
        </div>
      </div>
      <form action={signOut} className="mt-5 border-t border-sidebar-border pt-4">
        <Button
          type="submit"
          size="sm"
          className="w-full justify-start border-0 px-3 shadow-none hover:border-0 hover:bg-primary hover:shadow-none hover:ring-0"
        >
          <LogOut className="size-4" aria-hidden="true" />
          Sair da Conta
        </Button>
      </form>
    </div>
  );
}
