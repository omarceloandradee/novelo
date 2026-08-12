"use server";

import { revalidatePath } from "next/cache";

import { getActionError } from "@/lib/actions/result";
import { getReportConsolidatedUsages } from "@/lib/data/report-consolidated-usage";
import {
  getReportDeleteBlockMessage,
  getReportDeleteErrorMessage,
} from "@/lib/reports/delete-guard";
import { generateSecurePublicReportToken } from "@/lib/reports/public-token.server";
import { requireAuthenticatedClient } from "@/lib/supabase/auth";
import { uuidSchema } from "@/lib/validations/client";
import {
  createReportSchema,
  monthToPeriodStart,
  publicLinkResultSchema,
  reportPublicationComparisonSchema,
  savedReportProgressSchema,
  saveReportValuesSchema,
} from "@/lib/validations/report";
import type { ActionResult } from "@/types/client";
import type { SavedReportProgress } from "@/types/report";

function revalidateReportPublication(reportId: string) {
  revalidatePath("/relatorios");
  revalidatePath(`/relatorios/${reportId}`);
  revalidatePath(`/relatorios/${reportId}/visualizar`);
}

function getPublicationError(error: { code?: string; message?: string } | null) {
  if (!error) return null;
  if (error.message?.includes("report_not_found")) {
    return "Relatório não encontrado.";
  }
  if (error.message?.includes("report_must_be_complete")) {
    return "Conclua o relatório antes de publicá-lo.";
  }
  if (error.message?.includes("report_not_published")) {
    return "Este relatório não está publicado.";
  }
  if (error.message?.includes("public_link_not_found")) {
    return "O link público deste relatório não foi encontrado.";
  }
  if (error.code === "42501") return "Sua sessão não permite esta ação.";
  return null;
}

export async function createReportAction(values: {
  clientId: string;
  month: string;
}): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = createReportSchema.safeParse(values);
    if (!parsed.success) {
      return { success: false, message: parsed.error.issues[0].message };
    }

    const supabase = await requireAuthenticatedClient();
    const { data, error } = await supabase.rpc("create_monthly_report", {
      p_client_id: parsed.data.clientId,
      p_period_start: monthToPeriodStart(parsed.data.month),
    });

    if (error?.code === "23505") {
      return {
        success: false,
        message: "Já existe um relatório para este cliente neste mês.",
      };
    }
    if (error?.message.includes("client_not_found_or_inactive")) {
      return {
        success: false,
        message: "O cliente não existe ou está inativo.",
      };
    }
    if (error) throw new Error(error.message);
    if (!data) throw new Error("O relatório não retornou um identificador válido.");

    revalidatePath("/relatorios");
    revalidatePath(`/relatorios/${data}`);
    return {
      success: true,
      data: { id: data },
      message: "Relatório criado com sucesso.",
    };
  } catch (error) {
    return getActionError<{ id: string }>(error);
  }
}

export async function deleteReportAction(reportId: string): Promise<ActionResult> {
  try {
    const parsedId = uuidSchema.safeParse(reportId);
    if (!parsedId.success) {
      return { success: false, message: "Relatório inválido." };
    }

    const supabase = await requireAuthenticatedClient();
    const consolidatedUsages = await getReportConsolidatedUsages(
      supabase,
      parsedId.data,
    );
    const blockMessage = getReportDeleteBlockMessage(consolidatedUsages);
    if (blockMessage) {
      return { success: false, message: blockMessage };
    }

    const { data, error } = await supabase
      .from("reports")
      .delete()
      .eq("id", parsedId.data)
      .select("id")
      .maybeSingle();
    const deleteErrorMessage = getReportDeleteErrorMessage(error);
    if (deleteErrorMessage) {
      return { success: false, message: deleteErrorMessage };
    }
    if (error) throw new Error(error.message);
    if (!data) return { success: false, message: "Relatório não encontrado." };

    revalidatePath("/relatorios");
    revalidatePath(`/relatorios/${parsedId.data}`);
    return { success: true, message: "Relatório excluído com sucesso." };
  } catch (error) {
    return getActionError(error);
  }
}

export async function reopenReportAction(reportId: string): Promise<ActionResult> {
  try {
    const parsedId = uuidSchema.safeParse(reportId);
    if (!parsedId.success) {
      return { success: false, message: "Relatório inválido." };
    }

    const supabase = await requireAuthenticatedClient();
    const { data: report, error: reportError } = await supabase
      .from("reports")
      .select("id, status")
      .eq("id", parsedId.data)
      .maybeSingle();

    if (reportError) throw new Error(reportError.message);
    if (!report) return { success: false, message: "Relatório não encontrado." };

    if (report.status === "published") {
      return {
        success: false,
        message:
          "Despublique o relatório antes de reabri-lo para edição.",
      };
    }

    if (report.status !== "complete") {
      return {
        success: false,
        message: "Somente relatórios concluídos podem ser reabertos.",
      };
    }

    const { data, error } = await supabase
      .from("reports")
      .update({ status: "draft" })
      .eq("id", parsedId.data)
      .eq("status", "complete")
      .select("id")
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data) {
      return {
        success: false,
        message: "Não foi possível reabrir o relatório. Atualize a página e tente novamente.",
      };
    }

    revalidatePath("/relatorios");
    revalidatePath(`/relatorios/${parsedId.data}`);
    revalidatePath(`/relatorios/${parsedId.data}/visualizar`);
    return { success: true, message: "Relatório reaberto para edição." };
  } catch (error) {
    return getActionError(error);
  }
}

