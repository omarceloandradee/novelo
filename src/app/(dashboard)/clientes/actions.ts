"use server";

import { revalidatePath } from "next/cache";

import { getActionError } from "@/lib/actions/result";
import {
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

async function createUniqueLeadSourceSlug(
  supabase: SupabaseClient<Database>,
  name: string,
  clientId: string,
  excludeId: string,
) {
  const base = createSlug(name);
  for (let suffix = 1; suffix <= 1000; suffix += 1) {
    const slug = suffix === 1 ? base : base + "-" + suffix;
    const { data, error } = await supabase
      .from("client_lead_sources")
      .select("id")
      .eq("slug", slug)
      .eq("client_id", clientId)
      .neq("id", excludeId)
      .limit(1);
    if (error) throw new Error(error.message);
    if (!data?.length) return slug;
  }
  throw new Error("Não foi possível gerar um endereço único para este nome.");
}

function revalidateClientPaths(clientId?: string) {
  revalidatePath("/clientes");
  if (clientId) {
    revalidatePath(`/clientes/${clientId}`);
    revalidatePath(`/clientes/${clientId}/editar`);
  }
}

async function saveClient(
  clientId: string,
  formData: FormData,
  create: boolean,
): Promise<ActionResult<{ id: string }>> {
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
    const logoPath = logo ? await uploadClientLogo(supabase, clientId, logo) : null;
    // The database may have committed before an HTTP failure reaches the caller.
    // Leave a staged upload in place for a separately verified cleanup.
    const { data: previousLogo, error } = await supabase.rpc("save_client_details", {
      p_client_id: clientId,
      p_create: create,
      p_name: parsed.data.name,
      p_slug_base: createSlug(parsed.data.name),
      p_website: parsed.data.website,
      p_primary_color: parsed.data.primaryColor,
      p_is_active: parsed.data.isActive,
      p_platform_ids: parsed.data.platformIds,
      p_new_logo_path: logoPath,
      p_remove_logo: formData.get("removeLogo") === "true",
    });

    if (error?.message === "client_not_found") {
      return { success: false, message: "Cliente não encontrado." };
    }
    if (error?.message === "client_platform_unavailable") {
      return { success: false, message: "Uma das plataformas selecionadas não está disponível." };
    }
    if (error) throw new Error(error.message);

    await removeClientLogoIfUnreferenced(supabase, previousLogo).catch(() => undefined);
    revalidateClientPaths(clientId);
    return {
      success: true,
      data: { id: clientId },
      message: create ? "Cliente criado com sucesso." : "Cliente atualizado com sucesso.",
    };
  } catch (error) {
    return getActionError(error);
  }
}

export async function createClientAction(formData: FormData) {
  return saveClient(crypto.randomUUID(), formData, true);
}

export async function updateClientAction(
  clientId: string,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  const parsedId = uuidSchema.safeParse(clientId);
  if (!parsedId.success) return { success: false, message: "Cliente inválido." };
  return saveClient(parsedId.data, formData, false);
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
    const { error } = await supabase.rpc("create_client_lead_source", {
      p_client_id: parsed.data.clientId,
      p_name: parsed.data.name,
      p_slug_base: createSlug(parsed.data.name),
    });
    if (error) throw new Error(error.message);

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
    const slug = await createUniqueLeadSourceSlug(
      supabase,
      parsed.data.name,
      parsed.data.clientId,
      parsedSourceId.data,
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
