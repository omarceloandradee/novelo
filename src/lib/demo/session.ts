import "server-only";

import { createClient } from "@/lib/supabase/server";
import { isReadOnlyDemoUser } from "@/lib/demo/mode";

export async function isCurrentDemoReadOnlySession() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return Boolean(user && isReadOnlyDemoUser(user.is_anonymous === true));
}