export async function saveReportValuesAction(values: {
  reportId: string;
  metrics: { id: string; value: number | null }[];
  leadSources: { id: string; value: number | null }[];
  markComplete?: boolean;
}): Promise<ActionResult<SavedReportProgress>> {
  try {
    const parsed = saveReportValuesSchema.safeParse(values);
    if (!parsed.success) {
      return { success: false, message: parsed.error.issues[0].message };
    }

    const supabase = await requireAuthenticatedClient();
    const { data, error } = await supabase.rpc("save_report_values", {
      p_report_id: parsed.data.reportId,
      p_metrics: parsed.data.metrics,
      p_lead_sources: parsed.data.leadSources,
      p_mark_complete: parsed.data.markComplete,
    });

    if (error?.message.includes("report_not_found")) {
      return { success: false, message: "Relatório não encontrado." };
    }
    if (
      error?.message.includes("does_not_belong_to_report") ||
      error?.code === "42501"
    ) {
      return {
        success: false,
        message: "Um dos campos não pertence a este relatório.",
      };
    }
    if (error?.message.includes("invalid_")) {
      return {
        success: false,
        message: "Há valores inválidos. Revise os campos e tente novamente.",
      };
    }
    if (error) throw new Error(error.message);

    const progress = savedReportProgressSchema.safeParse(data);
    if (!progress.success) {
      throw new Error("O banco retornou um resultado de salvamento inválido.");
    }

    revalidatePath("/relatorios");
    revalidatePath(`/relatorios/${parsed.data.reportId}`);
    return {
      success: true,
      data: progress.data,
      message: parsed.data.markComplete
        ? "Relatório marcado como concluído."
        : "Dados salvos.",
    };
  } catch (error) {
    return getActionError<SavedReportProgress>(error);
  }
}

export async function publishReportAction(
  reportId: string,
): Promise<ActionResult<{ token: string }>> {
  const parsedId = uuidSchema.safeParse(reportId);
  if (!parsedId.success) {
    return { success: false, message: "Relatório inválido." };
  }

  try {
    const supabase = await requireAuthenticatedClient();

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const { data, error } = await supabase.rpc("publish_report", {
        p_report_id: parsedId.data,
        p_token: generateSecurePublicReportToken(),
      });

      if (error?.code === "23505") continue;
      const friendlyError = getPublicationError(error);
      if (friendlyError) return { success: false, message: friendlyError };
      if (error) throw new Error(error.message);

      const result = publicLinkResultSchema.safeParse(data);
      if (!result.success) throw new Error("Resposta de publicação inválida.");

      revalidateReportPublication(parsedId.data);
      return {
        success: true,
        data: { token: result.data.token },
        message: "Relatório publicado com sucesso.",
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

export async function saveReportPublicationComparisonAction(
  values: {
    reportId: string;
    allowUnpublishedPreviousComparison: boolean;
  },
): Promise<ActionResult> {
  try {
    const parsed = reportPublicationComparisonSchema.safeParse(values);
    if (!parsed.success) {
      return { success: false, message: "Configuração de comparação inválida." };
    }

    const supabase = await requireAuthenticatedClient();
    const { data, error } = await supabase
      .from("reports")
      .update({
        allow_unpublished_previous_comparison:
          parsed.data.allowUnpublishedPreviousComparison,
      })
      .eq("id", parsed.data.reportId)
      .select("id")
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data) return { success: false, message: "Relatório não encontrado." };

    revalidateReportPublication(parsed.data.reportId);
    return { success: true, message: "Configuração de comparativos atualizada." };
  } catch (error) {
    return getActionError(error);
  }
}

export async function unpublishReportAction(
  reportId: string,
): Promise<ActionResult> {
  const parsedId = uuidSchema.safeParse(reportId);
  if (!parsedId.success) {
    return { success: false, message: "Relatório inválido." };
  }

  try {
    const supabase = await requireAuthenticatedClient();
    const { error } = await supabase.rpc("unpublish_report", {
      p_report_id: parsedId.data,
    });
    const friendlyError = getPublicationError(error);
    if (friendlyError) return { success: false, message: friendlyError };
    if (error) throw new Error(error.message);

    revalidateReportPublication(parsedId.data);
    return { success: true, message: "Relatório despublicado." };
  } catch (error) {
    return getActionError(error);
  }
}

export async function regeneratePublicLinkAction(
  reportId: string,
): Promise<ActionResult<{ token: string }>> {
  const parsedId = uuidSchema.safeParse(reportId);
  if (!parsedId.success) {
    return { success: false, message: "Relatório inválido." };
  }

  try {
    const supabase = await requireAuthenticatedClient();

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const { data, error } = await supabase.rpc(
        "regenerate_report_public_link",
        {
          p_report_id: parsedId.data,
          p_token: generateSecurePublicReportToken(),
        },
      );

      if (error?.code === "23505") continue;
      const friendlyError = getPublicationError(error);
      if (friendlyError) return { success: false, message: friendlyError };
      if (error) throw new Error(error.message);

      const result = publicLinkResultSchema.safeParse(data);
      if (!result.success) throw new Error("Resposta de regeneração inválida.");

      revalidateReportPublication(parsedId.data);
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
