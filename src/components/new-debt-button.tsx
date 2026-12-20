"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useApp } from "./shell/app-provider";
import { buttonClass } from "./ui/core";

export function NewDebtButton({ kind, partyId, children, variant = "primary", size = "sm", className }: { kind: "RECEIVABLE" | "PAYABLE"; partyId?: string; children: ReactNode; variant?: "primary" | "outline"; size?: "sm" | "md" | "lg"; className?: string }) {
  const { openSaleChooser } = useApp();
  if (kind === "PAYABLE") {
    return (
      <Link href={`/gastos/nuevo?deuda=1${partyId ? `&proveedor=${partyId}` : ""}`} className={buttonClass(variant, size, className)}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" onClick={() => openSaleChooser({ debt: true, clientId: partyId })} className={buttonClass(variant, size, className)}>
      {children}
    </button>
  );
}
