import type { ActionResult } from "@/types/client";

const safeMessages = new Map<string, string>([
  ["UNAUTHENTICATED", "Sua sessão expirou. Entre novamente."],
  ["UNAUTHORIZED", "Seu acesso ao Novelo não está ativo."],
  ["FORBIDDEN", "Você não tem permissão para concluir esta ação."],
]);

export function getActionError<T = undefined>(error: unknown): ActionResult<T> {
  if (error instanceof Error) {
    const safeMessage = safeMessages.get(error.message);
    if (safeMessage) return { success: false, message: safeMessage };

    if (process.env.NODE_ENV === "development") {
      console.error("Server action failed", error);
    }
  }

  return {
    success: false,
    message: "Não foi possível concluir a operação. Tente novamente.",
  };
}
