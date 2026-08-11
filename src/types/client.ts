import type { Database } from "@/types/database";

export type Client = Database["public"]["Tables"]["clients"]["Row"];
export type Platform = Database["public"]["Tables"]["platforms"]["Row"];
export type ClientPlatform =
  Database["public"]["Tables"]["client_platforms"]["Row"];
export type ClientLeadSource =
  Database["public"]["Tables"]["client_lead_sources"]["Row"];

export type ClientListItem = Pick<
  Client,
  "id" | "name" | "logo_url" | "website" | "is_active"
> & {
  platform_count: number;
};

export type ClientDetails = Client & {
  platforms: Platform[];
  lead_sources: ClientLeadSource[];
};

export type ActionResult<T = undefined> =
  | { success: true; data?: T; message?: string }
  | { success: false; message: string; field?: string };
