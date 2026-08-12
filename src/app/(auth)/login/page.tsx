import { BarChart3, CheckCircle2 } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LoginForm } from "@/app/(auth)/login/login-form";
import { Brand, NoveloSymbol } from "@/components/shared/brand";
import { getCurrentAppAccess } from "@/lib/auth/app-access";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Entrar",
  robots: {
    index: false,
    follow: false,
  },
};

const signalBars = [24, 42, 32, 58, 45, 70, 54, 82];

export default async function LoginPage() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user && (await getCurrentAppAccess(supabase, user.id))) {
      redirect("/dashboard");
    }
  }

  return (
    <main className="min-h-dvh bg-background p-3 sm:p-5 lg:p-7 [@media(min-width:1024px)_and_(max-height:800px)]:!p-4">
      <div className="mx-auto grid min-h-[calc(100dvh-1.5rem)] max-w-[94rem] overflow-hidden rounded-[2rem] border border-white/65 bg-card shadow-floating sm:min-h-[calc(100dvh-2.5rem)] lg:min-h-[calc(100dvh-3.5rem)] lg:grid-cols-[1.12fr_0.88fr] lg:rounded-[2.25rem] [@media(min-width:1024px)_and_(max-height:800px)]:!min-h-[calc(100dvh-2rem)]">
        <section className="relative hidden overflow-hidden bg-primary-container text-white lg:flex">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_82%_14%,rgb(175_159_243_/_22%),transparent_30%),linear-gradient(145deg,rgb(255_255_255_/_7%),transparent_46%)]"
          />
          <div aria-hidden="true" className="absolute -right-28 -top-[18%] size-[30rem] rounded-full border border-white/10" />
          <div aria-hidden="true" className="absolute -right-8 -top-[8%] size-[20rem] rounded-full bg-white/[0.045]" />
          <NoveloSymbol className="pointer-events-none absolute -bottom-32 -right-20 w-[34rem] opacity-[0.1]" />

          <div className="relative flex w-full flex-col p-10 xl:p-14 [@media(min-width:1024px)_and_(max-height:800px)]:!p-8">
            <Brand sidebar />

            <div className="my-auto max-w-2xl py-14 xl:py-16 [@media(min-width:1024px)_and_(max-height:800px)]:!py-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-novelo-lilac/90">
                Gestão de performance
              </p>
              <p className="font-heading mt-6 max-w-none text-5xl font-bold leading-[1.02] tracking-[-0.06em] xl:text-[3.6rem] [@media(min-width:1024px)_and_(max-height:800px)]:!mt-4 [@media(min-width:1024px)_and_(max-height:800px)]:!text-[2.75rem]">
                <span className="block">Relatórios que</span>
                <span className="block whitespace-nowrap">transformam dados em</span>
                <span className="block whitespace-nowrap">uma boa conversa.</span>
              </p>
              <p className="mt-7 max-w-lg text-base leading-7 text-white/70 xl:text-[1.05rem] [@media(min-width:1024px)_and_(max-height:800px)]:!mt-4">
                Centralize clientes, acompanhe resultados e apresente cada período em uma experiência visual consistente.
              </p>

              <div className="mt-11 grid max-w-xl grid-cols-[1.28fr_0.72fr] gap-3 [@media(min-width:1024px)_and_(max-height:800px)]:!mt-6">
                <div className="rounded-[1.35rem] border border-white/10 bg-white/[0.09] p-5 backdrop-blur-sm [@media(min-width:1024px)_and_(max-height:800px)]:!p-4">
                  <div className="flex items-center justify-between text-white/75">
                    <p className="text-xs font-semibold">Panorama mensal</p>
                    <BarChart3 className="size-4" aria-hidden="true" />
                  </div>
                  <div className="mt-8 flex h-[4.75rem] items-end gap-2 [@media(min-width:1024px)_and_(max-height:800px)]:!mt-5 [@media(min-width:1024px)_and_(max-height:800px)]:!h-14" aria-hidden="true">
                    {signalBars.map((height, index) => (
                      <span
                        key={`${height}-${index}`}
                        className="flex-1 rounded-t-md bg-novelo-lilac/85"
                        style={{ height: `${height}%` }}
                      />
                    ))}
                  </div>
                  <div className="mt-5 flex items-center gap-2 text-xs text-white/55 [@media(min-width:1024px)_and_(max-height:800px)]:!mt-3">
                    <span className="size-1.5 rounded-full bg-novelo-lilac" />
                    Informações em contexto
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-[1.35rem] bg-novelo-lavender p-5 text-novelo-deep [@media(min-width:1024px)_and_(max-height:800px)]:!p-4">
                  <span className="grid size-8 place-items-center rounded-xl bg-white/45">
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-heading text-3xl font-semibold tracking-[-0.05em]">Clareza</p>
                    <p className="mt-1 text-xs font-medium leading-5 opacity-70">
                      para cada decisão
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="text-xs text-white/45">
              <span>Novelo · Ambiente interno</span>
            </div>
          </div>
        </section>

        <section className="relative flex items-center justify-center overflow-hidden bg-card px-5 py-10 sm:px-10 lg:px-12 xl:px-20 [@media(min-width:1024px)_and_(max-height:800px)]:!py-6">
          <div aria-hidden="true" className="absolute -right-24 top-0 size-80 rounded-full bg-novelo-lavender/35 blur-3xl dark:bg-novelo-violet/15" />
          <div aria-hidden="true" className="absolute -bottom-20 -left-24 size-72 rounded-full bg-primary/5 blur-3xl dark:bg-novelo-violet/10" />

          <div className="relative w-full max-w-md">
            <div className="mb-12 lg:hidden">
              <Brand />
            </div>

            <div className="mb-8 [@media(min-width:1024px)_and_(max-height:800px)]:!mb-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                Acesso à plataforma
              </p>
              <h1 className="font-heading mt-4 text-4xl font-bold tracking-[-0.05em] text-novelo-deep dark:text-foreground sm:text-[2.65rem] [@media(min-width:1024px)_and_(max-height:800px)]:!mt-3">
                Bem-vindo
              </h1>
              <p className="mt-3 max-w-sm leading-6 text-muted-foreground [@media(min-width:1024px)_and_(max-height:800px)]:!mt-2">
                Acesse seu espaço para acompanhar os próximos capítulos de cada relatório.
              </p>
            </div>

            <div className="rounded-[1.5rem] border border-white/70 bg-surface-soft/90 p-5 shadow-surface backdrop-blur-sm sm:p-7 dark:border-white/5 [@media(min-width:1024px)_and_(max-height:800px)]:!p-5">
              <LoginForm />
            </div>

            <p className="mt-6 text-center text-xs leading-5 text-muted-foreground [@media(min-width:1024px)_and_(max-height:800px)]:!mt-4">
              Não há cadastro público. Solicite acesso ao administrador.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
