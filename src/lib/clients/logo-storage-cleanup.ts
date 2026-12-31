type StorageOperationError = {
  message?: string;
  status?: number;
};

type StorageFileApi = {
  remove(paths: string[]): Promise<{ error: StorageOperationError | null }>;
  exists(
    path: string,
  ): Promise<{ data: boolean; error: StorageOperationError | null }>;
};

function storageHttpStatus(error: StorageOperationError) {
  return typeof error.status === "number" ? error.status : null;
}

function isStorageNotFound(error: StorageOperationError) {
  // @supabase/storage-js 2.112.3 maps HEAD 400/404 responses to data: false.
  return [400, 404].includes(storageHttpStatus(error) ?? 0);
}

export async function removeStorageObjectAndVerifyAbsent(
  storage: StorageFileApi,
  path: string,
) {
  let removeError: StorageOperationError | null = null;

  try {
    const removal = await storage.remove([path]);
    removeError = removal.error;
  } catch (error) {
    removeError = error as StorageOperationError;
  }

  let verification: { data: boolean; error: StorageOperationError | null };
  try {
    verification = await storage.exists(path);
  } catch (error) {
    throw new Error("client_logo_storage_verification_failed", { cause: error });
  }

  if (verification.data) {
    throw new Error("client_logo_storage_object_still_present", {
      cause: removeError ?? verification.error ?? undefined,
    });
  }

  if (verification.error && !isStorageNotFound(verification.error)) {
    throw new Error("client_logo_storage_verification_failed", {
      cause: verification.error,
    });
  }
}
