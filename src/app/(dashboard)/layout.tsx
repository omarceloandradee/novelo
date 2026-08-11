import type { ReactNode } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { signOut } from "@/app/(dashboard)/actions";
import { AppShell } from "@/components/layout/app-shell";
import { ThemeProfileSync } from "@/components/providers/theme-profile-sync";
import { CreatedByNeto } from "@/components/shared/created-by-neto";
import { getCurrentUserProfile } from "@/lib/settings/user-profile";
import { requireAuthenticatedClient } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  try {
    await requireAuthenticatedClient();
  } catch {
    redirect("/login");
  }

  const profile = await getCurrentUserProfile(supabase, user);

  return (
    <AppShell profile={profile} signOut={signOut}>
      <ThemeProfileSync preference={profile.themePreference} />
      {children}
      <CreatedByNeto />
    </AppShell>
  );
}
