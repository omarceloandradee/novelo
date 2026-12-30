import type { SupabaseClient } from "@supabase/supabase-js";

import { isReadOnlyDemoUser } from "@/lib/demo/mode";
import type { Database } from "@/types/database";

export type UserAccessRecord = {
  is_active: boolean;
} | null | undefined;

/**
 * Keeps the authorization decision independent from transport/database details.
 * A missing row is intentionally treated exactly like an inactive user.
 */
export function hasActiveAppAccess(access: UserAccessRecord): boolean {
  return access?.is_active === true;
}

export async function getCurrentAppAccess(
  supabase: SupabaseClient<Database>,
  userId: string,
  isAnonymous = false,
): Promise<boolean> {
  if (isReadOnlyDemoUser(isAnonymous)) return true;

  try {
    const { data, error } = await supabase
      .from("user_access")
      .select("is_active")
      .eq("user_id", userId)
      .maybeSingle();

    return !error && hasActiveAppAccess(data);
  } catch {
    return false;
  }
}
