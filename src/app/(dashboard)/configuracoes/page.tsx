import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { signOut } from "@/app/(dashboard)/actions";
import { SettingsContent } from "@/components/settings/settings-content";
import { PageHeader } from "@/components/shared/page-header";
import { getCurrentUserProfile } from "@/lib/settings/user-profile";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Configurações",
};

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const profile = await getCurrentUserProfile(supabase, user);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Configurações"
        description="Preferências da sua conta e experiência no Novelo."
      />
      <SettingsContent
        profile={profile}
        signOut={signOut}
        readOnlyDemo={profile.isDemoReadOnly}
      />
    </div>
  );
}
