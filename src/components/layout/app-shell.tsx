import type { ReactNode } from "react";

import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import type { CurrentUserProfile } from "@/types/user-profile";

type AppShellProps = {
  children: ReactNode;
  profile: CurrentUserProfile;
  signOut: () => Promise<void>;
};

export function AppShell({ children, profile, signOut }: AppShellProps) {
  return (
    <div className="min-h-dvh bg-background">
      <a
        href="#conteudo-principal"
        className="sr-only fixed left-4 top-4 z-[60] rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-floating focus:not-sr-only focus:outline-none focus:ring-3 focus:ring-ring"
      >
        Pular para o conteúdo
      </a>
      <AppSidebar profile={profile} signOut={signOut} />
      <div data-print="content-shell" className="min-h-dvh lg:pl-[280px]">
        <AppHeader profile={profile} signOut={signOut} />
        <main
          data-print="main"
          id="conteudo-principal"
          tabIndex={-1}
          className="min-h-dvh scroll-mt-24 px-4 pb-24 pt-24 focus:outline-none sm:px-6 sm:pt-[104px] lg:px-8 lg:pt-8"
        >
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
