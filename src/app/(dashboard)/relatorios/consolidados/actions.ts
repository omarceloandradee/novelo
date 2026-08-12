"use server";

import { revalidatePath } from "next/cache";

import { getActionError } from "@/lib/actions/result";
import { generateSecurePublicReportToken } from "@/lib/reports/public-token.server";
import { requireAuthenticatedClient } from "@/lib/supabase/auth";
import { uuidSchema } from "@/lib/validations/client";
import {
  createConsolidatedReportSchema,
  updateConsolidatedReportSchema,
} from "@/lib/validations/consolidated-report";
import { publicLinkResultSchema } from "@/lib/validations/report";
import type { ActionResult } from "@/types/client";

function revalidateConsolidatedReport(id: string) {
  revalidatePath("/relatorios");
  revalidatePath(`/relatorios/consolidados/${id}`);
  revalidatePath(`/relatorios/consolidados/${id}/visualizar`);
}

function getConsolidatedDraftError(error: { code?: string; message?: string } | null) {
  if (!error) return null;
  if (error.code === "42501" || error.message?.includes("not authorized")) {
    return "Sua sess\u00e3o n\u00e3o permite esta a\u00e7\u00e3o.";
  }
  if (error.message?.includes("client not found or inactive")) {
    return "O cliente n\u00e3o existe ou est\u00e1 inativo.";
  }
  if (error.message?.includes("only draft consolidated reports can be updated")) {
    return "Relat\u00f3rios publicados n\u00e3o podem ser editados nesta etapa.";
  }
  if (error.message?.includes("consolidated report not found")) {
    return "Relat\u00f3rio consolidado n\u00e3o encontrado.";
  }
  if (error.message?.includes("reports must exist")) {
    return "Revise os relat\u00f3rios selecionados e tente novamente.";
  }
  return null;
}

function getConsolidatedPublicationError(
  error: { code?: string; message?: string } | null,
) {
  if (!error) return null;
  if (error.code === "42501" || error.message?.includes("not_authorized")) {
    return "Sua sessão não permite esta ação.";
  }
  if (error.message?.includes("consolidated_report_not_found")) {
    return "Relatório consolidado não encontrado.";
  }
  if (error.message?.includes("consolidated_report_must_be_draft")) {
    return "Este relatório consolidado já está publicado.";
  }
  if (error.message?.includes("consolidated_report_not_published")) {
    return "Este relatório consolidado não está publicado.";
  }
  if (error.message?.includes("client_not_found_or_inactive")) {
    return "O cliente deste consolidado não existe ou está inativo.";
  }
  if (
    error.message?.includes("at_least_two_reports_are_required") ||
    error.message?.includes("consolidated_items_must_belong_to_the_client_and_be_published")
  ) {
    return "Revise a composição: são necessários pelo menos dois relatórios publicados do mesmo cliente.";
  }
  if (error.message?.includes("consolidated_public_link_not_found")) {
    return "O link público deste consolidado não foi encontrado.";
  }
  return null;
}

export async function createConsolidatedReportDraftAction(values: {
  clientId: string;
  title: string;
  reportIds: string[];
}): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = createConsolidatedReportSchema.safeParse(values);
    if (!parsed.success) {
      return { success: false, message: parsed.error.issues[0].message };
    }

    const supabase = await requireAuthenticatedClient();
    const { data, error } = await supabase.rpc(
      "create_consolidated_report_draft",
      {
        p_client_id: parsed.data.clientId,
        p_title: parsed.data.title,
        p_report_ids: parsed.data.reportIds,
      },
    );
    const friendlyError = getConsolidatedDraftError(error);
    if (friendlyError) return { success: false, message: friendlyError };
    if (error) throw new Error(error.message);
    if (!uuidSchema.safeParse(data).success) {
      throw new Error("A cria\u00e7\u00e3o do consolidado n\u00e3o retornou um identificador v\u00e1lido.");
    }

    revalidateConsolidatedReport(data);
    return {
      success: true,
      data: { id: data },
      message: "Relat\u00f3rio consolidado salvo como rascunho.",
    };
  } catch (error) {
    return getActionError<{ id: string }>(error);
  }
}

export async function updateConsolidatedReportDraftAction(values: {
  consolidatedReportId: string;
  title: string;
  reportIds: string[];
}): Promise<ActionResult<{ id: string }>> {
  try {
    const parsedId = uuidSchema.safeParse(values.consolidatedReportId);
    const parsedValues = updateConsolidatedReportSchema.safeParse({
      title: values.title,
      reportIds: values.reportIds,
    });
    if (!parsedId.success || !parsedValues.success) {
      return {
        success: false,
        message: parsedValues.success
          ? "Relat\u00f3rio consolidado inv\u00e1lido."
          : parsedValues.error.issues[0].message,
      };
    }

    const supabase = await requireAuthenticatedClient();
    const { data, error } = await supabase.rpc(
      "update_consolidated_report_draft",
      {
        p_consolidated_report_id: parsedId.data,
        p_title: parsedValues.data.title,
        p_report_ids: parsedValues.data.reportIds,
      },
    );
    const friendlyError = getConsolidatedDraftError(error);
    if (friendlyError) return { success: false, message: friendlyError };
    if (error) throw new Error(error.message);
    if (!uuidSchema.safeParse(data).success) {
      throw new Error("A atualiza\u00e7\u00e3o do consolidado n\u00e3o retornou um identificador v\u00e1lido.");
    }

    revalidateConsolidatedReport(data);
    return { success: true, data: { id: data }, message: "Rascunho atualizado." };
  } catch (error) {
    return getActionError<{ id: string }>(error);
  }
}

