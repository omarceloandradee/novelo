"use client";

import { KeyRound, LoaderCircle, LogOut, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { changePasswordAction } from "@/app/(dashboard)/configuracoes/actions";
import { AppSurface, IconBox } from "@/components/shared/product-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function ChangePasswordDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [messageType, setMessageType] = useState<"success" | "error" | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setMessageType(null);

    startTransition(async () => {
      const result = await changePasswordAction({
        currentPassword,
        password,
        confirmPassword,
      });
      setMessage(result.message ?? null);
      setMessageType(result.success ? "success" : "error");
      if (!result.success) return;

      setCurrentPassword("");
      setPassword("");
      setConfirmPassword("");
      setIsRedirecting(true);
      window.setTimeout(() => {
        router.replace("/login");
        router.refresh();
      }, 1200);
    });
  }

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <KeyRound aria-hidden="true" />
        Alterar senha
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Alterar senha</DialogTitle>
            <DialogDescription>
              Confirme sua senha atual e defina uma nova senha com pelo menos 12 caracteres.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="current-password">Senha atual</Label>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-password">Nova senha</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <p className="text-xs text-muted-foreground">Mínimo de 12 caracteres.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirmar nova senha</Label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </div>
            {message ? (
              <p className={`text-sm ${messageType === "success" ? "text-emerald-700 dark:text-emerald-300" : "text-destructive"}`} role={messageType === "error" ? "alert" : "status"}>
                {message}
              </p>
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isRedirecting}>
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isPending || isRedirecting}
              >
                {isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <KeyRound aria-hidden="true" />}
                {isRedirecting ? "Encerrando sessão..." : "Atualizar senha"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function SecuritySettings({
  email,
  signOut,
}: {
  email: string;
  signOut: () => Promise<void>;
}) {
  return (
    <AppSurface className="p-6 sm:p-7">
      <div className="flex items-start gap-3">
        <IconBox icon={ShieldCheck} />
        <div>
          <h2 className="font-heading text-xl font-semibold tracking-[-0.025em]">Conta e segurança</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Informações de acesso e controles da sua sessão atual.
          </p>
        </div>
      </div>

      <div className="mt-7 grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl bg-surface-soft p-5 lg:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">E-mail da conta</p>
          <p className="mt-2 break-all font-semibold text-foreground">{email}</p>
          <p className="mt-1 text-xs text-muted-foreground">Gerenciado pela sua conta de acesso.</p>
        </div>
        <div className="rounded-2xl bg-surface-soft p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Sessão</p>
          <div className="mt-2 flex items-center gap-2">
            <Badge className="border-emerald-200 bg-emerald-50/80 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300">
              <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              Atual
            </Badge>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Sessão protegida e autenticada.</p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
        <ChangePasswordDialog />
        <form action={signOut}>
          <Button
            type="submit"
            variant="ghost"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/25"
          >
            <LogOut aria-hidden="true" />
            Sair da conta
          </Button>
        </form>
      </div>
    </AppSurface>
  );
}
