import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";

import { getSignedAvatarUrl } from "@/lib/settings/avatar";
import { isReadOnlyDemoUser } from "@/lib/demo/mode";
import type { Database } from "@/types/database";
import type { CurrentUserProfile } from "@/types/user-profile";

function fallbackDisplayName(user: User) {
  const metadataName = user.user_metadata?.full_name ?? user.user_metadata?.name;
  if (typeof metadataName === "string" && metadataName.trim()) {
    return metadataName.trim();
  }

  const email = user.email ?? "Usuário";
  const localPart = email.split("@")[0] ?? email;
  return localPart
    .split(/[._-]/)
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

export async function getCurrentUserProfile(
  supabase: SupabaseClient<Database>,
  user: User,
): Promise<CurrentUserProfile> {
  if (isReadOnlyDemoUser(user.is_anonymous === true)) {
    return {
      userId: user.id,
      email: "",
      displayName: "Visitante",
      jobTitle: "Demonstração · somente leitura",
      avatarPath: null,
      avatarUrl: null,
      themePreference: "system",
      isDemoReadOnly: true,
    };
  }

  const { data: profile, error } = await supabase
    .from("user_profiles")
    .select("display_name, job_title, avatar_url, theme_preference")
    .eq("user_id", user.id)
    .maybeSingle();

  // Mantém o painel utilizável enquanto a migration ainda não foi aplicada.
  if (error) {
    return {
      userId: user.id,
      email: user.email ?? "",
      displayName: fallbackDisplayName(user),
      jobTitle: null,
      avatarPath: null,
      avatarUrl: null,
      themePreference: "system",
      isDemoReadOnly: false,
    };
  }

  return {
    userId: user.id,
    email: user.email ?? "",
    displayName: profile?.display_name?.trim() || fallbackDisplayName(user),
    jobTitle: profile?.job_title?.trim() || null,
    avatarPath: profile?.avatar_url ?? null,
    avatarUrl: await getSignedAvatarUrl(supabase, profile?.avatar_url ?? null),
    themePreference: profile?.theme_preference ?? "system",
    isDemoReadOnly: false,
  };
}
