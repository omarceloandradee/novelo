"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type AvatarFilePickerProps = {
  ariaLabel: string;
  children: ReactNode;
  disabled?: boolean;
  describedBy?: string;
  onClick: () => void;
};

export function AvatarFilePicker({
  ariaLabel,
  children,
  disabled = false,
  describedBy,
  onClick,
}: AvatarFilePickerProps) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-describedby={describedBy}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex shrink-0 cursor-pointer rounded-full border-0 bg-transparent p-0 transition-shadow duration-150 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-60",
      )}
    >
      {children}
    </button>
  );
}
