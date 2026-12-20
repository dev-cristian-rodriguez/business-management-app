"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { logout } from "./shell/business-switcher";

export function LogoutButton() {
  const t = useTranslations("common");
  return (
    <button onClick={logout} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-line bg-white font-semibold text-expense transition hover:bg-expense-soft">
      <LogOut size={18} /> {t("logout")}
    </button>
  );
}
