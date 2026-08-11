"use client";

import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";

type TurnstileStatus = "loading" | "ready" | "verified" | "expired" | "error";

type TurnstileOptions = {
  callback: (token: string) => void;
  "error-callback": () => void;
  "expired-callback": () => void;
  "timeout-callback": () => void;
  sitekey: string;
  theme: "light" | "dark";
};

type TurnstileApi = {
  remove: (widgetId: string) => void;
  render: (container: HTMLElement, options: TurnstileOptions) => string;
  reset: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const TURNSTILE_SCRIPT_ID = "cloudflare-turnstile-script";
const TURNSTILE_SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

function loadTurnstileScript() {
  if (window.turnstile) return Promise.resolve(window.turnstile);

  return new Promise<TurnstileApi>((resolve, reject) => {
    const existing = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
    const script = existing ?? document.createElement("script");

    function resolveApi() {
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error("TURNSTILE_UNAVAILABLE"));
    }

    script.addEventListener("load", resolveApi, { once: true });
    script.addEventListener(
      "error",
      () => reject(new Error("TURNSTILE_UNAVAILABLE")),
      { once: true },
    );

    if (!existing) {
      script.id = TURNSTILE_SCRIPT_ID;
      script.src = TURNSTILE_SCRIPT_URL;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  });
}

type TurnstileWidgetProps = {
  onTokenChange: (token: string | null) => void;
  resetKey: number;
};

export function TurnstileWidget({
  onTokenChange,
  resetKey,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const { resolvedTheme } = useTheme();
  const [status, setStatus] = useState<TurnstileStatus>("loading");
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const theme = resolvedTheme === "dark" ? "dark" : "light";

  useEffect(() => {
    if (!siteKey || !containerRef.current) return;

    let disposed = false;
    let widgetId: string | null = null;
    onTokenChange(null);
    setStatus("loading");

    void loadTurnstileScript()
      .then((turnstile) => {
        if (disposed || !containerRef.current) return;

        widgetId = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme,
          callback: (token) => {
            if (disposed) return;
            onTokenChange(token);
            setStatus("verified");
          },
          "expired-callback": () => {
            if (disposed) return;
            onTokenChange(null);
            setStatus("expired");
          },
          "timeout-callback": () => {
            if (disposed) return;
            onTokenChange(null);
            setStatus("expired");
          },
          "error-callback": () => {
            if (disposed) return;
            onTokenChange(null);
            setStatus("error");
          },
        });
        widgetIdRef.current = widgetId;
        setStatus("ready");
      })
      .catch(() => {
        if (disposed) return;
        onTokenChange(null);
        setStatus("error");
      });

    return () => {
      disposed = true;
      onTokenChange(null);
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
      if (widgetIdRef.current === widgetId) widgetIdRef.current = null;
    };
  }, [onTokenChange, siteKey, theme]);

  useEffect(() => {
    if (resetKey === 0) return;

    onTokenChange(null);
    if (widgetIdRef.current && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
      setStatus("ready");
    }
  }, [onTokenChange, resetKey]);

  if (!siteKey) {
    return (
      <p className="text-sm text-destructive" role="alert">
        {process.env.NODE_ENV === "development"
          ? "A verificação de segurança não está configurada. Defina NEXT_PUBLIC_TURNSTILE_SITE_KEY e reinicie o servidor."
          : "A verificação de segurança não está disponível."}
      </p>
    );
  }

  return (
    <div className="space-y-2" aria-live="polite">
      <div ref={containerRef} aria-label="Verificação de segurança" />
      {status === "loading" ? (
        <p className="text-sm text-muted-foreground">Carregando verificação de segurança...</p>
      ) : null}
      {status === "expired" ? (
        <p className="text-sm text-destructive" role="alert">
          A verificação expirou. Tente novamente.
        </p>
      ) : null}
      {status === "error" ? (
        <p className="text-sm text-destructive" role="alert">
          Não foi possível concluir a verificação de segurança.
        </p>
      ) : null}
    </div>
  );
}
