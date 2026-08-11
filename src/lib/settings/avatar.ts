import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

export const USER_AVATARS_BUCKET = "user-avatars";
export const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

const avatarExtensions: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export async function validateAvatar(file: File) {
  if (!avatarExtensions[file.type]) {
    return "Use uma imagem PNG, JPG ou WEBP.";
  }

  if (file.size > MAX_AVATAR_SIZE) {
    return "A foto deve ter no máximo 2 MB.";
  }

  const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const matchesSignature =
    (file.type === "image/png" &&
      signature[0] === 0x89 &&
      signature[1] === 0x50 &&
      signature[2] === 0x4e &&
      signature[3] === 0x47) ||
    (file.type === "image/jpeg" &&
      signature[0] === 0xff &&
      signature[1] === 0xd8 &&
      signature[2] === 0xff) ||
    (file.type === "image/webp" &&
      String.fromCharCode(...signature.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...signature.slice(8, 12)) === "WEBP");

  return matchesSignature
    ? null
    : "O conteúdo do arquivo não corresponde ao formato informado.";
}

export async function uploadUserAvatar(
  supabase: SupabaseClient<Database>,
  userId: string,
  file: File,
) {
  const validationError = await validateAvatar(file);
  if (validationError) throw new Error(validationError);

  const extension = avatarExtensions[file.type];
  const path = `${userId}/${crypto.randomUUID()}.${extension}`;
  const body = new Uint8Array(await file.arrayBuffer());
  const { error } = await supabase.storage.from(USER_AVATARS_BUCKET).upload(path, body, {
    contentType: file.type,
    cacheControl: "3600",
    upsert: false,
  });

  if (error) throw new Error(error.message);
  return path;
}

export async function removeUserAvatar(
  supabase: SupabaseClient<Database>,
  userId: string,
  path: string | null,
) {
  if (!path) return;
  if (!path.startsWith(`${userId}/`)) {
    throw new Error("A foto de perfil é inválida.");
  }

  const { error } = await supabase.storage.from(USER_AVATARS_BUCKET).remove([path]);
  if (error) throw new Error(error.message);
}

export async function getSignedAvatarUrl(
  supabase: SupabaseClient<Database>,
  path: string | null,
) {
  if (!path) return null;

  const { data, error } = await supabase.storage
    .from(USER_AVATARS_BUCKET)
    .createSignedUrl(path, 60 * 60);

  return error ? null : data.signedUrl;
}
