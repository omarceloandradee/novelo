"use server";

import { revalidatePath } from "next/cache";

import { getActionError } from "@/lib/actions/result";
import {
  removeAllClientLogos,
  removeClientLogo,
  removeClientLogoIfUnreferenced,
  uploadClientLogo,
  validateLogo,
} from "@/lib/clients/logo";
import { createSlug } from "@/lib/clients/slug";
import { requireAuthenticatedClient } from "@/lib/supabase/auth";
import {
  clientFormSchema,
  leadSourceFormSchema,
  leadSourceMetricFormSchema,
  uuidSchema,
} from "@/lib/validations/client";
import type { ActionResult } from "@/types/client";
import type { Database } from "@/types/database";
import type { MetricFormValues } from "@/types/metric";
import type { SupabaseClient } from "@supabase/supabase-js";

function readClientForm(formData: FormData) {
  return clientFormSchema.safeParse({
    name: formData.get("name"),
    website: formData.get("website") ?? "",
    primaryColor: formData.get("primaryColor") ?? "",
    isActive: formData.get("isActive") === "true",
    platformIds: formData.getAll("platformIds"),
  });
}

function readLogo(formData: FormData) {
  const value = formData.get("logo");
  return value instanceof File && value.size > 0 ? value : null;
}

async function createUniqueSlug(
  supabase: SupabaseClient<Database>,
  table: "clients" | "client_lead_sources",
  name: string,
  options?: { clientId?: string; excludeId?: string },
) {
  const base = createSlug(name);

  for (let suffix = 1; suffix <= 1000; suffix += 1) {
    const slug = suffix === 1 ? base : `${base}-${suffix}`;
    if (table === "clients") {
      let query = supabase.from("clients").select("id").eq("slug", slug).limit(1);
      if (options?.excludeId) query = query.neq("id", options.excludeId);
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      if (!data?.length) return slug;
    } else {
      let query = supabase
        .from("client_lead_sources")
        .select("id")
        .eq("slug", slug)
        .eq("client_id", options?.clientId ?? "")
        .limit(1);
      if (options?.excludeId) query = query.neq("id", options.excludeId);
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      if (!data?.length) return slug;
    }
  }

  throw new Error("Não foi possível gerar um endereço único para este nome.");
}

async function validatePlatformIds(
  supabase: SupabaseClient<Database>,
  platformIds: string[],
) {
  const uniqueIds = [...new Set(platformIds)];
  if (!uniqueIds.length) return uniqueIds;

  const { data, error } = await supabase
    .from("platforms")
    .select("id")
    .in("id", uniqueIds)
    .eq("is_active", true);

  if (error) throw new Error(error.message);
  if (data.length !== uniqueIds.length) {
    throw new Error("Uma das plataformas selecionadas não está disponível.");
  }

  return uniqueIds;
}

async function syncClientPlatforms(
  supabase: SupabaseClient<Database>,
  clientId: string,
  platformIds: string[],
) {
  const { data: current, error: currentError } = await supabase
    .from("client_platforms")
    .select("platform_id")
    .eq("client_id", clientId);

  if (currentError) throw new Error(currentError.message);

  const selected = new Set(platformIds);
  const removed = (current ?? [])
    .map((item) => item.platform_id)
    .filter((platformId) => !selected.has(platformId));

  if (removed.length) {
    const { error } = await supabase
      .from("client_platforms")
      .delete()
      .eq("client_id", clientId)
      .in("platform_id", removed);
    if (error) throw new Error(error.message);
  }

  if (platformIds.length) {
    const { error } = await supabase.from("client_platforms").upsert(
      platformIds.map((platformId) => ({
        client_id: clientId,
        platform_id: platformId,
        is_active: true,
      })),
      { onConflict: "client_id,platform_id" },
    );
    if (error) throw new Error(error.message);
  }
}

