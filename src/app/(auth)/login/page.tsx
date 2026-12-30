import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LoginProductShowcase } from "@/components/auth/login-product-showcase";
import { LoginForm } from "@/app/(auth)/login/login-form";
import { Brand } from "@/components/shared/brand";
import { getCurrentAppAccess } from "@/lib/auth/app-access";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { isDemoModeEnabled } from "@/lib/demo/mode";

import styles from "./login-page.module.css";

export const metadata: Metadata = {
  title: "Entrar",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function LoginPage() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (
      user &&
      (await getCurrentAppAccess(supabase, user.id, user.is_anonymous === true))
    ) {
      redirect("/dashboard");
    }
  }

  return (
    <main className={styles.page}>
      <LoginProductShowcase />

      <section className={styles.auth} aria-labelledby="login-heading">
        <div className={styles.authContent}>
          <div className={styles.mobileBrand}>
            <Brand />
          </div>

          <header className={styles.authHeader}>
            <p className={styles.authLabel}>Acesso à plataforma</p>
            <h1 id="login-heading">Bem-vindo</h1>
            <p className={styles.authDescription}>
              Entre na sua conta para acessar o Novelo.
            </p>
          </header>

          <LoginForm demoEnabled={isDemoModeEnabled()} />

          <p className={styles.restriction}>
            O acesso é restrito. Não há cadastro público.
          </p>
        </div>
      </section>
    </main>
  );
}