export async function deleteConsolidatedReportDraftAction(
  consolidatedReportId: string,
): Promise<ActionResult> {
  try {
    const parsedId = uuidSchema.safeParse(consolidatedReportId);
    if (!parsedId.success) {
      return { success: false, message: "Relat\u00f3rio consolidado inv\u00e1lido." };
    }

    const supabase = await requireAuthenticatedClient();
    const { data, error } = await supabase
      .from("consolidated_reports")
      .delete()
      .eq("id", parsedId.data)
      .eq("status", "draft")
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) {
      return {
        success: false,
        message: "Somente relat\u00f3rios consolidados em rascunho podem ser exclu\u00eddos.",
      };
    }

    revalidatePath("/relatorios");
    return { success: true, message: "Relat\u00f3rio consolidado exclu\u00eddo." };
  } catch (error) {
    return getActionError(error);
  }
}

export async function publishConsolidatedReportAction(
  consolidatedReportId: string,
): Promise<ActionResult<{ token: string }>> {
  const parsedId = uuidSchema.safeParse(consolidatedReportId);
  if (!parsedId.success) {
    return { success: false, message: "Relatório consolidado inválido." };
  }

  try {
    const supabase = await requireAuthenticatedClient();

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const { data, error } = await supabase.rpc("publish_consolidated_report", {
        p_consolidated_report_id: parsedId.data,
        p_token: generateSecurePublicReportToken(),
      });

      if (error?.code === "23505") continue;
      const friendlyError = getConsolidatedPublicationError(error);
      if (friendlyError) return { success: false, message: friendlyError };
      if (error) throw new Error(error.message);

      const result = publicLinkResultSchema.pick({ token: true }).safeParse(data);
      if (!result.success) throw new Error("Resposta de publicação inválida.");

      revalidateConsolidatedReport(parsedId.data);
      return {
        success: true,
        data: { token: result.data.token },
        message: "Relatório consolidado publicado com sucesso.",
      };
    }

    return {
      success: false,
      message: "Não foi possível gerar um link seguro. Tente novamente.",
    };
  } catch (error) {
    return getActionError<{ token: string }>(error);
  }
}

export async function unpublishConsolidatedReportAction(
  consolidatedReportId: string,
): Promise<ActionResult> {
  const parsedId = uuidSchema.safeParse(consolidatedReportId);
  if (!parsedId.success) {
    return { success: false, message: "Relatório consolidado inválido." };
  }

  try {
    const supabase = await requireAuthenticatedClient();
    const { error } = await supabase.rpc("unpublish_consolidated_report", {
      p_consolidated_report_id: parsedId.data,
    });
    const friendlyError = getConsolidatedPublicationError(error);
    if (friendlyError) return { success: false, message: friendlyError };
    if (error) throw new Error(error.message);

    revalidateConsolidatedReport(parsedId.data);
    return { success: true, message: "Relatório consolidado despublicado." };
  } catch (error) {
    return getActionError(error);
  }
}

export async function regenerateConsolidatedPublicLinkAction(
  consolidatedReportId: string,
): Promise<ActionResult<{ token: string }>> {
  const parsedId = uuidSchema.safeParse(consolidatedReportId);
  if (!parsedId.success) {
    return { success: false, message: "Relatório consolidado inválido." };
  }

  try {
    const supabase = await requireAuthenticatedClient();

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const { data, error } = await supabase.rpc(
        "regenerate_consolidated_report_public_link",
        {
          p_consolidated_report_id: parsedId.data,
          p_token: generateSecurePublicReportToken(),
        },
      );

      if (error?.code === "23505") continue;
      const friendlyError = getConsolidatedPublicationError(error);
      if (friendlyError) return { success: false, message: friendlyError };
      if (error) throw new Error(error.message);

      const result = publicLinkResultSchema.safeParse(data);
      if (!result.success) throw new Error("Resposta de regeneração inválida.");

      revalidateConsolidatedReport(parsedId.data);
      return {
        success: true,
        data: { token: result.data.token },
        message: "Novo link gerado. O link anterior foi invalidado.",
      };
    }

    return {
      success: false,
      message: "Não foi possível gerar um novo link seguro. Tente novamente.",
    };
  } catch (error) {
    return getActionError<{ token: string }>(error);
  }
}
