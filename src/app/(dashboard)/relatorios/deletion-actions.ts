"use server";

import { revalidatePath } from "next/cache";

import { getActionError } from "@/lib/actions/result";
import { requireAuthenticatedClient } from "@/lib/supabase/auth";
import { uuidSchema } from "@/lib/validations/client";
import type { ActionResult } from "@/types/client";

export type DeletableReportType = "monthly" | "consolidated";
export type ReportDeletionEligibility =
  | "eligible"
  | "published"
  | "ever_published"
  | "legacy_unknown"
  | "linked_to_consolidated"
  | "status_not_deletable"
  | "not_found";

const eligibilityValues = new Set<ReportDeletionEligibility>([
  "eligible",
  "published",
  "ever_published",
  "legacy_unknown",
  "linked_to_consolidated",
  "status_not_deletable",
  "not_found",
]);

function getDeletionMessage(error: { code?: string; message?: string } | null) {
  if (!error) return null;
  const message = error.message ?? "";

  if (error.code === "42501" || message.includes("not_authorized")) {
    return "Somente administradores ativos podem excluir relatórios.";
  }
  if (message.includes("report_linked_to_consolidated")) {
    return "Este relatório mensal está vinculado a um consolidado e não pode ser excluído.";
  }
  if (
    message.includes("report_previously_published") ||
    message.includes("report_published_protected") ||
    message.includes("consolidated_report_previously_published") ||
    message.includes("consolidated_report_published_protected")
  ) {
    return "Relatórios que já foram publicados não podem ser excluídos, mesmo após despublicação.";
  }
  if (
    message.includes("report_publication_history_unknown") ||
    message.includes("consolidated_publication_history_unknown")
  ) {
    return "Não foi possível determinar com segurança o histórico de publicação deste relatório. A exclusão está bloqueada para preservar o histórico.";
  }
  if (
    message.includes("report_status_not_deletable") ||
    message.includes("consolidated_report_status_not_deletable")
  ) {
    return "O estado atual deste relatório não permite sua exclusão.";
  }
  if (
    message.includes("report_not_found") ||
    message.includes("consolidated_report_not_found")
  ) {
    return "Relatório não encontrado. Atualize a página e tente novamente.";
  }

  return null;
}

function validateRequest(recordType: string, recordId: string) {
  if (recordType !== "monthly" && recordType !== "consolidated") {
    return { success: false as const, message: "Tipo de relatório inválido." };
  }
  const parsedId = uuidSchema.safeParse(recordId);
  if (!parsedId.success) {
    return { success: false as const, message: "Relatório inválido." };
  }
  return { success: true as const, recordType, recordId: parsedId.data };
}

export async function checkReportDeletionEligibilityAction(
  recordType: DeletableReportType,
  recordId: string,
): Promise<ActionResult<{ eligibility: ReportDeletionEligibility }>> {
  const parsed = validateRequest(recordType, recordId);
  if (!parsed.success) return parsed;

  try {
    const supabase = await requireAuthenticatedClient();
    const { data, error } = await supabase.rpc(
      "check_report_deletion_eligibility",
      { p_record_type: parsed.recordType, p_record_id: parsed.recordId },
    );
    const message = getDeletionMessage(error);
    if (message) return { success: false, message };
    if (error) throw new Error(error.message);
    if (typeof data !== "string" || !eligibilityValues.has(data as ReportDeletionEligibility)) {
      throw new Error("Unexpected report deletion eligibility response.");
    }

    return {
      success: true,
      data: { eligibility: data as ReportDeletionEligibility },
    };
  } catch (error) {
    return getActionError<{ eligibility: ReportDeletionEligibility }>(error);
  }
}

export async function deleteReportPermanentlyAction(
  recordType: DeletableReportType,
  recordId: string,
  confirmation: string,
): Promise<ActionResult> {
  const parsed = validateRequest(recordType, recordId);
  if (!parsed.success) return parsed;
  if (confirmation !== "EXCLUIR") {
    return { success: false, message: "Digite EXCLUIR para confirmar a operação." };
  }

  try {
    const supabase = await requireAuthenticatedClient();
    const { data, error } = await supabase.rpc("delete_report_if_eligible", {
      p_record_type: parsed.recordType,
      p_record_id: parsed.recordId,
    });
    const message = getDeletionMessage(error);
    if (message) return { success: false, message };
    if (error) throw new Error(error.message);
    if (data !== parsed.recordId) {
      throw new Error("Report deletion did not return the requested record.");
    }

    revalidatePath("/relatorios");
    if (parsed.recordType === "monthly") {
      revalidatePath(`/relatorios/${parsed.recordId}`);
      revalidatePath(`/relatorios/${parsed.recordId}/visualizar`);
    } else {
      revalidatePath(`/relatorios/consolidados/${parsed.recordId}`);
      revalidatePath(`/relatorios/consolidados/${parsed.recordId}/visualizar`);
    }

    return {
      success: true,
      message:
        parsed.recordType === "monthly"
          ? "Relatório excluído com sucesso."
          : "Relatório consolidado excluído com sucesso.",
    };
  } catch (error) {
    return getActionError(error);
  }
}
