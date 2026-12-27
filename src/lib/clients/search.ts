export type ClientStatusFilter = "all" | "active" | "inactive";

export function normalizeClientSearchTerm(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("pt-BR")
    .trim();
}

export function matchesClientName(name: string, searchTerm: string) {
  const normalizedSearch = normalizeClientSearchTerm(searchTerm);
  return (
    normalizedSearch.length === 0 ||
    normalizeClientSearchTerm(name).includes(normalizedSearch)
  );
}

export function filterClientList<T extends { name: string; is_active: boolean }>(
  clients: T[],
  searchTerm: string,
  status: ClientStatusFilter,
) {
  return clients.filter((client) => {
    const matchesStatus =
      status === "all" || client.is_active === (status === "active");
    return matchesStatus && matchesClientName(client.name, searchTerm);
  });
}