function revalidateClientPaths(clientId?: string) {
  revalidatePath("/clientes");
  if (clientId) {
    revalidatePath(`/clientes/${clientId}`);
    revalidatePath(`/clientes/${clientId}/editar`);
  }
}

export async function createClientAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  let uploadedPath: string | null = null;
  let clientId: string | null = null;

  try {
    const parsed = readClientForm(formData);
    if (!parsed.success) {
      return { success: false, message: parsed.error.issues[0].message };
    }

    const logo = readLogo(formData);
    if (logo) {
      const logoError = await validateLogo(logo);
      if (logoError) return { success: false, message: logoError, field: "logo" };
    }

    const supabase = await requireAuthenticatedClient();
    const platformIds = await validatePlatformIds(
      supabase,
      parsed.data.platformIds,
    );
    clientId = crypto.randomUUID();
    const slug = await createUniqueSlug(supabase, "clients", parsed.data.name);

    if (logo) {
      uploadedPath = await uploadClientLogo(supabase, clientId, logo);
    }

    const { error } = await supabase.from("clients").insert({
      id: clientId,
      name: parsed.data.name,
      slug,
      logo_url: uploadedPath,
      primary_color: parsed.data.primaryColor,
      website: parsed.data.website,
      is_active: parsed.data.isActive,
    });

    if (error) throw new Error(error.message);

    try {
      await syncClientPlatforms(supabase, clientId, platformIds);
    } catch (error) {
      await removeAllClientLogos(supabase, clientId).catch(() => undefined);
      await supabase
        .from("clients")
        .update({ is_active: false })
        .eq("id", clientId);
      throw error;
    }

    revalidateClientPaths(clientId);
    return {
      success: true,
      data: { id: clientId },
      message: "Cliente criado com sucesso.",
    };
  } catch (error) {
    if (uploadedPath && clientId) {
      try {
        const supabase = await requireAuthenticatedClient();
        await removeClientLogo(supabase, uploadedPath);
      } catch {
        // A compensação é feita em melhor esforço; o erro original é preservado.
      }
    }
    return getActionError(error);
  }
}

export async function updateClientAction(
  clientId: string,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  let newLogoPath: string | null = null;

  try {
    const parsedId = uuidSchema.safeParse(clientId);
    if (!parsedId.success) return { success: false, message: "Cliente inválido." };

    const parsed = readClientForm(formData);
    if (!parsed.success) {
      return { success: false, message: parsed.error.issues[0].message };
    }

    const logo = readLogo(formData);
    if (logo) {
      const logoError = await validateLogo(logo);
      if (logoError) return { success: false, message: logoError, field: "logo" };
    }

    const supabase = await requireAuthenticatedClient();
    const { data: existing, error: existingError } = await supabase
      .from("clients")
      .select("id, logo_url")
      .eq("id", parsedId.data)
      .maybeSingle();

    if (existingError) throw new Error(existingError.message);
    if (!existing) return { success: false, message: "Cliente não encontrado." };

    const platformIds = await validatePlatformIds(
      supabase,
      parsed.data.platformIds,
    );
    const slug = await createUniqueSlug(supabase, "clients", parsed.data.name, {
      excludeId: parsedId.data,
    });

    if (logo) {
      newLogoPath = await uploadClientLogo(supabase, parsedId.data, logo);
    }

    const removeLogo = formData.get("removeLogo") === "true";
    const nextLogoPath = newLogoPath ?? (removeLogo ? null : existing.logo_url);
    const { error: updateError } = await supabase
      .from("clients")
      .update({
        name: parsed.data.name,
        slug,
        logo_url: nextLogoPath,
        primary_color: parsed.data.primaryColor,
        website: parsed.data.website,
        is_active: parsed.data.isActive,
      })
      .eq("id", parsedId.data);

    if (updateError) throw new Error(updateError.message);
    await syncClientPlatforms(supabase, parsedId.data, platformIds);

    if ((newLogoPath || removeLogo) && existing.logo_url) {
      await removeClientLogoIfUnreferenced(supabase, existing.logo_url).catch(
        () => undefined,
      );
    }

    revalidateClientPaths(parsedId.data);
    return {
      success: true,
      data: { id: parsedId.data },
      message: "Cliente atualizado com sucesso.",
    };
  } catch (error) {
    if (newLogoPath) {
      try {
        const supabase = await requireAuthenticatedClient();
        await removeClientLogo(supabase, newLogoPath);
      } catch {
        // A compensação é feita em melhor esforço; o erro original é preservado.
      }
    }
    return getActionError(error);
  }
}

