import { redirect } from "next/navigation";

import { getCurrentAppAccess } from "@/lib/auth/app-access";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  redirect(
    user &&
      (await getCurrentAppAccess(
        supabase,
        user.id,
        user.is_anonymous === true,
      ))
      ? "/dashboard"
      : "/login",
  );
}
