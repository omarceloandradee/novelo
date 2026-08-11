"use client";

import { useEffect } from "react";

import { getSafeInternalReturnPath } from "@/lib/reports/print-return-to";

export function PrintOnReady({ returnTo }: { returnTo?: string }) {
  useEffect(() => {
    let cancelled = false;
    const safeReturnPath = getSafeInternalReturnPath(
      returnTo,
      window.location.origin,
    );

    function returnToOrigin() {
      if (safeReturnPath) window.location.replace(safeReturnPath);
    }

    async function printWhenReady() {
      await document.fonts?.ready;
      await Promise.all(
        [...document.images]
          .filter((image) => !image.complete)
          .map((image) => image.decode().catch(() => undefined)),
      );
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });

      if (!cancelled) {
        window.addEventListener("afterprint", returnToOrigin, { once: true });
        window.print();
      }
    }

    void printWhenReady();
    return () => {
      cancelled = true;
      window.removeEventListener("afterprint", returnToOrigin);
    };
  }, [returnTo]);

  return null;
}
