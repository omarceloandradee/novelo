import {
  FileText,
  LayoutDashboard,
  Settings,
  UsersRound,
} from "lucide-react";

import type { NavigationItem } from "@/types/navigation";

export const mainNavigation: NavigationItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Clientes", href: "/clientes", icon: UsersRound },
  { label: "Relatórios", href: "/relatorios", icon: FileText },
  { label: "Configurações", href: "/configuracoes", icon: Settings },
];
