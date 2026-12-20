"use client";

import type { ReactNode } from "react";
import { useApp } from "./shell/app-provider";

export function OpenSaleButton({ clientId, debt, className, children }: { clientId?: string; debt?: boolean; className?: string; children: ReactNode }) {
  const { openSaleChooser } = useApp();
  return (
    <button type="button" className={className} onClick={() => openSaleChooser({ clientId, debt })}>
      {children}
    </button>
  );
}
