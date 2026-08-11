type AuthenticationError = {
  code?: string;
  message?: string;
  status?: number;
};

function getErrorFingerprint(error: AuthenticationError) {
  return `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
}

export function getLoginErrorMessage(error: AuthenticationError) {
  const fingerprint = getErrorFingerprint(error);

  if (
    error.status === 429 ||
    fingerprint.includes("rate limit") ||
    fingerprint.includes("too many requests") ||
    fingerprint.includes("over_request_rate_limit")
  ) {
    return "Muitas tentativas. Aguarde alguns instantes e tente novamente.";
  }

  if (fingerprint.includes("captcha") || fingerprint.includes("turnstile")) {
    return "A verificação de segurança não pôde ser concluída.";
  }

  if (
    error.status === 400 ||
    error.status === 401 ||
    fingerprint.includes("invalid_credentials")
  ) {
    return "E-mail ou senha inválidos.";
  }

  return "Não foi possível entrar agora. Tente novamente.";
}
