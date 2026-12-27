export const DEFAULT_CLIENT_PRIMARY_COLOR = "#D5FF44";

export function resolveClientPrimaryColorForSave(
  create: boolean,
  storedPrimaryColor: string | null,
) {
  return create ? DEFAULT_CLIENT_PRIMARY_COLOR : storedPrimaryColor;
}