export async function archiveClientAction(clientId: string): Promise<ActionResult> {
  try {
    const parsedId = uuidSchema.safeParse(clientId);
    if (!parsedId.success) return { success: false, message: "Cliente inválido." };

    const supabase = await requireAuthenticatedClient();
    const { data, error } = await supabase
      .from("clients")
      .update({ is_active: false })
      .eq("id", parsedId.data)
      .select("id")
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data) return { success: false, message: "Cliente não encontrado." };

    revalidateClientPaths(parsedId.data);
    return { success: true, message: "Cliente arquivado com sucesso." };
  } catch (error) {
    return getActionError(error);
  }
}

export async function createLeadSourceAction(
  clientId: string,
  values: { name: string },
): Promise<ActionResult> {
  try {
    const parsed = leadSourceFormSchema.safeParse({ clientId, ...values });
    if (!parsed.success) {
      return { success: false, message: parsed.error.issues[0].message };
    }

    const supabase = await requireAuthenticatedClient();
    const { data: lastItem, error: orderError } = await supabase
      .from("client_lead_sources")
      .select("sort_order")
      .eq("client_id", parsed.data.clientId)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (orderError) throw new Error(orderError.message);

    const slug = await createUniqueSlug(
      supabase,
      "client_lead_sources",
      parsed.data.name,
      { clientId: parsed.data.clientId },
    );
    const { data: newSource, error } = await supabase
      .from("client_lead_sources")
      .insert({
        client_id: parsed.data.clientId,
        name: parsed.data.name,
        slug,
        sort_order: (lastItem?.sort_order ?? 0) + 10,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    // Create default metric "Leads" for the new lead source group
    const { error: metricError } = await supabase
      .from("client_lead_source_metrics")
      .insert({
        client_lead_source_id: newSource.id,
        name: "Leads",
        slug: "leads",
        value_type: "integer",
        performance_direction: "higher_is_better",
        comparison_mode: "percentage",
        decimal_places: 0,
        sort_order: 10,
      });
    if (metricError) throw new Error(metricError.message);

    revalidateClientPaths(parsed.data.clientId);
    return { success: true, message: "Origem adicionada com sucesso." };
  } catch (error) {
    return getActionError(error);
  }
}

export async function updateLeadSourceAction(
  sourceId: string,
  clientId: string,
  values: { name: string },
): Promise<ActionResult> {
  try {
    const parsedSourceId = uuidSchema.safeParse(sourceId);
    const parsed = leadSourceFormSchema.safeParse({ clientId, ...values });
    if (!parsedSourceId.success || !parsed.success) {
      return {
        success: false,
        message: parsed.success ? "Origem inválida." : parsed.error.issues[0].message,
      };
    }

    const supabase = await requireAuthenticatedClient();
    const slug = await createUniqueSlug(
      supabase,
      "client_lead_sources",
      parsed.data.name,
      {
        clientId: parsed.data.clientId,
        excludeId: parsedSourceId.data,
      },
    );
    const { data, error } = await supabase
      .from("client_lead_sources")
      .update({
        name: parsed.data.name,
        slug,
      })
      .eq("id", parsedSourceId.data)
      .eq("client_id", parsed.data.clientId)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return { success: false, message: "Origem não encontrada." };

    revalidateClientPaths(parsed.data.clientId);
    return { success: true, message: "Origem atualizada." };
  } catch (error) {
    return getActionError(error);
  }
}

export async function createLeadSourceMetricAction(
  clientLeadSourceId: string,
  clientId: string,
  values: {
    name: string;
    valueType: MetricFormValues["valueType"];
    performanceDirection: MetricFormValues["performanceDirection"];
    comparisonMode: MetricFormValues["comparisonMode"];
    decimalPlaces: number;
  },
): Promise<ActionResult> {
  try {
    const parsed = leadSourceMetricFormSchema.safeParse({
      clientLeadSourceId,
      ...values,
    });
    if (!parsed.success) {
      return { success: false, message: parsed.error.issues[0].message };
    }

    const supabase = await requireAuthenticatedClient();
    const { data: lastItem, error: orderError } = await supabase
      .from("client_lead_source_metrics")
      .select("sort_order")
      .eq("client_lead_source_id", parsed.data.clientLeadSourceId)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (orderError) throw new Error(orderError.message);

    const slug = createSlug(parsed.data.name);
    const { error } = await supabase
      .from("client_lead_source_metrics")
      .insert({
        client_lead_source_id: parsed.data.clientLeadSourceId,
        name: parsed.data.name,
        slug,
        value_type: parsed.data.valueType,
        performance_direction: parsed.data.performanceDirection,
        comparison_mode: parsed.data.comparisonMode,
        decimal_places: parsed.data.decimalPlaces,
        sort_order: (lastItem?.sort_order ?? 0) + 10,
      });
    if (error) throw new Error(error.message);

    revalidateClientPaths(clientId);
    return { success: true, message: "Métrica adicionada à origem." };
  } catch (error) {
    return getActionError(error);
  }
}

export async function updateLeadSourceMetricAction(
  metricId: string,
  clientId: string,
  clientLeadSourceId: string,
  values: {
    name: string;
    valueType: MetricFormValues["valueType"];
    performanceDirection: MetricFormValues["performanceDirection"];
    comparisonMode: MetricFormValues["comparisonMode"];
    decimalPlaces: number;
  },
): Promise<ActionResult> {
  try {
    const parsedMetricId = uuidSchema.safeParse(metricId);
    const parsed = leadSourceMetricFormSchema.safeParse({
      clientLeadSourceId,
      ...values,
    });
    if (!parsedMetricId.success || !parsed.success) {
      return {
        success: false,
        message: parsed.success ? "Métrica inválida." : parsed.error.issues[0].message,
      };
    }

    const supabase = await requireAuthenticatedClient();
    const slug = createSlug(parsed.data.name);
    const { data, error } = await supabase
      .from("client_lead_source_metrics")
      .update({
        name: parsed.data.name,
        slug,
        value_type: parsed.data.valueType,
        performance_direction: parsed.data.performanceDirection,
        comparison_mode: parsed.data.comparisonMode,
        decimal_places: parsed.data.decimalPlaces,
      })
      .eq("id", parsedMetricId.data)
      .eq("client_lead_source_id", parsed.data.clientLeadSourceId)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return { success: false, message: "Métrica da origem não encontrada." };

    revalidateClientPaths(clientId);
    return { success: true, message: "Métrica atualizada." };
  } catch (error) {
    return getActionError(error);
  }
}

export async function setLeadSourceMetricStatusAction(
  metricId: string,
  clientId: string,
  isActive: boolean,
): Promise<ActionResult> {
  try {
    const metric = uuidSchema.safeParse(metricId);
    const client = uuidSchema.safeParse(clientId);
    if (!metric.success || !client.success || typeof isActive !== "boolean") {
      return { success: false, message: "Métrica inválida." };
    }

    const supabase = await requireAuthenticatedClient();
    const { data, error } = await supabase
      .from("client_lead_source_metrics")
      .update({ is_active: isActive })
      .eq("id", metric.data)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return { success: false, message: "Métrica não encontrada." };

    revalidateClientPaths(client.data);
    return { success: true };
  } catch (error) {
    return getActionError(error);
  }
}

export async function deleteLeadSourceMetricAction(
  metricId: string,
  clientId: string,
): Promise<ActionResult> {
  try {
    const metric = uuidSchema.safeParse(metricId);
    const client = uuidSchema.safeParse(clientId);
    if (!metric.success || !client.success) {
      return { success: false, message: "Métrica inválida." };
    }

    const supabase = await requireAuthenticatedClient();
    const { data, error } = await supabase
      .from("client_lead_source_metrics")
      .delete()
      .eq("id", metric.data)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return { success: false, message: "Métrica não encontrada." };

    revalidateClientPaths(client.data);
    return { success: true, message: "Métrica excluída com sucesso." };
  } catch (error) {
    return getActionError(error);
  }
}

export async function setLeadSourceStatusAction(
  sourceId: string,
  clientId: string,
  isActive: boolean,
): Promise<ActionResult> {
  try {
    const source = uuidSchema.safeParse(sourceId);
    const client = uuidSchema.safeParse(clientId);
    if (!source.success || !client.success || typeof isActive !== "boolean") {
      return { success: false, message: "Origem inválida." };
    }

    const supabase = await requireAuthenticatedClient();
    const { data, error } = await supabase
      .from("client_lead_sources")
      .update({ is_active: isActive })
      .eq("id", source.data)
      .eq("client_id", client.data)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return { success: false, message: "Origem não encontrada." };

    revalidateClientPaths(client.data);
    return { success: true };
  } catch (error) {
    return getActionError(error);
  }
}

export async function deleteLeadSourceAction(
  sourceId: string,
  clientId: string,
): Promise<ActionResult> {
  try {
    const source = uuidSchema.safeParse(sourceId);
    const client = uuidSchema.safeParse(clientId);
    if (!source.success || !client.success) {
      return { success: false, message: "Origem inválida." };
    }

    const supabase = await requireAuthenticatedClient();
    const { data, error } = await supabase
      .from("client_lead_sources")
      .delete()
      .eq("id", source.data)
      .eq("client_id", client.data)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return { success: false, message: "Origem não encontrada." };

    revalidateClientPaths(client.data);
    return { success: true, message: "Origem excluída." };
  } catch (error) {
    return getActionError(error);
  }
}

export async function reorderLeadSourceAction(
  sourceId: string,
  clientId: string,
  direction: "up" | "down",
): Promise<ActionResult> {
  try {
    const source = uuidSchema.safeParse(sourceId);
    const client = uuidSchema.safeParse(clientId);
    if (
      !source.success ||
      !client.success ||
      !["up", "down"].includes(direction)
    ) {
      return { success: false, message: "Reordenação inválida." };
    }

    const supabase = await requireAuthenticatedClient();
    const { data, error } = await supabase
      .from("client_lead_sources")
      .select("id, sort_order")
      .eq("client_id", client.data)
      .order("sort_order")
      .order("name");
    if (error) throw new Error(error.message);

    const currentIndex = data.findIndex((item) => item.id === source.data);
    const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= data.length) {
      return { success: false, message: "Esta origem já está no limite da lista." };
    }

    const current = data[currentIndex];
    const target = data[targetIndex];
    const [currentResult, targetResult] = await Promise.all([
      supabase
        .from("client_lead_sources")
        .update({ sort_order: target.sort_order })
        .eq("id", current.id)
        .eq("client_id", client.data),
      supabase
        .from("client_lead_sources")
        .update({ sort_order: current.sort_order })
        .eq("id", target.id)
        .eq("client_id", client.data),
    ]);
    if (currentResult.error) throw new Error(currentResult.error.message);
    if (targetResult.error) throw new Error(targetResult.error.message);

    revalidateClientPaths(client.data);
    return { success: true };
  } catch (error) {
    return getActionError(error);
  }
}
