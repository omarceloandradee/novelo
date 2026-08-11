"use server";

import { revalidatePath } from "next/cache";

import { getActionError } from "@/lib/actions/result";
import {
  removeUserAvatar,
  uploadUserAvatar,
} from "@/lib/settings/avatar";
import { requireAuthenticatedClient } from "@/lib/supabase/auth";
import {
  passwordSettingsSchema,
  profileSettingsSchema,
  themePreferenceSchema,
} from "@/lib/validations/settings";
import type { ActionResult } from "@/types/client";
import type { ThemePreference } from "@/types/database";

async function getCurrentUser() {
  const supabase = await requireAuthenticatedClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) throw new Error("UNAUTHENTICATED");
  return { supabase, user };
}

function revalidateProfile() {
  revalidatePath("/configuracoes");
  revalidatePath("/", "layout");
}

export async function saveProfileAction(formData: FormData): Promise<ActionResult> {
  let uploadedAvatarPath: string | null = null;

  try {
    const parsed = profileSettingsSchema.safeParse({
      displayName: formData.get("displayName") ?? "",
      jobTitle: formData.get("jobTitle") ?? "",
      removeAvatar: formData.get("removeAvatar") === "true",
    });
    if (!parsed.success) {
      return { success: false, message: parsed.error.issues[0].message };
    }

    const { supabase, user } = await getCurrentUser();
    const { data: current, error: currentError } = await supabase
      .from("user_profiles")
      .select("avatar_url")
      .eq("user_id", user.id)
      .maybeSingle();
    if (currentError) throw new Error(currentError.message);

    const avatar = formData.get("avatar");
    const avatarFile = avatar instanceof File && avatar.size > 0 ? avatar : null;
    uploadedAvatarPath = avatarFile
      ? await uploadUserAvatar(supabase, user.id, avatarFile)
      : null;

    const nextAvatarPath = uploadedAvatarPath
      ?? (parsed.data.removeAvatar ? null : current?.avatar_url ?? null);

    const { error } = await supabase.from("user_profiles").upsert(
      {
        user_id: user.id,
        display_name: parsed.data.displayName,
        job_title: parsed.data.jobTitle,
        avatar_url: nextAvatarPath,
      },
      { onConflict: "user_id" },
    );
    if (error) throw new Error(error.message);

    if (
      current?.avatar_url &&
      current.avatar_url !== nextAvatarPath
    ) {
      await removeUserAvatar(supabase, user.id, current.avatar_url);
    }

    revalidateProfile();
    return { success: true, message: "Perfil atualizado com sucesso." };
  } catch (error) {
    if (uploadedAvatarPath) {
      try {
        const { supabase, user } = await getCurrentUser();
        await removeUserAvatar(supabase, user.id, uploadedAvatarPath);
      } catch {
        // A limpeza é apenas uma tentativa; o erro principal continua sendo exibido.
      }
    }

    return getActionError(error);
  }
}

export async function saveThemePreferenceAction(
  preference: ThemePreference,
): Promise<ActionResult> {
  try {
    const parsed = themePreferenceSchema.safeParse(preference);
    if (!parsed.success) {
      return { success: false, message: "Tema inválido." };
    }

    const { supabase, user } = await getCurrentUser();
    const { error } = await supabase.from("user_profiles").upsert(
      {
        user_id: user.id,
        theme_preference: parsed.data,
      },
      { onConflict: "user_id" },
    );
    if (error) throw new Error(error.message);

    return { success: true, message: "Preferência de aparência salva." };
  } catch (error) {
    return getActionError(error);
  }
}

export async function changePasswordAction(values: {
  currentPassword: string;
  password: string;
  confirmPassword: string;
}): Promise<ActionResult> {
  try {
    const parsed = passwordSettingsSchema.safeParse(values);
    if (!parsed.success) {
      return { success: false, message: parsed.error.issues[0].message };
    }

    const { supabase } = await getCurrentUser();

    const { error } = await supabase.auth.updateUser({
      password: parsed.data.password,
      current_password: parsed.data.currentPassword,
    });
    if (error) {
      if (error.code === "invalid_credentials") {
        return { success: false, message: "A senha atual está incorreta." };
      }
      throw new Error(error.message);
    }

    const { error: signOutError } = await supabase.auth.signOut({
      scope: "global",
    });
    if (signOutError) throw new Error(signOutError.message);

    return {
      success: true,
      message: "Senha alterada com sucesso. Por segurança, entre novamente.",
    };
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHENTICATED") {
      return getActionError(error);
    }

    return {
      success: false,
      message: "Não foi possível alterar a senha. Tente novamente.",
    };
  }
}
