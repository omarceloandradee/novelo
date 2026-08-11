import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getSupabaseConfig } from "@/lib/supabase/config";
import type { Database } from "@/types/database";

export const CLIENT_LOGOS_BUCKET = "client-logos";
export const MAX_LOGO_SIZE = 5 * 1024 * 1024;

const logoExtensions: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

const allowedExtensions: Record<string, string[]> = {
  "image/png": ["png"],
  "image/jpeg": ["jpg", "jpeg"],
  "image/webp": ["webp"],
};

export function getClientLogoUrl(path: string | null) {
  if (!path) return null;

  const { supabaseUrl } = getSupabaseConfig();
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");

  return new URL(
    `/storage/v1/object/public/${CLIENT_LOGOS_BUCKET}/${encodedPath}`,
    supabaseUrl,
  ).toString();
}

export async function validateLogo(file: File) {
  if (!logoExtensions[file.type]) {
    return "Use uma imagem PNG, JPG ou WEBP.";
  }

  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!allowedExtensions[file.type].includes(extension)) {
    return "A extensão do arquivo não corresponde ao formato informado.";
  }

  if (file.size > MAX_LOGO_SIZE) {
    return "A logo deve ter no máximo 5 MB.";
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

  if (!matchesSignature) {
    return "O conteúdo do arquivo não corresponde ao formato informado.";
  }

  return null;
}

export async function uploadClientLogo(
  supabase: SupabaseClient<Database>,
  clientId: string,
  file: File,
) {
  const validationError = await validateLogo(file);
  if (validationError) throw new Error(validationError);

  const extension = logoExtensions[file.type];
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

export async function removeClientLogo(
  supabase: SupabaseClient<Database>,
  path: string | null,
) {
  if (!path) return;
  const { error } = await supabase.storage
    .from(CLIENT_LOGOS_BUCKET)
    .remove([path]);
  if (error) throw new Error(error.message);
}

export async function removeClientLogoIfUnreferenced(
  supabase: SupabaseClient<Database>,
  path: string | null,
) {
  if (!path) return false;

  const { count, error } = await supabase
    .from("reports")
    .select("id", { count: "exact", head: true })
    .eq("client_logo_url_snapshot", path);

  if (error) throw new Error(error.message);
  if ((count ?? 0) > 0) return false;

  await removeClientLogo(supabase, path);
  return true;
}

export async function removeAllClientLogos(
  supabase: SupabaseClient<Database>,
  clientId: string,
) {
  const paths: string[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await supabase.storage
      .from(CLIENT_LOGOS_BUCKET)
      .list(clientId, { limit: 100, offset });

    if (error) throw new Error(error.message);
    if (!data?.length) break;

    paths.push(...data.map((item) => `${clientId}/${item.name}`));
    if (data.length < 100) break;
    offset += 100;
  }

  if (paths.length) {
    const { error } = await supabase.storage
      .from(CLIENT_LOGOS_BUCKET)
      .remove(paths);
    if (error) throw new Error(error.message);
  }
}
