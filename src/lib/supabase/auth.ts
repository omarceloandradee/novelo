import "server-only";

import { cache } from "react";

import { getCurrentAppAccess } from "@/lib/auth/app-access";
import { createClient } from "@/lib/supabase/server";

export const requireAuthenticatedClient = cache(async function requireClient() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("UNAUTHENTICATED");
  }

  if (
    !(await getCurrentAppAccess(
      supabase,
      user.id,
      user.is_anonymous === true,
    ))
  ) {
    throw new Error("UNAUTHORIZED");
  }

  return supabase;
});
