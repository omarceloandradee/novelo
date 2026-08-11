import type { Client, ClientListItem } from "@/types/client";

type ClientListQueryRow = Pick<
  Client,
  "id" | "name" | "logo_url" | "website" | "is_active"
> & {
  client_platforms: { count: number | null }[] | null;
};

export function mapClientListItems(
  clients: readonly ClientListQueryRow[],
): ClientListItem[] {
  return clients.map((client) => ({
    id: client.id,
    name: client.name,
    logo_url: client.logo_url,
    website: client.website,
    is_active: client.is_active,
    platform_count: client.client_platforms?.[0]?.count ?? 0,
  }));
}
