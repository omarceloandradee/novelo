"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, LoaderCircle, LogIn } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";

import { TurnstileWidget } from "@/components/auth/turnstile-widget";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getCurrentAppAccess } from "@/lib/auth/app-access";
import { getLoginErrorMessage } from "@/lib/auth/login-errors";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";

export function LoginForm() {
  const router = useRouter();
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const handleCaptchaTokenChange = useCallback((token: string | null) => {
    setCaptchaToken(token);
  }, []);

  const resetCaptcha = useCallback(() => {
    setCaptchaToken(null);
    setCaptchaResetKey((value) => value + 1);
  }, []);

  async function onSubmit(values: LoginInput) {
    if (!isSupabaseConfigured()) {
      setError("root", {
        message:
          "O Supabase ainda não foi configurado. Adicione as variáveis no arquivo .env.local.",
      });
      return;
    }

    if (!captchaToken) {
      setError("root", {
        message: "Conclua a verificação de segurança para entrar.",
      });
      return;
    }

    const supabase = createClient();
    let result: Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>;

    try {
      result = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password,
        options: { captchaToken },
      });
    } catch {
      resetCaptcha();
      setError("root", { message: "Não foi possível entrar agora. Tente novamente." });
      return;
    }

    resetCaptcha();

    if (result.error) {
      setError("root", { message: getLoginErrorMessage(result.error) });
      return;
    }

    const hasAppAccess = result.data.user
      ? await getCurrentAppAccess(supabase, result.data.user.id)
      : false;

    if (!hasAppAccess) {
      await supabase.auth.signOut({ scope: "local" });
      setError("root", { message: "Seu acesso ao Novelo não está ativo." });
      return;
    }

    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {errors.root?.message && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{errors.root.message}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-2">
        <Label htmlFor="email" className="font-semibold">
          E-mail
        </Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="nome@agencia.com.br"
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-error" : undefined}
          disabled={isSubmitting}
          {...register("email")}
        />
        {errors.email && (
          <p id="email-error" className="text-sm text-destructive">
            {errors.email.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="password" className="font-semibold">
          Senha
        </Label>
        <div className="relative">
          <Input
            id="password"
            type={isPasswordVisible ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Digite sua senha"
            className="pr-11"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "password-error" : undefined}
            disabled={isSubmitting}
            {...register("password")}
          />
          <button
            type="button"
            className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
            onClick={() => setIsPasswordVisible((visible) => !visible)}
            disabled={isSubmitting}
            aria-label={isPasswordVisible ? "Ocultar senha" : "Mostrar senha"}
            aria-pressed={isPasswordVisible}
          >
            {isPasswordVisible ? (
              <EyeOff className="size-4" aria-hidden="true" />
            ) : (
              <Eye className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {errors.password && (
          <p id="password-error" className="text-sm text-destructive">
            {errors.password.message}
          </p>
        )}
      </div>

      <TurnstileWidget
        onTokenChange={handleCaptchaTokenChange}
        resetKey={captchaResetKey}
      />

      <Button
        type="submit"
        size="lg"
        className="mt-2 w-full"
        disabled={isSubmitting || !captchaToken}
      >
        {isSubmitting ? (
          <>
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            Entrando...
          </>
        ) : (
          <>
            <LogIn className="size-4" aria-hidden="true" />
            Entrar
          </>
        )}
      </Button>
    </form>
  );
}
