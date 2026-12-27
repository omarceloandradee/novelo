import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { removeClientLogoIfNoSnapshotReferences } from "@/lib/clients/logo-retention";
import { removeStorageObjectAndVerifyAbsent } from "@/lib/clients/logo-storage-cleanup";
import { getLogoFileExtension, validateLogo } from "@/lib/clients/logo-validation";
import { getSupabaseConfig } from "@/lib/supabase/config";
import type { Database } from "@/types/database";

export { MAX_LOGO_SIZE, validateLogo } from "@/lib/clients/logo-validation";

export const CLIENT_LOGOS_BUCKET = "client-logos";

export function getClientLogoUrl(path: string | null) {
  if (!path) return null;

  const { supabaseUrl } = getSupabaseConfig();
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");

  return new URL(
    `/storage/v1/object/public/${CLIENT_LOGOS_BUCKET}/${encodedPath}`,
    supabaseUrl,
  ).toString();
}

export async function uploadClientLogo(
  supabase: SupabaseClient<Database>,
  clientId: string,
  file: File,
) {
  const validationError = await validateLogo(file);
  if (validationError) throw new Error(validationError);

  const extension = getLogoFileExtension(file.type);
  if (!extension) throw new Error("Use uma imagem PNG, JPG ou WEBP.");
  const path = `${clientId}/logo-${crypto.randomUUID()}.${extension}`;
  const body = new Uint8Array(await file.arrayBuffer());
  const { error } = await supabase.storage
    .from(CLIENT_LOGOS_BUCKET)
    .upload(path, body, {
      contentType: file.type,
      cacheControl: "3600",
      upsert: false,
    });

  if (error) throw new Error(error.message);
  return path;
}

async function removeClientLogo(
  supabase: SupabaseClient<Database>,
  path: string | null,
) {
  if (!path) return;

  await removeStorageObjectAndVerifyAbsent(
    supabase.storage.from(CLIENT_LOGOS_BUCKET),
    path,
  );
}

export async function removeClientLogoIfUnreferenced(
  supabase: SupabaseClient<Database>,
  path: string | null,
) {
  return removeClientLogoIfNoSnapshotReferences(supabase, path, (logoPath) =>
    removeClientLogo(supabase, logoPath),
  );
}
