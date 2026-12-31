"use server";

import { revalidatePath } from "next/cache";

import { getActionError } from "@/lib/actions/result";
import { resolveClientPrimaryColorForSave } from "@/lib/clients/client-primary-color";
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

    const supabase = await requireAuthenticatedClient();
    let storedPrimaryColor: string | null = null;
    if (!create) {
      const { data: existingClient, error: clientError } = await supabase
        .from("clients")
        .select("primary_color")
        .eq("id", clientId)
        .maybeSingle();

      if (clientError) throw new Error(clientError.message);
      if (!existingClient) {
        return { success: false, message: "Cliente não encontrado." };
      }
      storedPrimaryColor = existingClient.primary_color;
    }
    const primaryColor = resolveClientPrimaryColorForSave(
      create,
      storedPrimaryColor,
    );

    const logo = readLogo(formData);
    if (logo) {
      const logoError = await validateLogo(logo);
      if (logoError) return { success: false, message: logoError, field: "logo" };
    }

    const logoPath = logo ? await uploadClientLogo(supabase, clientId, logo) : null;
    // The database may have committed before an HTTP failure reaches the caller.
    // Leave a staged upload in place for a separately verified cleanup.
    const { data: previousLogo, error } = await supabase.rpc("save_client_details", {
      p_client_id: clientId,
      p_create: create,
      p_name: parsed.data.name,
      p_slug_base: createSlug(parsed.data.name),
      p_website: parsed.data.website,
      p_primary_color: primaryColor,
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

export type ClientDeletionEligibilityResult =
  | {
      success: true;
      status: "eligible" | "has_reports" | "not_found";
    }
  | { success: false; message: string };

export type ClientDeletionActionResult =
  | { outcome: "deleted"; cleanupPending: boolean }
  | { outcome: "blocked" }
  | { outcome: "error"; message: string };

export type ClientLogoCleanupRetryResult =
  | { success: true; cleaned: number; pending: number }
  | { success: false; message: string };

function clientDeletionErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message === "UNAUTHENTICATED") {
    return "Entre novamente para excluir clientes.";
  }
  if (message === "UNAUTHORIZED" || message.includes("not_authorized")) {
    return "Somente administradores ativos podem excluir clientes.";
  }
  if (message.includes("client_logo_path_invalid")) {
    return "O caminho do logotipo precisa ser revisado antes de excluir este cliente.";
  }
  return "Não foi possível concluir a exclusão do cliente. Tente novamente.";
}

export async function checkClientDeletionEligibilityAction(
  clientId: string,
): Promise<ClientDeletionEligibilityResult> {
  const parsedId = uuidSchema.safeParse(clientId);
  if (!parsedId.success) {
    return { success: false, message: "Cliente inválido." };
  }

  try {
    const supabase = await requireAuthenticatedClient();
    const { data, error } = await supabase.rpc(
      "check_client_deletion_eligibility",
      { p_client_id: parsedId.data },
    );
    if (error) throw new Error(error.message);
    if (data !== "eligible" && data !== "has_reports" && data !== "not_found") {
      throw new Error("client_deletion_status_invalid");
    }
    return { success: true, status: data };
  } catch (error) {
    return { success: false, message: clientDeletionErrorMessage(error) };
  }
}

async function processClientLogoCleanup(
  supabase: Awaited<ReturnType<typeof requireAuthenticatedClient>>,
  job: { job_id: string; object_path: string },
) {
  let failureCode: "storage_unavailable" | "logo_still_referenced" | null = null;

  try {
    const removed = await removeClientLogoIfUnreferenced(supabase, job.object_path);
    if (!removed) failureCode = "logo_still_referenced";
  } catch {
    failureCode = "storage_unavailable";
  }

  const { data, error } = await supabase.rpc("finish_client_logo_cleanup_job", {
    p_job_id: job.job_id,
    p_failure_code: failureCode,
  });

  return !error && data === true && failureCode === null;
}

export async function deleteClientAction(
  clientId: string,
  confirmation: string,
): Promise<ClientDeletionActionResult> {
  const parsedId = uuidSchema.safeParse(clientId);
  if (!parsedId.success) return { outcome: "error", message: "Cliente inválido." };
  if (confirmation !== "EXCLUIR") {
    return {
      outcome: "error",
      message: "Digite EXCLUIR para confirmar a operação.",
    };
  }

  try {
    const supabase = await requireAuthenticatedClient();
    const { data, error } = await supabase.rpc("delete_client_if_eligible", {
      p_client_id: parsedId.data,
    });
    if (error) throw new Error(error.message);

    const result = data?.[0];
    if (result?.deletion_status === "has_reports") {
      return { outcome: "blocked" };
    }
    if (result?.deletion_status === "not_found") {
      return { outcome: "error", message: "Cliente não encontrado." };
    }
    if (result?.deletion_status !== "deleted") {
      throw new Error("client_deletion_status_invalid");
    }

    let cleanupPending = false;
    if (result.cleanup_job_id && result.object_path) {
      cleanupPending = !(await processClientLogoCleanup(supabase, {
        job_id: result.cleanup_job_id,
        object_path: result.object_path,
      }));
    }

    revalidatePath("/clientes");
    revalidatePath("/dashboard");
    return { outcome: "deleted", cleanupPending };
  } catch (error) {
    return { outcome: "error", message: clientDeletionErrorMessage(error) };
  }
}

export async function retryPendingClientLogoCleanupAction(): Promise<ClientLogoCleanupRetryResult> {
  try {
    const supabase = await requireAuthenticatedClient();
    const { data: jobs, error } = await supabase.rpc(
      "get_pending_client_logo_cleanup_jobs",
    );
    if (error) throw new Error(error.message);

    let cleaned = 0;
    let pending = 0;
    for (const job of jobs ?? []) {
      if (
        await processClientLogoCleanup(supabase, {
          job_id: job.job_id,
          object_path: job.object_path,
        })
      ) {
        cleaned += 1;
      } else {
        pending += 1;
      }
    }

    revalidatePath("/clientes");
    return { success: true, cleaned, pending };
  } catch (error) {
    return { success: false, message: clientDeletionErrorMessage(error) };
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
