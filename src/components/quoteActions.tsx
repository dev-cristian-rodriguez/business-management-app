"use client";

import { PdfButton } from "./pdfButton";
import { MessageCircle, Printer, ShoppingCart, Trash2 } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/clientApi";
import { useApp } from "./shell/appProvider";
import { Button, buttonClass } from "./ui/core";
import { Sheet } from "./ui/sheet";

export function QuoteActions({ id, number, open, whatsapp }: { id: string; number: number; open: boolean; whatsapp: string }) {
  const router = useRouter();
  const { toast } = useApp();
  const t = useTranslations("quotes");
  const tCommon = useTranslations("common");
  const [confirm, setConfirm] = useState(false);
  async function remove() {
    const { error } = await send("DELETE", `/api/quotes/${id}`);
    if (error) return toast(error, "error");
    toast(t("actions.deleted", { number }));
    router.push("/quotes");
    router.refresh();
  }
  return (
    <div className="mt-5 grid gap-2 lg:mt-3 print:hidden">
      {open ? (
        <Link href={`/sales/new?type=products&quote=${id}`} className={buttonClass("income", "lg")}>
          <ShoppingCart size={18} /> {t("actions.convert")}
        </Link>
      ) : null}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
        <PdfButton href={`/api/quotes/${id}/pdf`} size="md" />
        <a href={whatsapp} target="_blank" rel="noreferrer" className={buttonClass("outline", "md")}>
          <MessageCircle size={17} /> {t("actions.send")}
        </a>
        <Button variant="outline" onClick={() => window.print()}>
          <Printer size={17} /> {t("actions.print")}
        </Button>
        <Button variant="danger" onClick={() => setConfirm(true)}>
          <Trash2 size={17} /> {tCommon("delete")}
        </Button>
      </div>
      <Sheet open={confirm} onClose={() => setConfirm(false)} title={t("actions.confirmTitle", { number })}>
        <p className="text-[15px] text-muted">{t("actions.confirmBody")}</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={() => setConfirm(false)}>
            {tCommon("cancel")}
          </Button>
          <Button variant="expense" size="lg" onClick={remove}>
            {tCommon("delete")}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
