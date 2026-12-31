import assert from "node:assert/strict";
import test from "node:test";

import { MAX_LOGO_SIZE, validateLogo } from "./logo-validation";

function createImageFile(name: string, type: string, signature: number[], size?: number) {
  const bytes = new Uint8Array(size ?? signature.length);
  bytes.set(signature.slice(0, bytes.length));
  return new File([bytes.buffer], name, { type });
}

test("aceita uploads PNG, JPG e WEBP com assinatura e extensão correspondentes", async () => {
  const files = [
    createImageFile("marca.png", "image/png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    createImageFile("marca.jpg", "image/jpeg", [0xff, 0xd8, 0xff, 0xe0]),
    createImageFile("marca.webp", "image/webp", [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]),
  ];

  for (const file of files) {
    assert.equal(await validateLogo(file), null, file.name);
  }
});

test("aceita a extensão JPG alternativa para imagens JPEG", async () => {
  const file = createImageFile("marca.jpeg", "image/jpeg", [0xff, 0xd8, 0xff]);

  assert.equal(await validateLogo(file), null);
});

test("rejeita formato, extensão e assinatura incompatíveis", async () => {
  assert.equal(
    await validateLogo(createImageFile("marca.gif", "image/gif", [0x47, 0x49, 0x46])),
    "Use uma imagem PNG, JPG ou WEBP.",
  );
  assert.equal(
    await validateLogo(createImageFile("marca.jpg", "image/png", [0x89, 0x50, 0x4e, 0x47])),
    "A extensão do arquivo não corresponde ao formato informado.",
  );
  assert.equal(
    await validateLogo(createImageFile("marca.png", "image/png", [0, 0, 0, 0])),
    "O conteúdo do arquivo não corresponde ao formato informado.",
  );
});

test("rejeita arquivos acima de 5 MB", async () => {
  const file = createImageFile(
    "marca.png",
    "image/png",
    [0x89, 0x50, 0x4e, 0x47],
    MAX_LOGO_SIZE + 1,
  );

  assert.equal(await validateLogo(file), "A logo deve ter no máximo 5 MB.");
});
