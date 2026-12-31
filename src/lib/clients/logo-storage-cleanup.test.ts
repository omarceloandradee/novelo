import assert from "node:assert/strict";
import test from "node:test";

import { removeStorageObjectAndVerifyAbsent } from "./logo-storage-cleanup";

type StorageError = Error & { status?: number };

function storageError(message: string, status: number): StorageError {
  return Object.assign(new Error(message), { status });
}

function createStorage(options?: {
  present?: boolean;
  removeError?: StorageError | null;
  removeWithoutDeleting?: boolean;
  verifyError?: StorageError | null;
  verifyThrows?: Error;
}) {
  let present = options?.present ?? true;
  const removeError = options?.removeError ?? null;
  const verifyError = options?.verifyError ?? null;
  const verifyThrows = options?.verifyThrows;
  let deletionBlocked = options?.removeWithoutDeleting ?? false;
  const removeCalls: string[][] = [];
  const existsCalls: string[] = [];

  return {
    removeCalls,
    existsCalls,
    storage: {
      async remove(paths: string[]) {
        removeCalls.push(paths);
        if (!removeError && !deletionBlocked) present = false;
        return { error: removeError };
      },
      async exists(path: string) {
        existsCalls.push(path);
        if (verifyThrows) throw verifyThrows;
        if (verifyError) return { data: false, error: verifyError };
        return {
          data: present,
          error: present ? null : storageError("Object not found", 404),
        };
      },
      setPresent(value: boolean) {
        present = value;
      },
      setDeletionBlocked(value: boolean) {
        deletionBlocked = value;
      },
    },
  };
}

const objectPath = "synthetic-client/logo-7f82.webp";

test("HTTP 200 com remoção efetiva confirma ausência pelo caminho exato", async () => {
  const { storage, removeCalls, existsCalls } = createStorage();

  await removeStorageObjectAndVerifyAbsent(storage, objectPath);

  assert.deepEqual(removeCalls, [[objectPath]]);
  assert.deepEqual(existsCalls, [objectPath]);
});

test("HTTP 200 sem remoção efetiva mantém a limpeza pendente", async () => {
  const { storage } = createStorage({
    present: true,
    removeWithoutDeleting: true,
  });

  await assert.rejects(
    removeStorageObjectAndVerifyAbsent(storage, objectPath),
    /client_logo_storage_object_still_present/,
  );
});

test("erro de remoção falha quando o objeto continua presente", async () => {
  const { storage } = createStorage({
    present: true,
    removeError: storageError("delete denied", 403),
  });

  await assert.rejects(
    removeStorageObjectAndVerifyAbsent(storage, objectPath),
    /client_logo_storage_object_still_present/,
  );
});

test("erro durante a verificação não é tratado como ausência", async () => {
  const { storage } = createStorage({
    present: false,
    verifyError: storageError("storage unavailable", 503),
  });

  await assert.rejects(
    removeStorageObjectAndVerifyAbsent(storage, objectPath),
    /client_logo_storage_verification_failed/,
  );
});

test("objeto já removido é aceito quando HEAD confirma ausência", async () => {
  const { storage } = createStorage({ present: false });

  await assert.doesNotReject(
    removeStorageObjectAndVerifyAbsent(storage, objectPath),
  );
});

test("resposta de objeto ausente compatível com Storage SDK 400 também é aceita", async () => {
  const { storage } = createStorage({
    present: false,
    verifyError: storageError("Object not found", 400),
  });

  await assert.doesNotReject(
    removeStorageObjectAndVerifyAbsent(storage, objectPath),
  );
});

test("uma nova tentativa conclui a limpeza após falha temporária", async () => {
  const { storage, removeCalls, existsCalls } = createStorage({
    present: true,
    removeWithoutDeleting: true,
  });

  await assert.rejects(
    removeStorageObjectAndVerifyAbsent(storage, objectPath),
    /client_logo_storage_object_still_present/,
  );

  storage.setDeletionBlocked(false);
  await assert.doesNotReject(
    removeStorageObjectAndVerifyAbsent(storage, objectPath),
  );
  assert.equal(removeCalls.length, 2);
  assert.equal(existsCalls.length, 2);
});

test("falha de remoção é idempotente quando o objeto já não existe", async () => {
  const { storage } = createStorage({
    present: false,
    removeError: storageError("object missing", 404),
  });

  await assert.doesNotReject(
    removeStorageObjectAndVerifyAbsent(storage, objectPath),
  );
});

test("falha de transporte durante a verificação mantém a limpeza pendente", async () => {
  const { storage } = createStorage({
    present: false,
    verifyThrows: new Error("network failure"),
  });

  await assert.rejects(
    removeStorageObjectAndVerifyAbsent(storage, objectPath),
    /client_logo_storage_verification_failed/,
  );
});
