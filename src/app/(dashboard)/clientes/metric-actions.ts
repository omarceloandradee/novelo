"use server";

import { revalidatePath } from "next/cache";

import { getActionError } from "@/lib/actions/result";
import { createSlug } from "@/lib/clients/slug";
import { requireAuthenticatedClient } from "@/lib/supabase/auth";
import { uuidSchema } from "@/lib/validations/client";
import { metricFormSchema } from "@/lib/validations/metric";
import type { ActionResult } from "@/types/client";
import type { Database } from "@/types/database";
import type { MetricFormValues } from "@/types/metric";
import type { SupabaseClient } from "@supabase/supabase-js";

async function ensureClientPlatform(
  supabase: SupabaseClient<Database>,
  clientId: string,
  clientPlatformId: string,
) {
  const { data, error } = await supabase
    .from("client_platforms")
    .select("id")
    .eq("id", clientPlatformId)
    .eq("client_id", clientId)
    .eq("is_active", true)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) throw new Error("Plataforma do cliente não encontrada.");
}

async function createUniqueMetricSlug(
  supabase: SupabaseClient<Database>,
  clientPlatformId: string,
  name: string,
) {
  const base = createSlug(name);

  for (let suffix = 1; suffix <= 1000; suffix += 1) {
    const slug = suffix === 1 ? base : `${base}-${suffix}`;
    const { data, error } = await supabase
      .from("client_metrics")
      .select("id")
      .eq("client_platform_id", clientPlatformId)
      .eq("slug", slug)
      .limit(1);
    if (error) throw new Error(error.message);
    if (!data.length) return slug;
  }

  throw new Error("Não foi possível gerar um identificador único para a métrica.");
}

async function getMetricForClient(
  supabase: SupabaseClient<Database>,
  metricId: string,
  clientId: string,
) {
  const { data, error } = await supabase
    .from("client_metrics")
    .select("*, client_platforms!inner(client_id)")
    .eq("id", metricId)
    .eq("client_platforms.client_id", clientId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) throw new Error("Métrica não encontrada.");
  return data;
}

function revalidateClientMetrics(clientId: string) {
  revalidatePath(`/clientes/${clientId}`);
}

export async function createClientMetricAction(
  clientId: string,
  clientPlatformId: string,
  values: MetricFormValues,
): Promise<ActionResult> {
  try {
    const parsed = metricFormSchema.safeParse({
      clientId,
      clientPlatformId,
      ...values,
    });
    if (!parsed.success) {
      return { success: false, message: parsed.error.issues[0].message };
    }

    const supabase = await requireAuthenticatedClient();
    await ensureClientPlatform(
      supabase,
      parsed.data.clientId,
      parsed.data.clientPlatformId,
    );

    const [{ data: lastMetric, error: orderError }, slug] = await Promise.all([
      supabase
        .from("client_metrics")
        .select("sort_order")
        .eq("client_platform_id", parsed.data.clientPlatformId)
        .order("sort_order", { ascending: false })
        .limit(1)
        .maybeSingle(),
      createUniqueMetricSlug(
        supabase,
        parsed.data.clientPlatformId,
        parsed.data.name,
      ),
    ]);
    if (orderError) throw new Error(orderError.message);

    const { error } = await supabase.from("client_metrics").insert({
      client_platform_id: parsed.data.clientPlatformId,
      metric_template_id: null,
      name: parsed.data.name,
      slug,
      value_type: parsed.data.valueType,
      performance_direction: parsed.data.performanceDirection,
      comparison_mode: parsed.data.comparisonMode,
      decimal_places: parsed.data.decimalPlaces,
      sort_order: (lastMetric?.sort_order ?? 0) + 10,
    });
    if (error) throw new Error(error.message);

    revalidateClientMetrics(parsed.data.clientId);
    return { success: true, message: "Métrica personalizada adicionada." };
  } catch (error) {
    return getActionError(error);
  }
}

