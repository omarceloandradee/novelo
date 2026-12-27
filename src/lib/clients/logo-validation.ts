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

export function getLogoFileExtension(contentType: string) {
  return logoExtensions[contentType] ?? null;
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
