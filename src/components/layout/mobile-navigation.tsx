"use client";

import { Menu } from "lucide-react";
import { useState } from "react";

import { DashboardNavigation } from "@/components/layout/dashboard-navigation";
import { UserPanel } from "@/components/layout/user-panel";
import { Brand } from "@/components/shared/brand";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { CurrentUserProfile } from "@/types/user-profile";

type MobileNavigationProps = {
  profile: CurrentUserProfile;
  signOut: () => Promise<void>;
};

export function MobileNavigation({ profile, signOut }: MobileNavigationProps) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label="Abrir menu principal"
          className="lg:hidden"
        >
          <Menu className="size-5" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="flex h-full w-[min(280px,88vw)] flex-col border-0 bg-sidebar p-6 text-sidebar-foreground shadow-floating dark:!bg-[#483EA2]"
      >
        <SheetHeader className="p-0 text-left">
          <SheetTitle className="sr-only">Menu principal</SheetTitle>
          <SheetDescription className="sr-only">
            Navegação das páginas administrativas da Novelo.
          </SheetDescription>
          <Brand href="/dashboard" sidebar />
        </SheetHeader>
        <div className="mt-12 flex-1">
          <DashboardNavigation onNavigate={() => setOpen(false)} />
        </div>
        <UserPanel profile={profile} signOut={signOut} />
      </SheetContent>
    </Sheet>
  );
}
