"use client";

import { useTheme } from "next-themes";
import { useEffect, useRef } from "react";

import type { ThemePreference } from "@/types/database";

export function ThemeProfileSync({ preference }: { preference: ThemePreference }) {
  const { setTheme } = useTheme();
  const appliedPreference = useRef<ThemePreference | null>(null);

  useEffect(() => {
    if (appliedPreference.current === preference) return;

    appliedPreference.current = preference;
    setTheme(preference);
  }, [preference, setTheme]);

  return null;
}
