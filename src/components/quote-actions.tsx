"use client";

import { PdfButton } from "./pdf-button";
import { MessageCircle, Printer, ShoppingCart, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/client-api";
import { useApp } from "./shell/app-provider";
import { Button, buttonClass } from "./ui/core";
import { Sheet } from "./ui/sheet";

export function QuoteActions({ id, number, open, whatsapp }: { id: string; number: number; open: boolean; whatsapp: string }) {
  const router = useRouter();
  const { toast } = useApp();
  const [confirm, setConfirm] = useState(false);
  async function remove() {
    const { error } = await send("DELETE", `/api/quotes/${id}`);
    if (error) return toast(error, "error");
    toast(`Cotización #${number} eliminada`);
    router.push("/cotizaciones");
    router.refresh();
  }
  return (
    <div className="mt-5 grid gap-2 print:hidden">
      {open ? (
        <Link href={`/ventas/nueva?tipo=productos&cotizacion=${id}`} className={buttonClass("income", "lg")}>
          <ShoppingCart size={18} /> Convertir en venta
        </Link>
      ) : null}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <PdfButton href={`/api/quotes/${id}/pdf`} size="md" />
        <a href={whatsapp} target="_blank" rel="noreferrer" className={buttonClass("outline", "md")}>
          <MessageCircle size={17} /> Enviar
        </a>
        <Button variant="outline" onClick={() => window.print()}>
          <Printer size={17} /> Imprimir
        </Button>
        <Button variant="danger" onClick={() => setConfirm(true)}>
          <Trash2 size={17} /> Eliminar
        </Button>
      </div>
      <Sheet open={confirm} onClose={() => setConfirm(false)} title={`¿Eliminar la cotización #${number}?`}>
        <p className="text-[15px] text-muted">No afecta tu inventario ni tu balance.</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={() => setConfirm(false)}>
            Cancelar
          </Button>
          <Button variant="expense" size="lg" onClick={remove}>
            Eliminar
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
