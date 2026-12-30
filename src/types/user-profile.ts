import type { ThemePreference } from "@/types/database";

export type CurrentUserProfile = {
  userId: string;
  email: string;
  displayName: string;
  jobTitle: string | null;
  avatarPath: string | null;
  avatarUrl: string | null;
  themePreference: ThemePreference;
  isDemoReadOnly: boolean;
};