export async function updateClientMetricAction(
  metricId: string,
  clientId: string,
  values: MetricFormValues,
): Promise<ActionResult> {
  try {
    const parsedMetricId = uuidSchema.safeParse(metricId);
    const parsedClientId = uuidSchema.safeParse(clientId);
    if (!parsedMetricId.success || !parsedClientId.success) {
      return { success: false, message: "Métrica inválida." };
    }

    const supabase = await requireAuthenticatedClient();
    const metric = await getMetricForClient(
      supabase,
      parsedMetricId.data,
      parsedClientId.data,
    );
    const parsed = metricFormSchema.safeParse({
      clientId: parsedClientId.data,
      clientPlatformId: metric.client_platform_id,
      ...values,
    });
    if (!parsed.success) {
      return { success: false, message: parsed.error.issues[0].message };
    }

    const { error } = await supabase
      .from("client_metrics")
      .update({
        name: parsed.data.name,
        value_type: parsed.data.valueType,
        performance_direction: parsed.data.performanceDirection,
        comparison_mode: parsed.data.comparisonMode,
        decimal_places: parsed.data.decimalPlaces,
      })
      .eq("id", parsedMetricId.data);
    if (error) throw new Error(error.message);

    revalidateClientMetrics(parsedClientId.data);
    return { success: true, message: "Métrica atualizada." };
  } catch (error) {
    return getActionError(error);
  }
}

export async function setClientMetricStatusAction(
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
    await getMetricForClient(supabase, metric.data, client.data);
    const { error } = await supabase
      .from("client_metrics")
      .update({ is_active: isActive })
      .eq("id", metric.data);
    if (error) throw new Error(error.message);

    revalidateClientMetrics(client.data);
    return { success: true };
  } catch (error) {
    return getActionError(error);
  }
}

export async function deleteClientMetricAction(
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
    const existing = await getMetricForClient(supabase, metric.data, client.data);
    if (existing.metric_template_id) {
      return {
        success: false,
        message: "Métricas do catálogo podem ser desativadas, mas não excluídas.",
      };
    }

    const { error } = await supabase
      .from("client_metrics")
      .delete()
      .eq("id", metric.data);
    if (error) throw new Error(error.message);

    revalidateClientMetrics(client.data);
    return { success: true, message: "Métrica personalizada excluída." };
  } catch (error) {
    return getActionError(error);
  }
}

export async function reorderClientMetricAction(
  metricId: string,
  clientId: string,
  clientPlatformId: string,
  direction: "up" | "down",
): Promise<ActionResult> {
  try {
    const metric = uuidSchema.safeParse(metricId);
    const client = uuidSchema.safeParse(clientId);
    const clientPlatform = uuidSchema.safeParse(clientPlatformId);
    if (
      !metric.success ||
      !client.success ||
      !clientPlatform.success ||
      !["up", "down"].includes(direction)
    ) {
      return { success: false, message: "Reordenação inválida." };
    }

    const supabase = await requireAuthenticatedClient();
    await ensureClientPlatform(supabase, client.data, clientPlatform.data);
    const { data, error } = await supabase
      .from("client_metrics")
      .select("id, sort_order")
      .eq("client_platform_id", clientPlatform.data)
      .order("sort_order")
      .order("name");
    if (error) throw new Error(error.message);

    const currentIndex = data.findIndex((item) => item.id === metric.data);
    const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= data.length) {
      return { success: false, message: "A métrica já está no limite da lista." };
    }

    const current = data[currentIndex];
    const target = data[targetIndex];
    const [currentResult, targetResult] = await Promise.all([
      supabase
        .from("client_metrics")
        .update({ sort_order: target.sort_order })
        .eq("id", current.id),
      supabase
        .from("client_metrics")
        .update({ sort_order: current.sort_order })
        .eq("id", target.id),
    ]);
    if (currentResult.error) throw new Error(currentResult.error.message);
    if (targetResult.error) throw new Error(targetResult.error.message);

    revalidateClientMetrics(client.data);
    return { success: true };
  } catch (error) {
    return getActionError(error);
  }
}

